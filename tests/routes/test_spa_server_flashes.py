"""Contrato da meta ``server-flashes`` do shell da SPA (``routes/spa.py``).

``_render_spa()`` drena os flashes da sessão e os injeta, em JSON escapado para
atributo HTML, no placeholder ``%SERVER_FLASHES%`` de ``frontend/src/app.html``.
Vale para TODA página servida pelo shell (``/login``, ``/dashboard``...).
"""

from __future__ import annotations

import html
import json
import os
import re
from pathlib import Path

import pytest

import routes.spa as spa_module

requires_spa_build = pytest.mark.skipif(
    not (
        os.path.exists(spa_module._BUNDLE_INDEX_PATH)
        and os.path.exists(spa_module._ROUTE_MANIFEST_PATH)
    ),
    reason="requer bundle da SPA (npm run build em frontend/)",
)

_APP_HTML_PATH = Path(__file__).resolve().parents[2] / "frontend" / "src" / "app.html"
_SERVER_FLASHES_META = re.compile(r'<meta name="server-flashes" content="([^"]*)"')


def _set_flashes(client, flashes: list[tuple[str, str]]) -> None:
    with client.session_transaction() as session:
        session["_flashes"] = flashes


def _served_flashes(response) -> list[dict[str, str]]:
    """Extrai a meta como o navegador faria (decodifica entidades e faz JSON.parse)."""
    assert response.status_code == 200
    match = _SERVER_FLASHES_META.search(response.get_data(as_text=True))
    assert match, "meta server-flashes ausente no shell"
    return json.loads(html.unescape(match.group(1)))


def test_sem_flashes_sai_lista_vazia(client, fake_spa_shell):
    body = client.get("/login").get_data(as_text=True)

    assert '<meta name="server-flashes" content="[]"' in body
    assert "%SERVER_FLASHES%" not in body


def test_categorias_sao_normalizadas(client, fake_spa_shell):
    _set_flashes(
        client, [("danger", "A"), ("error", "B"), ("message", "C"), ("foo", "D")]
    )

    flashes = _served_flashes(client.get("/login"))

    assert flashes == [
        {"category": "danger", "message": "A"},
        {"category": "danger", "message": "B"},
        {"category": "info", "message": "C"},
        {"category": "info", "message": "D"},
    ]


def test_categorias_validas_passam_como_estao(client, fake_spa_shell):
    categorias = ["success", "info", "warning", "danger"]
    _set_flashes(client, [(categoria, categoria) for categoria in categorias])

    flashes = _served_flashes(client.get("/login"))

    assert [flash["category"] for flash in flashes] == categorias


def test_segundo_get_sai_vazio_porque_os_flashes_foram_drenados(client, fake_spa_shell):
    _set_flashes(client, [("info", "Uma vez só")])

    assert _served_flashes(client.get("/login")) == [
        {"category": "info", "message": "Uma vez só"}
    ]
    assert _served_flashes(client.get("/login")) == []
    with client.session_transaction() as session:
        assert "_flashes" not in session


def test_so_os_cinco_mais_recentes_em_ordem(client, fake_spa_shell):
    _set_flashes(client, [("info", f"m{indice}") for indice in range(1, 8)])

    flashes = _served_flashes(client.get("/login"))

    assert [flash["message"] for flash in flashes] == ["m3", "m4", "m5", "m6", "m7"]


def test_sucesso_de_login_legado_e_descartado(client_user, fake_spa_shell):
    """Sessões abertas antes do deploy carregam o flash de sucesso que o login
    gravava e ninguém via: não pode virar toast no 1º carregamento."""
    _set_flashes(
        client_user,
        [
            ("success", "Login bem-sucedido, Ana!"),
            ("success", "Login gov.br bem-sucedido, Ana!"),
            ("info", "Aviso real"),
        ],
    )

    flashes = _served_flashes(client_user.get("/dashboard"))

    assert flashes == [{"category": "info", "message": "Aviso real"}]


def test_sucesso_de_login_legado_nao_ocupa_vaga_dos_cinco(client, fake_spa_shell):
    reais = [("info", f"m{indice}") for indice in range(1, 6)]
    _set_flashes(client, reais + [("success", "Login bem-sucedido, Ana!")])

    flashes = _served_flashes(client.get("/login"))

    assert [flash["message"] for flash in flashes] == ["m1", "m2", "m3", "m4", "m5"]


def test_mensagem_com_html_nao_injeta_script(client, fake_spa_shell):
    hostil = '"><script>alert(1)</script>'
    _set_flashes(client, [("danger", hostil)])

    response = client.get("/login")
    body = response.get_data(as_text=True)

    assert "<script>alert(1)" not in body
    assert _served_flashes(response) == [{"category": "danger", "message": hostil}]


@pytest.mark.parametrize(
    "mensagem",
    [
        "fim </script> do texto",
        "quebra de linha",
        "aspas \" e ' e & e < >",
        "Sessão expirada. Faça login novamente.",
    ],
)
def test_round_trip_preserva_o_texto_exato(client, fake_spa_shell, mensagem):
    _set_flashes(client, [("warning", mensagem)])

    response = client.get("/login")

    assert "</script> do texto" not in response.get_data(as_text=True)
    assert _served_flashes(response) == [{"category": "warning", "message": mensagem}]


def test_acento_sai_literal_no_atributo(client, fake_spa_shell):
    _set_flashes(client, [("info", "Você foi desconectado.")])

    body = client.get("/login").get_data(as_text=True)

    assert "Você foi desconectado." in body
    assert "\\u00ea" not in body


def test_placeholder_dentro_do_flash_nao_e_reprocessado(client, fake_spa_shell):
    """A troca de %SERVER_FLASHES% é a última: placeholders no texto voltam literais."""
    _set_flashes(client, [("info", "%CSP_NONCE% %CSRF_TOKEN%")])

    flashes = _served_flashes(client.get("/login"))

    assert flashes == [{"category": "info", "message": "%CSP_NONCE% %CSRF_TOKEN%"}]


def test_dashboard_logado_tambem_drena(client_user, fake_spa_shell):
    _set_flashes(client_user, [("success", "Google Calendar conectado.")])

    flashes = _served_flashes(client_user.get("/dashboard"))

    assert flashes == [{"category": "success", "message": "Google Calendar conectado."}]
    with client_user.session_transaction() as session:
        assert "_flashes" not in session


@requires_spa_build
def test_build_real_nao_vaza_o_placeholder(client):
    """Vale com o build antigo (sem a meta) e com o novo (meta substituída)."""
    body = client.get("/colecoes").get_data(as_text=True)

    assert "%SERVER_FLASHES%" not in body


def test_app_html_declara_a_meta_server_flashes():
    """Fonte única do shell: a meta precisa existir para o runtime substituí-la."""
    source = _APP_HTML_PATH.read_text(encoding="utf-8")

    assert 'name="server-flashes" content="%SERVER_FLASHES%"' in source
