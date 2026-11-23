"""Flashes do callback OAuth do Google Calendar (``/calendar/oauth/callback``).

O shell da SPA passou a exibir os flashes da sessão como toast (meta
``server-flashes``). Por isso o callback não pode refletir texto vindo da URL
(``?error=``, montável por qualquer um) nem o ``str()`` de uma exceção do banco,
que carrega os tokens do Google nos ``[parameters: ...]`` do SQL.
"""

from __future__ import annotations

import json

import pytest

import routes.calendars.helpers as calendar_helpers
import routes.calendars.oauth as calendar_oauth
from models import db

_STATE = "state-feedback"
_REDIRECT_URI = "http://localhost:5002/calendar/oauth/callback"
_HOSTILE_TEXT = "Sua conta será bloqueada. Ligue para 0800 000 0000"
_REFRESH_TOKEN = "refresh-token-secreto"


class FakeCommitFailure(Exception):
    """Imita o erro do SQLAlchemy: o texto traz o SQL e os parâmetros (tokens)."""

    def __init__(self) -> None:
        super().__init__(
            "UPDATE user_calendar_connection SET refresh_token=? "
            f"[parameters: ('{_REFRESH_TOKEN}',)]"
        )
        self.orig = "database is locked"


@pytest.fixture
def google_calendar_enabled(app, tmp_path):
    """Liga a integração com um client_secret falso (o real é gitignored)."""
    secret_path = tmp_path / "client_secret.json"
    secret_path.write_text(
        json.dumps(
            {
                "web": {
                    "client_id": "fake-client-id.apps.googleusercontent.com",
                    "client_secret": "fake-client-secret",
                    "redirect_uris": [_REDIRECT_URI],
                }
            }
        ),
        encoding="utf-8",
    )
    app.config.update(
        GOOGLE_CALENDAR_ENABLED=True,
        GOOGLE_CALENDAR_CLIENT_SECRET_FILE=str(secret_path),
        GOOGLE_CALENDAR_REDIRECT_URI=_REDIRECT_URI,
        GOOGLE_CALENDAR_DEFAULT_ID="primary",
    )
    return app


def _start_oauth_flow(client) -> None:
    with client.session_transaction() as session:
        session[calendar_helpers.GOOGLE_AUTH_STATE_SESSION_KEY] = _STATE
        session[calendar_helpers.GOOGLE_AUTH_REDIRECT_SESSION_KEY] = _REDIRECT_URI


def _pop_flashes(client) -> list[tuple[str, str]]:
    with client.session_transaction() as session:
        return list(session.pop("_flashes", []))


def _callback(client, query: dict[str, str]):
    response = client.get(
        "/calendar/oauth/callback", query_string=query, follow_redirects=False
    )
    assert response.status_code == 302
    assert response.headers["Location"].endswith("/calendarios")
    return response


def test_error_forjado_sem_state_nao_reflete_o_texto(
    client_user, google_calendar_enabled
):
    """Link de phishing: só o aviso fixo de state divergente, nada do atacante."""
    _callback(client_user, {"error": _HOSTILE_TEXT})

    flashes = _pop_flashes(client_user)

    assert flashes == [
        ("danger", "Resposta OAuth do Google inválida (state divergente).")
    ]


def test_error_desconhecido_com_state_valido_usa_mensagem_generica(
    client_user, google_calendar_enabled
):
    _start_oauth_flow(client_user)

    _callback(client_user, {"error": _HOSTILE_TEXT, "state": _STATE})

    flashes = _pop_flashes(client_user)
    assert flashes == [("danger", calendar_oauth._GOOGLE_OAUTH_GENERIC_ERROR)]
    assert all("0800" not in message for _, message in flashes)


def test_access_denied_tem_mensagem_propria(client_user, google_calendar_enabled):
    _start_oauth_flow(client_user)

    _callback(client_user, {"error": "access_denied", "state": _STATE})

    assert _pop_flashes(client_user) == [
        (
            "danger",
            "Autorização Google cancelada: o acesso à agenda não foi concedido.",
        )
    ]


def _fake_successful_google_exchange(monkeypatch) -> None:
    monkeypatch.setattr(
        calendar_oauth,
        "exchange_google_code_for_tokens",
        lambda _config, *, code, redirect_uri=None: {
            "access_token": f"access-{code}",
            "refresh_token": _REFRESH_TOKEN,
            "expires_in": 3600,
        },
    )
    monkeypatch.setattr(
        calendar_helpers,
        "get_google_userinfo",
        lambda _config, *, access_token: {"sub": "google-1", "email": "a@b.c"},
    )
    monkeypatch.setattr(
        calendar_helpers,
        "_sync_events_from_google",
        lambda connection, force_full=False: {"full_sync": True},
    )
    monkeypatch.setattr(
        calendar_helpers, "_renew_watch_channel", lambda connection: None
    )


def _raise_commit_failure() -> None:
    raise FakeCommitFailure()


def test_falha_no_commit_nao_expoe_o_erro_nem_o_token(
    client_user, google_calendar_enabled, monkeypatch
):
    _fake_successful_google_exchange(monkeypatch)
    _start_oauth_flow(client_user)

    with monkeypatch.context() as patch:
        # scoped_session: o atributo na instância sombreia o método só neste bloco.
        patch.setattr(db.session, "commit", _raise_commit_failure)
        _callback(client_user, {"code": "ok", "state": _STATE})

    flashes = _pop_flashes(client_user)
    assert flashes == [("danger", calendar_oauth._CALENDAR_COMMIT_FAILED_MESSAGE)]
    assert all(_REFRESH_TOKEN not in message for _, message in flashes)


@pytest.mark.parametrize(
    "error_code, expected",
    [
        ("access_denied", calendar_oauth._GOOGLE_OAUTH_ERROR_MESSAGES["access_denied"]),
        (
            "admin_policy_enforced",
            calendar_oauth._GOOGLE_OAUTH_ERROR_MESSAGES["admin_policy_enforced"],
        ),
        ("invalid_scope", calendar_oauth._GOOGLE_OAUTH_GENERIC_ERROR),
        ("<b>texto livre</b>", calendar_oauth._GOOGLE_OAUTH_GENERIC_ERROR),
    ],
)
def test_google_oauth_error_message_so_devolve_texto_fixo(error_code, expected):
    assert calendar_oauth._google_oauth_error_message(error_code) == expected


def test_describe_commit_failure_omite_os_parametros_do_sql():
    resumo = calendar_oauth._describe_commit_failure(FakeCommitFailure())

    assert resumo == "FakeCommitFailure: database is locked"
    assert _REFRESH_TOKEN not in resumo
    assert calendar_oauth._describe_commit_failure(RuntimeError("x")) == (
        "RuntimeError"
    )
