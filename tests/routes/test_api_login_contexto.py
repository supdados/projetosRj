"""Contrato de ``GET /api/login/contexto`` (rota pública da tela de login da SPA)."""

from __future__ import annotations

import time

_GOVBR_CONFIG = {
    "GOVBR_OIDC_ENABLED": True,
    "GOVBR_OIDC_BASE_URL": "https://idp.example.com",
    "GOVBR_OIDC_REALM": "my-realm",
    "GOVBR_OIDC_CLIENT_ID": "my-client",
    "GOVBR_OIDC_CLIENT_SECRET": "secret",
    "GOVBR_OIDC_REDIRECT_URI": "https://app.example.com/callback",
}
_STATS_KEYS = {"areas", "projetos_vigentes", "projetos_finalizados", "tarefas"}


def _fetch_contexto(client) -> dict:
    response = client.get("/api/login/contexto")
    assert response.status_code == 200
    assert response.is_json
    body = response.get_json()
    assert body["ok"] is True
    return body["data"]


def test_anonimo_recebe_flag_e_estatisticas(client, seed_data):
    data = _fetch_contexto(client)

    assert set(data) == {"govbr_habilitado", "estatisticas"}
    assert data["govbr_habilitado"] is False
    assert set(data["estatisticas"]) == _STATS_KEYS
    for key, value in data["estatisticas"].items():
        assert type(value) is int, key
    assert data["estatisticas"]["projetos_vigentes"] == 3
    assert data["estatisticas"]["tarefas"] == 3


def test_flag_govbr_liga_com_a_config_completa(app, client):
    app.config.update(_GOVBR_CONFIG)

    assert _fetch_contexto(client)["govbr_habilitado"] is True


def test_logado_recebe_a_mesma_resposta_sem_dado_de_usuario(
    client, client_user, seed_data
):
    anonimo = client.get("/api/login/contexto")
    logado = client_user.get("/api/login/contexto")

    assert logado.status_code == 200
    assert logado.get_json() == anonimo.get_json()
    corpo = logado.get_data(as_text=True)
    assert seed_data["user_username"] not in corpo
    assert "Usuario Auditoria" not in corpo
    assert '"user' not in corpo


def test_sessao_vencida_da_401_uma_vez_e_depois_200(app, client, seed_data):
    """Exceção conhecida: o teto da sessão responde 401 e limpa o cookie; o
    cliente repete a chamada uma vez e recebe o contexto normal."""
    with client.session_transaction() as sessao:
        sessao["user_id"] = seed_data["user_id"]
        sessao["login_at"] = (
            time.time() - app.permanent_session_lifetime.total_seconds() - 60
        )

    primeira = client.get("/api/login/contexto")

    assert primeira.status_code == 401
    assert primeira.get_json()["error"]["code"] == "unauthenticated"
    assert _fetch_contexto(client)["govbr_habilitado"] is False
