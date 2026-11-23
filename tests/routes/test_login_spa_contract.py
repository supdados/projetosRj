"""Contrato do ``/login`` servido pela SPA (KEEP-ENDPOINT ``main.login_page``).

GET anônimo devolve o shell da SPA; o POST continua sendo formulário nativo e
todo erro volta à tela por PRG (``303 → /login?local=1[&next=<seguro>]``) com
flash na sessão. CSRF vencido e 429 também voltam à tela com aviso, em vez do
HTML cru do Werkzeug.
"""

from __future__ import annotations

import re
from urllib.parse import parse_qs, urlparse

import pytest
from flask import session as flask_session
from werkzeug.exceptions import TooManyRequests

import routes.spa as spa_module
from extensions import limiter
from routes.api.errors import rate_limit_exceeded
from routes.login_form_feedback import (
    LOGIN_CSRF_EXPIRED_MESSAGE,
    LOGIN_RATE_LIMIT_MESSAGE,
)

_INVALID_CREDENTIALS_FLASH = ("danger", "Credenciais inválidas. Tente novamente.")
_GOVBR_RATE_LIMIT_PER_MINUTE = 30


@pytest.fixture
def isolated_limiter():
    """O storage do limiter é global ao processo: zera antes e DEPOIS do teste."""
    limiter.reset()
    yield limiter
    limiter.reset()


def _pop_flashes(client) -> list[tuple[str, str]]:
    """Lê e limpa os flashes da sessão (cada asserção vê só os do último request)."""
    with client.session_transaction() as session:
        return list(session.pop("_flashes", []))


def _login_form_query(response) -> dict[str, list[str]]:
    """Confere o PRG do formulário (303 /login?local=1) e devolve a query."""
    assert response.status_code == 303
    location = urlparse(response.headers["Location"])
    assert location.path == "/login"
    query = parse_qs(location.query)
    assert query["local"] == ["1"]
    return query


def _user_is_logged_in(client) -> bool:
    with client.session_transaction() as session:
        return "user_id" in session


def _csp_nonce(response) -> str:
    match = re.search(
        r"'nonce-([^']+)'", response.headers.get("Content-Security-Policy", "")
    )
    assert match, "CSP sem nonce"
    return match.group(1)


def _post_login(client, username: str, password: str, **extra: str):
    data = {"username": username, "password": password, **extra}
    return client.post("/login", data=data, follow_redirects=False)


def _shell_csrf_token(client) -> str:
    """Token CSRF que o shell do ``GET /login`` entrega ao formulário."""
    shell = client.get("/login").get_data(as_text=True)
    return re.search(r'<meta name="csrf-token" content="([^"]+)"', shell).group(1)


# --- GET -------------------------------------------------------------------


def test_get_anonimo_serve_o_shell_da_spa(client, fake_spa_shell):
    response = client.get("/login")

    assert response.status_code == 200
    assert response.mimetype == "text/html"
    body = response.get_data(as_text=True)
    assert "data-sveltekit-preload-data" in body
    assert f'<script nonce="{_csp_nonce(response)}">' in body
    assert "%CSP_NONCE%" not in body


def test_get_nao_le_a_query_nem_sofre_rate_limit(
    client, fake_spa_shell, isolated_limiter
):
    """``next``/``local`` são do cliente; os limites do /login valem só no POST."""
    for _ in range(12):
        response = client.get("/login?local=1&next=//evil.com")
        assert response.status_code == 200
    assert "evil.com" not in response.get_data(as_text=True)


def test_get_logado_vai_para_o_dashboard(client_user):
    response = client_user.get("/login", follow_redirects=False)

    assert response.status_code == 302
    assert urlparse(response.headers["Location"]).path == "/dashboard"


def test_get_sem_bundle_responde_503_com_instrucao(client, monkeypatch):
    monkeypatch.setattr(spa_module, "_BUNDLE_INDEX_PATH", "/nonexistent/index.html")

    response = client.get("/login")

    assert response.status_code == 503
    assert "npm run build" in response.get_data(as_text=True)


# --- POST ------------------------------------------------------------------


def test_post_logado_vai_para_o_dashboard(client_user, seed_data):
    response = _post_login(
        client_user, seed_data["user_username"], seed_data["user_password"]
    )

    assert response.status_code == 302
    assert urlparse(response.headers["Location"]).path == "/dashboard"


def test_post_vazio_volta_ao_formulario_com_aviso(client):
    response = _post_login(client, "", "")

    assert "next" not in _login_form_query(response)
    assert _pop_flashes(client) == [("warning", "Usuário e senha são obrigatórios.")]


def test_post_invalido_preserva_next_seguro_do_form(client, seed_data):
    response = _post_login(
        client, seed_data["user_username"], "senha-errada", next="/projetos/1"
    )

    assert _login_form_query(response)["next"] == ["/projetos/1"]
    assert _pop_flashes(client) == [_INVALID_CREDENTIALS_FLASH]
    assert not _user_is_logged_in(client)


def test_post_invalido_descarta_next_externo(client, seed_data):
    response = _post_login(
        client, seed_data["user_username"], "senha-errada", next="//evil.com"
    )

    assert "next" not in _login_form_query(response)


@pytest.mark.parametrize(
    "next_value",
    [
        "https://localhost//evil.com",
        "http://localhost//evil.com/x?y=1",
        "https://localhost/\\evil.com",
        "http://localhost///evil.com",
    ],
)
def test_sucesso_nao_redireciona_para_path_protocol_relative(
    client, seed_data, next_value
):
    """Regressão de open redirect: o GET da SPA não sanitiza mais o ``next``, e
    um URL absoluto do próprio host com path ``//`` saía ``Location: //evil.com``."""
    response = _post_login(
        client,
        seed_data["user_username"],
        seed_data["user_password"],
        next=next_value,
    )

    assert response.status_code == 302
    location = response.headers["Location"]
    assert not location.startswith("//")
    assert urlparse(location).netloc in ("", "localhost")
    assert urlparse(location).path == "/dashboard"


def test_sucesso_nao_deixa_flash_na_sessao(client, seed_data):
    """Regressão: o flash "Login bem-sucedido" saiu (viraria toast a cada login)."""
    response = _post_login(
        client, seed_data["user_username"], seed_data["user_password"]
    )

    assert response.status_code == 302
    assert urlparse(response.headers["Location"]).path == "/dashboard"
    with client.session_transaction() as session:
        assert session["user_id"] == seed_data["user_id"]
        assert "_flashes" not in session


def test_logout_entrega_o_aviso_no_shell_do_login(client_user, fake_spa_shell):
    response = client_user.get("/logout", follow_redirects=True)

    assert response.status_code == 200
    assert response.request.path == "/login"
    assert "Você foi desconectado." in response.get_data(as_text=True)


# --- CSRF ------------------------------------------------------------------


def test_csrf_ausente_volta_ao_formulario_com_aviso(app, client, seed_data):
    app.config["WTF_CSRF_ENABLED"] = True

    response = _post_login(
        client,
        seed_data["user_username"],
        seed_data["user_password"],
        next="/projetos/1",
    )

    assert _login_form_query(response)["next"] == ["/projetos/1"]
    assert _pop_flashes(client) == [("warning", LOGIN_CSRF_EXPIRED_MESSAGE)]
    assert not _user_is_logged_in(client)


def test_csrf_do_shell_autentica_o_formulario(app, client, seed_data, fake_spa_shell):
    app.config["WTF_CSRF_ENABLED"] = True
    token = _shell_csrf_token(client)

    response = _post_login(
        client,
        seed_data["user_username"],
        seed_data["user_password"],
        csrf_token=token,
    )

    assert response.status_code == 302
    assert urlparse(response.headers["Location"]).path == "/dashboard"
    assert _user_is_logged_in(client)


def test_csrf_velho_de_outra_aba_com_sessao_aberta_vai_ao_dashboard(
    app, client, seed_data, fake_spa_shell
):
    """Duas abas no /login: entra pela 1ª e envia a 2ª com o token de antes do
    login (o ``session.clear()`` o descartou). Já logado: dashboard, sem o aviso
    "A página de login expirou"."""
    app.config["WTF_CSRF_ENABLED"] = True
    token_antigo = _shell_csrf_token(client)
    credenciais = (seed_data["user_username"], seed_data["user_password"])
    assert _post_login(client, *credenciais, csrf_token=token_antigo).status_code == 302

    response = _post_login(client, *credenciais, csrf_token=token_antigo)

    assert response.status_code == 302
    assert urlparse(response.headers["Location"]).path == "/dashboard"
    assert _pop_flashes(client) == []
    assert _user_is_logged_in(client)


# --- 429 -------------------------------------------------------------------


def test_rate_limit_por_conta_volta_ao_formulario_sem_autenticar(
    client, seed_data, isolated_limiter
):
    target = seed_data["user_username"]
    for _ in range(5):
        _login_form_query(_post_login(client, target, "senha-errada"))
    _pop_flashes(client)

    # A 6ª tentativa usa a senha CORRETA: o limite corta antes da view.
    blocked = _post_login(client, target, seed_data["user_password"])

    _login_form_query(blocked)
    assert _pop_flashes(client) == [("warning", LOGIN_RATE_LIMIT_MESSAGE)]
    assert not _user_is_logged_in(client)

    neighbor = _post_login(client, "outra-conta", "senha-errada")
    _login_form_query(neighbor)
    assert _pop_flashes(client) == [_INVALID_CREDENTIALS_FLASH]


def test_rate_limit_do_govbr_volta_ao_login_limpo(client, isolated_limiter):
    for _ in range(_GOVBR_RATE_LIMIT_PER_MINUTE):
        assert client.get("/login/govbr").status_code == 302
    _pop_flashes(client)

    response = client.get("/login/govbr", follow_redirects=False)

    assert response.status_code == 302
    location = urlparse(response.headers["Location"])
    assert (location.path, location.query) == ("/login", "")
    assert _pop_flashes(client) == [("warning", LOGIN_RATE_LIMIT_MESSAGE)]


def test_handler_429_responde_envelope_json_na_api(app):
    with app.test_request_context("/api/x"):
        response, status = rate_limit_exceeded(TooManyRequests())

    assert status == 429
    assert response.get_json()["ok"] is False
    assert response.get_json()["error"]["code"] == "rate_limited"


def test_handler_429_no_post_login_com_sessao_vai_ao_dashboard(app):
    """Mesma regra do CSRF: quem já está logado não recebe o aviso de 429."""
    with app.test_request_context("/login", method="POST"):
        flask_session["user_id"] = 1

        response = rate_limit_exceeded(TooManyRequests())

        assert response.status_code == 302
        assert urlparse(response.headers["Location"]).path == "/dashboard"
        assert "_flashes" not in flask_session


def test_handler_429_fora_da_api_e_do_login_devolve_o_erro(app):
    error = TooManyRequests()
    with app.test_request_context("/projetos"):
        assert rate_limit_exceeded(error) is error
