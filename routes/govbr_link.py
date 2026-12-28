"""Vínculo gov.br pedido em Ajustes: a sessão e o retorno do provedor.

O retorno usa o ``/auth/govbr/callback`` do login. O que separa os dois é uma
chave própria na sessão, nunca um parâmetro de URL; achado o pedido, este módulo
sempre responde e nada segue para o fluxo de login. As regras de identidade e a
escrita ficam em ``services/govbr_link.py``.

A sessão é um cookie assinado, sem registro no servidor: um cookie antigo
reapresentado traz de volta um pedido já consumido. Quem barra a repetição é o
``code`` (o provedor aceita uma vez), o nonce, a validade curta e a escrita
condicional.
"""

from __future__ import annotations

import secrets
import time
from collections.abc import Callable
from typing import TypedDict

from flask import current_app, g, redirect, request, session
from werkzeug.wrappers import Response as BaseResponse

from services.govbr_link import (
    AuditIdentity,
    GovBrIdentityError,
    LinkOutcome,
    audit_identity,
    fetch_verified_cpf,
    link_govbr_identity,
    redeem_code,
    require_recent_login,
    same_secret,
)
from services.govbr_oidc import build_authorization_url, is_govbr_oidc_enabled

LINK_SESSION_KEY = "govbr_link"
LINK_TTL_SECONDS = 600
# O login usa token_urlsafe, que nunca tem ponto. Serve só para saber de quem é um
# retorno sem pedido na sessão; quem autoriza o vínculo é o pedido guardado.
LINK_STATE_PREFIX = "v."
SETTINGS_PATH = "/conta/ajustes"
LINKED_CODE = "vinculado"
LOGIN_SESSION_KEYS = (
    "govbr_auth_state",
    "govbr_auth_nonce",
    "govbr_auth_redirect_uri",
    "govbr_auth_next",
)

# Motivo da recusa (auditoria) → código que a tela traduz. Lista fechada, igual à
# de frontend/src/lib/utils/vinculoGovbr.ts.
REFUSAL_CODES: dict[str, str] = {
    "sem_pedido": "pedido_invalido",
    "state": "pedido_invalido",
    "outra_sessao": "pedido_invalido",
    "sem_code": "pedido_invalido",
    "expirado": "pedido_expirado",
    "indisponivel": "indisponivel",
    "cancelado": "cancelado",
    "provedor": "falha",
    "token_incompleto": "falha",
    "nonce": "falha",
    "sub": "falha",
    "sem_auth_time": "sem_confirmacao",
    "auth_time_invalido": "reautenticacao",
    "autenticacao_antiga": "reautenticacao",
    "sem_cpf": "sem_cpf",
    LinkOutcome.USER_GONE.value: "pedido_invalido",
    LinkOutcome.OTHER_GOVBR.value: "outra_conta_govbr",
    LinkOutcome.CPF_MISMATCH.value: "cpf_diferente",
    LinkOutcome.IN_USE.value: "conta_em_uso",
    LinkOutcome.DB_ERROR.value: "falha",
}


class PendingLink(TypedDict):
    """Pedido de vínculo guardado na sessão entre o início e o retorno."""

    state: str
    nonce: str
    user_id: int
    requested_at: float


class LinkRefused(Exception):
    """Vínculo recusado; ``reason`` é uma das chaves de ``REFUSAL_CODES``."""

    def __init__(self, reason: str) -> None:
        super().__init__(reason)
        self.reason = reason


def _link_config() -> dict[str, object]:
    """Configuração com o endereço de retorno literal.

    O login deriva o endereço do Host do pedido quando não há
    ``GOVBR_OIDC_REDIRECT_URI_FIXED``. No vínculo, um Host forjado mandaria o
    ``code`` de outra pessoa para o site de quem pediu.
    """
    config = dict(current_app.config)
    fixed = str(config.get("GOVBR_OIDC_REDIRECT_URI_FIXED") or "").strip()
    if fixed:
        config["GOVBR_OIDC_REDIRECT_URI"] = fixed
    return config


def begin_govbr_link(user_id: int) -> str:
    """Guarda o pedido na sessão e devolve o endereço do gov.br.

    Lança ``GovBrOIDCError`` com o gov.br desligado, sem guardar nada. Um login
    gov.br começado antes é descartado.
    """
    state = LINK_STATE_PREFIX + secrets.token_urlsafe(32)
    nonce = secrets.token_urlsafe(32)
    url = build_authorization_url(
        _link_config(), state=state, nonce=nonce, force_login=True
    )
    for key in LOGIN_SESSION_KEYS:
        session.pop(key, None)
    session[LINK_SESSION_KEY] = PendingLink(
        state=state, nonce=nonce, user_id=user_id, requested_at=time.time()
    )
    return url


def discard_pending_link() -> None:
    """Descarta o pedido de vínculo pendente, se houver."""
    session.pop(LINK_SESSION_KEY, None)


def is_link_callback() -> bool:
    """True se este retorno do gov.br é do vínculo, e não do login.

    O pedido pode ter se perdido (outra resposta pode regravar o cookie antigo): o
    prefixo do state faz o aviso sair em Ajustes, e não como erro de login. Sem o
    prefixo é retorno de login, mesmo com a pessoa logada (duas abas de login).
    """
    if LINK_SESSION_KEY in session:
        return True
    state = request.args.get("state", "")
    return g.user is not None and state.startswith(LINK_STATE_PREFIX)


def finish_govbr_link(*, audit: Callable[..., None]) -> BaseResponse:
    """Conclui ou recusa o vínculo e volta para Ajustes com um código curto.

    Nunca autentica nem mexe em ``user_id``, ``auth_provider`` e ``login_at``.
    ``audit`` é ``routes.auth._log_auth_event``, injetado para não haver ciclo.
    """
    # Lido antes da escrita: depois de um erro de banco, g.user não carrega mais.
    who = audit_identity(g.user) if g.user is not None else None
    try:
        outcome = _link_from_callback(who)
    except (LinkRefused, GovBrIdentityError) as refusal:
        audit(f"govbr_link_refused_{refusal.reason}", user=who, provider="govbr")
        return _back_to_settings(REFUSAL_CODES[refusal.reason])
    linked = outcome is LinkOutcome.LINKED
    event = "govbr_linked" if linked else "govbr_link_unchanged"
    audit(event, user=who, provider="govbr")
    return _back_to_settings(LINKED_CODE)


def _back_to_settings(code: str) -> BaseResponse:
    return redirect(f"{SETTINGS_PATH}?govbr={code}")


def _link_from_callback(who: AuditIdentity | None) -> LinkOutcome:
    pending = _take_pending_link(who)
    code = _authorization_code()
    config = _link_config()

    tokens = redeem_code(config, code=code, nonce=pending["nonce"])
    # Guardado mesmo que o vínculo seja recusado adiante: a sessão do gov.br foi
    # aberta do mesmo jeito, e é com ele que o /logout a encerra.
    session["govbr_id_token"] = tokens.id_token

    require_recent_login(tokens, requested_at=pending["requested_at"])
    cpf = fetch_verified_cpf(config, tokens)
    outcome = link_govbr_identity(pending["user_id"], sub=tokens.sub, cpf=cpf)
    if outcome not in (LinkOutcome.LINKED, LinkOutcome.UNCHANGED):
        raise LinkRefused(outcome.value)
    return outcome


def _take_pending_link(who: AuditIdentity | None) -> PendingLink:
    """Retira o pedido da sessão, se ele for desta pessoa e ainda valer.

    O state é conferido antes de retirar: um site externo que abra o callback não
    pode cancelar o vínculo em andamento.
    """
    pending = session.get(LINK_SESSION_KEY)
    if not _is_complete(pending):
        discard_pending_link()
        raise LinkRefused("sem_pedido")
    if not same_secret(request.args.get("state", ""), pending["state"]):
        raise LinkRefused("state")

    discard_pending_link()
    if who is None or who.id != pending["user_id"]:
        raise LinkRefused("outra_sessao")
    if not 0 <= time.time() - pending["requested_at"] <= LINK_TTL_SECONDS:
        raise LinkRefused("expirado")
    return pending


def _is_complete(pending: object) -> bool:
    if not isinstance(pending, dict):
        return False
    return all(pending.get(key) for key in PendingLink.__annotations__)


def _authorization_code() -> str:
    """O ``code`` do retorno; o texto de ``error`` nunca é repetido."""
    if not is_govbr_oidc_enabled(current_app.config):
        raise LinkRefused("indisponivel")
    error = request.args.get("error")
    if error:
        raise LinkRefused("cancelado" if error == "access_denied" else "provedor")
    code = request.args.get("code")
    if not code:
        raise LinkRefused("sem_code")
    return code
