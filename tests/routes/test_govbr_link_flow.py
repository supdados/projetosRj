"""Vínculo gov.br pedido em Ajustes, do início ao retorno do provedor.

O que estes testes seguram: o vínculo só sai com a pessoa entrando no gov.br, e
nenhuma falha no caminho autentica alguém, troca a sessão ou grava na conta.
"""

from __future__ import annotations

import logging
import secrets
import time
from collections.abc import Callable
from typing import Any
from urllib.parse import parse_qs, urlparse

import pytest
from flask import Flask
from flask.testing import FlaskClient
from sqlalchemy.exc import IntegrityError, OperationalError

import routes.auth as auth_routes
import routes.govbr_link as link_routes
from extensions import limiter
from models import User, UserNotification, db
from services.govbr_oidc import GovBrOIDCError
from tests.govbr_link_fakes import (
    CALLBACK_OFICIAL,
    CPF,
    CPF_FORMATADO,
    ID_TOKEN,
    OUTRO_CPF,
    SUB,
    ProvedorFake,
    criar_conta,
    definir_vinculo,
    ler_vinculo,
    ligar_govbr,
)
from time_utils import utc_now

INICIAR = "/api/conta/govbr/iniciar"
CALLBACK = "/auth/govbr/callback"
SEM_VINCULO = (None, None)


@pytest.fixture(autouse=True)
def _govbr_ligado(app: Flask) -> None:
    ligar_govbr(app)
    limiter.reset()


@pytest.fixture
def provedor(monkeypatch: pytest.MonkeyPatch) -> ProvedorFake:
    return ProvedorFake().instalar(monkeypatch)


@pytest.fixture
def user_id(seed_data: dict[str, Any]) -> int:
    return seed_data["user_id"]


def _iniciar(client: FlaskClient, provedor: ProvedorFake | None = None) -> str:
    """Pede o vínculo como a tela faz e devolve o state mandado ao gov.br."""
    resposta = client.post(INICIAR, json={})
    assert resposta.status_code == 200, resposta.get_json()
    parametros = parse_qs(urlparse(resposta.get_json()["data"]["url"]).query)
    if provedor is not None:
        provedor.nonce = parametros["nonce"][0]
    return parametros["state"][0]


def _voltar(client: FlaskClient, state: str, **parametros: str) -> str:
    """Abre o callback e devolve o código que a tela recebe."""
    query = {"state": state, "code": "codigo", **parametros}
    resposta = client.get(CALLBACK, query_string=query)
    assert resposta.status_code == 302
    destino = urlparse(resposta.headers["Location"])
    assert destino.path == "/conta/ajustes"
    assert list(parse_qs(destino.query)) == ["govbr"]
    return parse_qs(destino.query)["govbr"][0]


def _sessao(client: FlaskClient) -> dict[str, Any]:
    with client.session_transaction() as sessao:
        return dict(sessao)


def _mudar_pedido(client: FlaskClient, **campos: Any) -> None:
    with client.session_transaction() as sessao:
        sessao["govbr_link"] = {**sessao["govbr_link"], **campos}


# ── Início ───────────────────────────────────────────────────────────────────


def test_iniciar_pede_autenticacao_nova_e_guarda_o_pedido(client_user, user_id):
    url = client_user.post(INICIAR).get_json()["data"]["url"]

    parametros = parse_qs(urlparse(url).query)
    pedido = _sessao(client_user)["govbr_link"]
    assert urlparse(url).hostname == "idp.exemplo.gov.br"
    assert parametros["prompt"] == ["login"]
    assert parametros["max_age"] == ["0"]
    assert parametros["state"] == [pedido["state"]]
    assert parametros["nonce"] == [pedido["nonce"]]
    assert pedido["user_id"] == user_id
    assert abs(pedido["requested_at"] - time.time()) < 5


@pytest.mark.parametrize(
    "fixo, esperado",
    [
        ("", CALLBACK_OFICIAL),
        ("https://fixo.gov.br/auth/govbr/callback",) * 2,
    ],
)
def test_iniciar_ignora_host_forjado(app, client_user, provedor, fixo, esperado):
    """Com o Host do pedido, o code da vítima iria para o site do atacante."""
    app.config["GOVBR_OIDC_REDIRECT_URI_FIXED"] = fixo
    forjado = app.test_client()
    with forjado.session_transaction(base_url="http://evil.example") as sessao:
        sessao.update(_sessao(client_user))

    resposta = forjado.post(
        INICIAR,
        base_url="http://evil.example",
        headers={"X-Forwarded-Host": "evil.example"},
    )

    url = resposta.get_json()["data"]["url"]
    assert parse_qs(urlparse(url).query)["redirect_uri"] == [esperado]
    assert "evil" not in url
    # A troca do code usa o mesmo endereço.
    _voltar(client_user, _iniciar(client_user, provedor))
    assert provedor.redirect_uris == [esperado]


def test_iniciar_ignora_cpf_no_corpo(app, client_user, user_id):
    client_user.post(INICIAR, json={"cpf": CPF, "user_id": 1})

    assert ler_vinculo(app, user_id) == SEM_VINCULO
    assert _sessao(client_user)["govbr_link"]["user_id"] == user_id


def test_iniciar_com_govbr_desligado_nao_guarda_pedido(app, client_user):
    app.config["GOVBR_OIDC_ENABLED"] = False

    resposta = client_user.post(INICIAR)

    assert resposta.status_code == 503
    assert resposta.get_json()["error"]["code"] == "govbr_indisponivel"
    assert "govbr_link" not in _sessao(client_user)


def test_iniciar_por_get_nao_cria_pedido(client_user):
    resposta = client_user.get(INICIAR)

    # O catch-all da SPA responde o GET; o que não pode é nascer um pedido.
    assert resposta.status_code in (404, 405)
    assert "govbr_link" not in _sessao(client_user)


def test_iniciar_tem_limite_por_conta(client_user, client_outsider):
    codigos = [client_user.post(INICIAR).status_code for _ in range(6)]

    assert codigos == [200] * 5 + [429]
    assert client_outsider.post(INICIAR).status_code == 200


def test_iniciar_descarta_login_pendente(client_user):
    with client_user.session_transaction() as sessao:
        for chave in link_routes.LOGIN_SESSION_KEYS:
            sessao[chave] = "pendente"

    _iniciar(client_user)

    assert not set(link_routes.LOGIN_SESSION_KEYS) & set(_sessao(client_user))


# ── Sucesso ──────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("cpf_pendente", [None, CPF])
def test_vinculo_grava_cpf_e_sub_na_conta_logada(
    app, client_user, user_id, provedor, cpf_pendente
):
    with app.app_context():
        definir_vinculo(user_id, cpf=cpf_pendente)

    assert _voltar(client_user, _iniciar(client_user, provedor)) == "vinculado"

    assert ler_vinculo(app, user_id) == (CPF, SUB)
    conta = client_user.get("/api/conta").get_json()["data"]
    assert conta["govbr"]["status"] == "vinculado"


def test_vinculo_nao_troca_usuario_nem_provedor_da_sessao(
    client_user, user_id, provedor
):
    with client_user.session_transaction() as sessao:
        sessao["auth_provider"] = "local"
        login_at = sessao["login_at"]

    _voltar(client_user, _iniciar(client_user, provedor))

    sessao = _sessao(client_user)
    assert sessao["user_id"] == user_id
    assert sessao["auth_provider"] == "local"
    assert sessao["login_at"] == login_at
    assert "govbr_link" not in sessao
    assert "_flashes" not in sessao


def test_vinculo_com_mesmo_sub_nao_muda_nada(app, client_user, user_id, provedor):
    with app.app_context():
        definir_vinculo(user_id, cpf=OUTRO_CPF, sub=SUB)

    assert _voltar(client_user, _iniciar(client_user, provedor)) == "vinculado"

    assert ler_vinculo(app, user_id) == (OUTRO_CPF, SUB)


@pytest.mark.parametrize("claim_do_id_token", [None, CPF_FORMATADO])
def test_vinculo_aceita_cpf_so_no_userinfo_ou_formatado(
    app, client_user, user_id, provedor, claim_do_id_token
):
    provedor.id_claims["preferred_username"] = claim_do_id_token

    assert _voltar(client_user, _iniciar(client_user, provedor)) == "vinculado"
    assert ler_vinculo(app, user_id) == (CPF, SUB)


def test_vinculo_nao_cria_notificacao(app, client_user, user_id, provedor):
    assert _voltar(client_user, _iniciar(client_user, provedor)) == "vinculado"

    with app.app_context():
        avisos = UserNotification.query.filter_by(recipient_user_id=user_id)
        assert avisos.count() == 0


# ── Falha fechada ────────────────────────────────────────────────────────────


def _pedido_vencido(client: FlaskClient, _provedor: ProvedorFake) -> None:
    _mudar_pedido(client, requested_at=time.time() - 601)


def _pedido_no_futuro(client: FlaskClient, _provedor: ProvedorFake) -> None:
    _mudar_pedido(client, requested_at=time.time() + 60)


def _pedido_de_outra_pessoa(client: FlaskClient, _provedor: ProvedorFake) -> None:
    _mudar_pedido(client, user_id=999)


def _pedido_sem(campo: str) -> Callable[[FlaskClient, ProvedorFake], None]:
    def remover(client: FlaskClient, _provedor: ProvedorFake) -> None:
        _mudar_pedido(client, **{campo: None})

    return remover


def _troca_falha(_client: FlaskClient, provedor: ProvedorFake) -> None:
    provedor.erro_na_troca = GovBrOIDCError("HTTP 400: texto do provedor")


def _jwt_invalido(_client: FlaskClient, provedor: ProvedorFake) -> None:
    provedor.erro_no_jwt = GovBrOIDCError("assinatura")


def _token_incompleto(_client: FlaskClient, provedor: ProvedorFake) -> None:
    provedor.tokens.pop("id_token")


def _id_token(**claims: Any) -> Callable[[FlaskClient, ProvedorFake], None]:
    def mudar(_client: FlaskClient, provedor: ProvedorFake) -> None:
        provedor.id_claims.update(claims)

    return mudar


def _userinfo(**claims: Any) -> Callable[[FlaskClient, ProvedorFake], None]:
    def mudar(_client: FlaskClient, provedor: ProvedorFake) -> None:
        provedor.userinfo.update(claims)

    return mudar


def _cpf_nas_duas_fontes(valor: str | None):
    def mudar(_client: FlaskClient, provedor: ProvedorFake) -> None:
        provedor.id_claims["preferred_username"] = valor
        provedor.userinfo["preferred_username"] = valor

    return mudar


FALHAS = {
    "vencido": (_pedido_vencido, "pedido_expirado"),
    "no_futuro": (_pedido_no_futuro, "pedido_expirado"),
    "outra_pessoa": (_pedido_de_outra_pessoa, "pedido_invalido"),
    "sem_user_id": (_pedido_sem("user_id"), "pedido_invalido"),
    "sem_nonce": (_pedido_sem("nonce"), "pedido_invalido"),
    "sem_hora": (_pedido_sem("requested_at"), "pedido_invalido"),
    "troca_falha": (_troca_falha, "falha"),
    "jwt_invalido": (_jwt_invalido, "falha"),
    "token_incompleto": (_token_incompleto, "falha"),
    "nonce_ausente": (_id_token(nonce=None), "falha"),
    "nonce_divergente": (_id_token(nonce="outro"), "falha"),
    "sub_ausente": (_id_token(sub=None), "falha"),
    "sub_divergente": (_userinfo(sub="sub-de-outro"), "falha"),
    "sub_ausente_no_userinfo": (_userinfo(sub=None), "falha"),
    "auth_time_ausente": (_id_token(auth_time=None), "sem_confirmacao"),
    "auth_time_texto": (_id_token(auth_time="agora"), "reautenticacao"),
    "auth_time_antigo": (_id_token(auth_time=time.time() - 3600), "reautenticacao"),
    "auth_time_futuro": (_id_token(auth_time=time.time() + 3600), "reautenticacao"),
    "cpf_ausente": (_cpf_nas_duas_fontes(None), "sem_cpf"),
    "cpf_divergente": (_userinfo(preferred_username=OUTRO_CPF), "sem_cpf"),
    "cpf_dentro_de_texto": (_cpf_nas_duas_fontes(f"x{CPF}"), "sem_cpf"),
    "cpf_em_email": (_cpf_nas_duas_fontes(f"a{CPF_FORMATADO}@b.com"), "sem_cpf"),
    "digito_errado": (_cpf_nas_duas_fontes("52998224724"), "sem_cpf"),
    "cpf_repetido": (_cpf_nas_duas_fontes("00000000000"), "sem_cpf"),
}


@pytest.mark.parametrize("caso", FALHAS)
def test_falha_no_vinculo_nao_autentica_nem_grava(
    app, client_user, user_id, provedor, monkeypatch, caso
):
    preparar, esperado = FALHAS[caso]
    with app.app_context():
        # Conta que o login acharia pelo sub: cair no fluxo de login entraria nela.
        dono_do_govbr = criar_conta("dono.do.govbr", cpf=CPF, sub=SUB)
    monkeypatch.setattr(auth_routes, "_remember_auth_session", _login_proibido)
    state = _iniciar(client_user, provedor)
    # Login pendente junto do vínculo: o vínculo é quem responde.
    with client_user.session_transaction() as sessao:
        sessao["govbr_auth_state"], sessao["govbr_auth_nonce"] = state, provedor.nonce
    antes = _sessao(client_user)
    preparar(client_user, provedor)

    assert _voltar(client_user, state) == esperado

    depois = _sessao(client_user)
    assert depois["user_id"] == antes["user_id"]
    assert depois["login_at"] == antes["login_at"]
    assert depois.get("auth_provider") == antes.get("auth_provider")
    assert "govbr_link" not in depois
    assert ler_vinculo(app, user_id) == SEM_VINCULO
    assert ler_vinculo(app, dono_do_govbr) == (CPF, SUB)


def _login_proibido(*_args: Any, **_kwargs: Any) -> None:
    raise AssertionError("o vínculo não pode abrir sessão")


@pytest.mark.parametrize(
    "parametros, esperado",
    [
        ({"error": "access_denied"}, "cancelado"),
        ({"error": "<b>texto do provedor</b>"}, "falha"),
        ({"code": ""}, "pedido_invalido"),
    ],
)
def test_erro_na_url_do_retorno_nao_vai_ao_provedor(
    app, client_user, user_id, provedor, parametros, esperado
):
    state = _iniciar(client_user, provedor)

    assert _voltar(client_user, state, **parametros) == esperado

    assert provedor.trocas == 0
    assert ler_vinculo(app, user_id) == SEM_VINCULO


@pytest.mark.parametrize("state_alheio", ["", "de-outro", "não-ascii"])
def test_state_alheio_nao_cancela_o_pedido(
    app, client_user, user_id, provedor, state_alheio
):
    """Um site externo pode abrir o callback; isso não vincula nem atrapalha."""
    state = _iniciar(client_user, provedor)

    assert _voltar(client_user, state_alheio, error="x") == "pedido_invalido"
    assert provedor.trocas == 0
    assert ler_vinculo(app, user_id) == SEM_VINCULO

    assert _voltar(client_user, state) == "vinculado"


def test_retorno_sem_pedido_de_quem_esta_logado_volta_a_ajustes(
    app, client_user, user_id, provedor
):
    assert _voltar(client_user, "v.qualquer") == "pedido_invalido"
    assert provedor.trocas == 0
    assert ler_vinculo(app, user_id) == SEM_VINCULO


def test_retorno_sem_ninguem_logado_nao_autentica(app, client, provedor):
    with client.session_transaction() as sessao:
        sessao["govbr_link"] = link_routes.PendingLink(
            state="s", nonce="n", user_id=1, requested_at=time.time()
        )

    assert _voltar(client, "s") == "pedido_invalido"
    assert provedor.trocas == 0
    assert "user_id" not in _sessao(client)


@pytest.mark.parametrize(
    "decorrido, esperado", [(599, "vinculado"), (601, "pedido_expirado")]
)
def test_validade_do_pedido(client_user, provedor, decorrido, esperado):
    state = _iniciar(client_user, provedor)
    _mudar_pedido(client_user, requested_at=time.time() - decorrido)

    assert _voltar(client_user, state) == esperado
    assert provedor.trocas == (1 if esperado == "vinculado" else 0)


def test_pedido_e_de_uso_unico(client_user, provedor):
    state = _iniciar(client_user, provedor)

    assert _voltar(client_user, state) == "vinculado"
    assert _voltar(client_user, state) == "pedido_invalido"
    assert provedor.trocas == 1


def test_cookie_antigo_reapresentado_nao_muda_o_vinculo(
    app, client_user, user_id, provedor
):
    """O cookie traz o pedido de volta; quem segura é o code e a escrita."""
    state = _iniciar(client_user, provedor)
    antiga = _sessao(client_user)
    _voltar(client_user, state)

    def reapresentar() -> str:
        with client_user.session_transaction() as sessao:
            sessao.clear()
            sessao.update(antiga)
        return _voltar(client_user, state)

    assert reapresentar() == "vinculado"
    provedor.id_claims["sub"] = provedor.userinfo["sub"] = "outro-sub"
    assert reapresentar() == "outra_conta_govbr"
    provedor.erro_na_troca = GovBrOIDCError("invalid_grant")
    assert reapresentar() == "falha"
    assert ler_vinculo(app, user_id) == (CPF, SUB)


def test_govbr_desligado_no_meio_volta_a_ajustes(app, client_user, user_id, provedor):
    state = _iniciar(client_user, provedor)
    app.config["GOVBR_OIDC_ENABLED"] = False

    assert _voltar(client_user, state) == "indisponivel"
    assert ler_vinculo(app, user_id) == SEM_VINCULO


def test_sessao_vencida_no_meio_nao_leva_o_code_ao_login(
    app, client_user, user_id, provedor
):
    state = _iniciar(client_user, provedor)
    with client_user.session_transaction() as sessao:
        sessao["login_at"] = 0

    resposta = client_user.get(f"{CALLBACK}?code=segredo&state={state}")

    assert resposta.status_code == 302
    assert urlparse(resposta.headers["Location"]).path == "/login"
    assert urlparse(resposta.headers["Location"]).query == ""
    assert "user_id" not in _sessao(client_user)
    assert ler_vinculo(app, user_id) == SEM_VINCULO


# ── Conflitos ────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("removida", [False, True], ids=["ativa", "removida"])
@pytest.mark.parametrize(
    "outra",
    [
        {"username": "outra", "sub": SUB},
        {"username": "outra", "cpf": CPF},
        {"username": CPF},
        {"username": CPF_FORMATADO},
        {"username": f"{CPF} "},
    ],
    ids=["sub", "cpf", "username", "username_formatado", "username_com_espaco"],
)
def test_vinculo_recusa_identidade_de_outra_conta(
    app, client_user, user_id, provedor, outra, removida
):
    with app.app_context():
        criar_conta(**outra, removida=removida)

    assert _voltar(client_user, _iniciar(client_user, provedor)) == "conta_em_uso"
    assert ler_vinculo(app, user_id) == SEM_VINCULO


def test_vinculo_recusa_username_sem_zero_a_esquerda(
    app, client_user, user_id, provedor
):
    cpf_com_zero = "01234567890"
    with app.app_context():
        criar_conta("1234567890")
    provedor.id_claims["preferred_username"] = cpf_com_zero
    provedor.userinfo["preferred_username"] = cpf_com_zero

    assert _voltar(client_user, _iniciar(client_user, provedor)) == "conta_em_uso"
    assert ler_vinculo(app, user_id) == SEM_VINCULO


def test_vinculo_aceita_a_propria_conta_com_username_cpf(
    app, client_user, user_id, provedor
):
    with app.app_context():
        db.session.get(User, user_id).username = CPF_FORMATADO
        db.session.commit()

    assert _voltar(client_user, _iniciar(client_user, provedor)) == "vinculado"


def test_vinculo_libera_depois_que_o_admin_limpa_a_conta_removida(
    app, client_user, client_admin, provedor
):
    with app.app_context():
        removida = criar_conta("recadastrada", cpf=CPF, sub=SUB, removida=True)

    assert _voltar(client_user, _iniciar(client_user, provedor)) == "conta_em_uso"
    client_admin.post(f"/api/admin/usuarios/{removida}/remover-cpf")
    assert _voltar(client_user, _iniciar(client_user, provedor)) == "vinculado"


@pytest.mark.parametrize(
    "cpf, sub, esperado",
    [
        (OUTRO_CPF, None, "cpf_diferente"),
        (CPF, "sub-antigo", "outra_conta_govbr"),
    ],
)
def test_vinculo_recusa_conta_com_outro_govbr(
    app, client_user, user_id, provedor, cpf, sub, esperado
):
    with app.app_context():
        definir_vinculo(user_id, cpf=cpf, sub=sub)

    assert _voltar(client_user, _iniciar(client_user, provedor)) == esperado
    assert ler_vinculo(app, user_id) == (cpf, sub)


# ── Corridas ─────────────────────────────────────────────────────────────────


@pytest.mark.parametrize(
    "mudanca, esperado, final",
    [
        ({"cpf_govbr": OUTRO_CPF}, "cpf_diferente", (OUTRO_CPF, None)),
        ({"govbr_sub": "outra-aba"}, "outra_conta_govbr", (None, "outra-aba")),
        ({"deleted_at": utc_now()}, "pedido_invalido", SEM_VINCULO),
    ],
    ids=["admin_muda_cpf", "outra_aba_vincula", "admin_remove"],
)
def test_mudanca_durante_a_ida_ao_provedor_e_respeitada(
    app, client_user, user_id, provedor, mudanca, esperado, final
):
    def mudar_por_outra_conexao() -> None:
        with db.engine.begin() as conexao:
            conexao.execute(
                User.__table__.update().where(User.id == user_id).values(**mudanca)
            )

    state = _iniciar(client_user, provedor)
    provedor.ao_trocar_codigo = mudar_por_outra_conexao

    assert _voltar(client_user, state) == esperado
    assert ler_vinculo(app, user_id) == final


@pytest.mark.parametrize(
    "erro, esperado",
    [
        (IntegrityError("UPDATE", {"cpf": CPF}, Exception(CPF)), "conta_em_uso"),
        (OperationalError("UPDATE", {"cpf": CPF}, Exception(CPF)), "falha"),
    ],
    ids=["indice_unico", "deadlock"],
)
def test_erro_de_banco_vira_recusa_sem_vazar_parametros(
    app, client_user, user_id, provedor, monkeypatch, caplog, erro, esperado
):
    def commit_falho() -> None:
        raise erro

    state = _iniciar(client_user, provedor)
    monkeypatch.setattr(db.session, "commit", commit_falho)
    with caplog.at_level(logging.DEBUG):
        assert _voltar(client_user, state) == esperado
    monkeypatch.undo()

    assert CPF not in caplog.text
    assert ler_vinculo(app, user_id) == SEM_VINCULO


# ── Logout ───────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("recusado", [False, True])
def test_logout_encerra_o_govbr_aberto_pelo_vinculo(
    app, client_user, provedor, recusado
):
    """Vale na recusa também: a sessão do gov.br foi aberta do mesmo jeito."""
    if recusado:
        with app.app_context():
            criar_conta("dona", cpf=CPF)
    codigo = _voltar(client_user, _iniciar(client_user, provedor))
    assert codigo == ("conta_em_uso" if recusado else "vinculado")

    destino = urlparse(client_user.get("/logout").headers["Location"])

    assert destino.hostname == "idp.exemplo.gov.br"
    assert parse_qs(destino.query)["id_token_hint"] == [ID_TOKEN]
    assert "govbr_id_token" not in _sessao(client_user)


def test_logout_federado_desligado_vai_ao_login(app, client_user, provedor):
    app.config["GOVBR_OIDC_FEDERATED_LOGOUT_ENABLED"] = False
    _voltar(client_user, _iniciar(client_user, provedor))

    assert client_user.get("/logout").headers["Location"] == "/login"


def test_remover_o_vinculo_nao_esquece_a_sessao_do_govbr(client_user, provedor):
    _voltar(client_user, _iniciar(client_user, provedor))
    client_user.post("/api/conta/govbr/remover")

    destino = client_user.get("/logout").headers["Location"]
    assert urlparse(destino).hostname == "idp.exemplo.gov.br"


def test_cookie_cabe_no_navegador_com_token_grande(client_user, provedor):
    """O navegador descarta cookie acima de ~4 KB, e a sessão iria junto."""
    provedor.tokens["id_token"] = secrets.token_urlsafe(1500)  # 2000 caracteres
    _voltar(client_user, _iniciar(client_user, provedor))

    resposta = client_user.post(INICIAR)

    (cookie,) = resposta.headers.getlist("Set-Cookie")
    assert len(cookie) < 4096


# ── Auditoria ────────────────────────────────────────────────────────────────


def test_eventos_de_auditoria_sem_cpf_sub_nem_token(
    app, client_user, client_admin, user_id, provedor, caplog
):
    with app.app_context():
        db.session.get(User, user_id).username = CPF_FORMATADO
        db.session.commit()

    with caplog.at_level(logging.INFO):
        _voltar(client_user, _iniciar(client_user, provedor))
        _voltar(client_user, _iniciar(client_user, provedor))
        client_user.post("/api/conta/govbr/remover")
        _voltar(client_user, _iniciar(client_user), code="codigo-secreto")
        client_admin.post(f"/api/admin/usuarios/{user_id}/remover-cpf")
        provedor.erro_na_troca = GovBrOIDCError(f"HTTP 400 {CPF} token-vazado")
        state = _iniciar(client_user, provedor)
        _voltar(client_user, state, code="codigo-secreto")

    eventos = [
        linha.getMessage()
        for linha in caplog.records
        if linha.getMessage().startswith("auth_event")
    ]
    assert [evento.split()[1] for evento in eventos] == [
        "event=govbr_linked",
        "event=govbr_link_unchanged",
        "event=govbr_cpf_unlinked",
        "event=govbr_link_refused_nonce",
        "event=govbr_unlinked_by_admin",
        "event=govbr_link_refused_provedor",
    ]
    assert all(f"user_id={user_id} username=529********" in e for e in eventos)
    proibidos = (CPF, CPF_FORMATADO, SUB, ID_TOKEN, "token-vazado", "codigo-secreto")
    assert not [texto for texto in proibidos if texto in caplog.text]
    assert "_flashes" not in _sessao(client_user)
