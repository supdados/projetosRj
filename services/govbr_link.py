"""Vínculo da conta com o gov.br, provado pela entrada da pessoa no gov.br.

Regras e escrita do vínculo pedido em Ajustes; a sessão e o redirecionamento
ficam em ``routes/govbr_link.py``. É mais rígido que o login de propósito: aqui
um engano entrega a conta de uma pessoa a outra.

Nada deste módulo loga CPF, ``sub``, token ou texto do provedor — nem ``str`` de
exceção, porque ``IntegrityError`` traz os parâmetros do SQL.
"""

from __future__ import annotations

import re
import secrets
import time
from collections.abc import Mapping
from dataclasses import dataclass, field
from enum import Enum

from flask import current_app
from sqlalchemy import or_, select, update
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from models import User, db
from services.govbr_oidc import (
    GovBrOIDCError,
    decode_jwt_payload,
    exchange_code_for_tokens,
    fetch_userinfo,
    mask_cpf,
)

# Diferença de relógio aceita entre o app e o provedor (a mesma do decode do JWT).
CLOCK_LEEWAY_SECONDS = 30
# Menos dígitos que isso não é CPF, nem com os zeros à esquerda perdidos.
MIN_CPF_LIKE_DIGITS = 9

_STRICT_CPF = re.compile(r"[0-9]{11}|[0-9]{3}\.[0-9]{3}\.[0-9]{3}-[0-9]{2}")


class LinkOutcome(str, Enum):
    """Desfecho da gravação; o valor é o motivo usado na auditoria."""

    LINKED = "vinculado"
    UNCHANGED = "sem_mudanca"
    OTHER_GOVBR = "outra_conta_govbr"
    CPF_MISMATCH = "cpf_diferente"
    IN_USE = "conta_em_uso"
    USER_GONE = "conta_indisponivel"
    DB_ERROR = "banco"


class GovBrIdentityError(Exception):
    """Identidade recusada; ``reason`` é um motivo curto, sem dado do provedor."""

    def __init__(self, reason: str) -> None:
        super().__init__(reason)
        self.reason = reason


@dataclass(frozen=True)
class AuditIdentity:
    """Conta como aparece na auditoria: ``username`` que é CPF sai mascarado."""

    id: int
    username: str


@dataclass(frozen=True)
class VerifiedTokens:
    """ID token já conferido (assinatura, emissor, público, nonce e ``sub``)."""

    sub: str
    claims: Mapping[str, object] = field(repr=False)
    id_token: str = field(repr=False)
    access_token: str = field(repr=False)


def audit_identity(user: User) -> AuditIdentity:
    """Ex.: username ``529.982.247-25`` → ``AuditIdentity(7, "529********")``."""
    return AuditIdentity(id=user.id, username=mask_if_cpf(user.username))


def mask_if_cpf(text: str) -> str:
    """Mascara o username ou nome que é (ou contém) um CPF; os demais saem iguais.

    Exemplo: ``mask_if_cpf("maria.silva")`` → ``"maria.silva"``.
    """
    digits = "".join(char for char in text if char.isdigit())
    return mask_cpf(digits) if len(digits) >= MIN_CPF_LIKE_DIGITS else text


def cpf_from_username(username: str) -> str | None:
    """CPF de um username antigo, com pontuação, espaço ou sem zero à esquerda.

    Exemplo: ``cpf_from_username("1.234.567-97")`` → ``"00123456797"``.
    """
    digits = re.sub(r"[\s.\-/]", "", username)
    if not (digits.isascii() and digits.isdigit()):
        return None
    if not MIN_CPF_LIKE_DIGITS <= len(digits) <= 11:
        return None
    return digits.zfill(11)


def parse_strict_cpf(raw_value: object) -> str | None:
    """CPF de uma claim: só 11 dígitos ou 000.000.000-00, com dígitos certos.

    ``normalize_cpf`` não serve aqui: ela acha CPF dentro de texto qualquer
    (``x52998224725``), e uma claim assim não prova de quem é a conta.
    """
    if not isinstance(raw_value, str) or not _STRICT_CPF.fullmatch(raw_value):
        return None
    cpf = re.sub(r"[.\-]", "", raw_value)
    return cpf if _has_valid_check_digits(cpf) else None


def _has_valid_check_digits(cpf: str) -> bool:
    if len(set(cpf)) == 1:
        return False
    return cpf[9:] == _check_digit(cpf[:9]) + _check_digit(cpf[:10])


def _check_digit(base: str) -> str:
    total = sum(
        int(digit) * weight for digit, weight in zip(base, range(len(base) + 1, 1, -1))
    )
    return str(total * 10 % 11 % 10)


def redeem_code(
    config: Mapping[str, object], *, code: str, nonce: str
) -> VerifiedTokens:
    """Troca o code e confere o ID token. O ``sub`` sai só dele, nunca do userinfo."""
    try:
        tokens = exchange_code_for_tokens(config, code=code)
        id_token, access_token = tokens.get("id_token"), tokens.get("access_token")
        if not id_token or not access_token:
            raise GovBrIdentityError("token_incompleto")
        claims = decode_jwt_payload(id_token, config=config)
    except GovBrOIDCError as exc:
        raise GovBrIdentityError("provedor") from exc

    returned_nonce = claims.get("nonce")
    if not isinstance(returned_nonce, str) or not same_secret(returned_nonce, nonce):
        raise GovBrIdentityError("nonce")
    sub = claims.get("sub")
    if not isinstance(sub, str) or not sub:
        raise GovBrIdentityError("sub")
    return VerifiedTokens(sub, claims, id_token, access_token)


def same_secret(received: str, expected: str) -> bool:
    """Compara em tempo constante; em bytes, porque ``str`` não ASCII dá TypeError."""
    return secrets.compare_digest(received.encode(), expected.encode())


def require_recent_login(tokens: VerifiedTokens, *, requested_at: float) -> None:
    """Recusa a sessão do gov.br que já estava aberta antes do pedido.

    ``auth_time`` ausente também é recusa: ``prompt=login`` passa pelo navegador
    e quem pede o vínculo consegue apagá-lo da URL.
    """
    auth_time = tokens.claims.get("auth_time")
    if auth_time is None:
        raise GovBrIdentityError("sem_auth_time")
    if isinstance(auth_time, bool) or not isinstance(auth_time, (int, float)):
        raise GovBrIdentityError("auth_time_invalido")
    earliest = requested_at - CLOCK_LEEWAY_SECONDS
    if not earliest <= auth_time <= time.time() + CLOCK_LEEWAY_SECONDS:
        raise GovBrIdentityError("autenticacao_antiga")


def fetch_verified_cpf(config: Mapping[str, object], tokens: VerifiedTokens) -> str:
    """CPF da pessoa que entrou; ID token e userinfo não podem se contradizer."""
    try:
        userinfo = fetch_userinfo(config, access_token=tokens.access_token)
    except GovBrOIDCError as exc:
        raise GovBrIdentityError("provedor") from exc
    if userinfo.get("sub") != tokens.sub:
        raise GovBrIdentityError("sub")

    claims = (tokens.claims, userinfo)
    raw_values = [source.get("preferred_username") for source in claims]
    cpfs = {parse_strict_cpf(value) for value in raw_values if value is not None}
    cpf = cpfs.pop() if len(cpfs) == 1 else None
    if cpf is None:
        raise GovBrIdentityError("sem_cpf")
    return cpf


def link_govbr_identity(user_id: int, *, sub: str, cpf: str) -> LinkOutcome:
    """Grava ``cpf`` e ``sub`` na conta, ou diz por que não gravou.

    Exemplo:
        >>> link_govbr_identity(7, sub="f3a1", cpf="52998224725")
        <LinkOutcome.LINKED: 'vinculado'>
    """
    try:
        # O MySQL congela a leitura no começo da transação, antes das chamadas ao
        # provedor. Sem abrir outra, a mudança feita pelo administrador nesse
        # meio-tempo ficaria invisível.
        db.session.rollback()
        return _check_and_write(user_id, sub, cpf)
    except IntegrityError:
        db.session.rollback()
        return LinkOutcome.IN_USE
    except SQLAlchemyError as exc:
        db.session.rollback()
        current_app.logger.error("vinculo_govbr erro_banco=%s", type(exc).__name__)
        return LinkOutcome.DB_ERROR


def _check_and_write(user_id: int, sub: str, cpf: str) -> LinkOutcome:
    blocked = _account_outcome(user_id, sub, cpf)
    if blocked is not None:
        return blocked
    if _identity_in_use(user_id, sub, cpf):
        return LinkOutcome.IN_USE
    if not _write_link(user_id, sub, cpf):
        # A conta mudou entre a conferência e a escrita: classifica de novo.
        db.session.rollback()
        return _account_outcome(user_id, sub, cpf) or LinkOutcome.DB_ERROR
    db.session.commit()
    return LinkOutcome.LINKED


def _account_outcome(user_id: int, sub: str, cpf: str) -> LinkOutcome | None:
    """Desfecho já decidido pela própria conta; ``None`` = pode vincular."""
    account = db.session.execute(
        select(User.deleted_at, User.govbr_sub, User.cpf_govbr).where(
            User.id == user_id
        )
    ).one_or_none()
    if account is None or account.deleted_at is not None:
        return LinkOutcome.USER_GONE
    if account.govbr_sub:
        same = account.govbr_sub == sub
        return LinkOutcome.UNCHANGED if same else LinkOutcome.OTHER_GOVBR
    if account.cpf_govbr and account.cpf_govbr != cpf:
        return LinkOutcome.CPF_MISMATCH
    return None


def _identity_in_use(user_id: int, sub: str, cpf: str) -> bool:
    """True se o ``sub`` ou o CPF é de outra conta, ativa ou removida."""
    owner = select(User.id).where(
        User.id != user_id, or_(User.govbr_sub == sub, User.cpf_govbr == cpf)
    )
    if db.session.execute(owner.limit(1)).first() is not None:
        return True
    return bool(accounts_with_cpf_username(cpf, except_user_id=user_id))


def accounts_with_cpf_username(
    cpf: str, *, except_user_id: int, active_only: bool = False
) -> list[int]:
    """Ids de outras contas cujo username é este CPF, em qualquer formato.

    Lê todos os usernames porque o formato antigo varia (ponto, espaço, zero à
    esquerda perdido). Só roda em vínculo e em primeiro login, que são raros.
    """
    query = select(User.id, User.username).where(User.id != except_user_id)
    if active_only:
        query = query.where(User.deleted_at.is_(None))
    rows = db.session.execute(query.order_by(User.id)).all()
    return [row.id for row in rows if cpf_from_username(row.username) == cpf]


def login_cpf_is_disputed(user_id: int, cpf: str) -> bool:
    """True se outra conta ativa tem como username o CPF pendente nesta conta."""
    return bool(
        accounts_with_cpf_username(cpf, except_user_id=user_id, active_only=True)
    )


def _write_link(user_id: int, sub: str, cpf: str) -> bool:
    """UPDATE condicional: duas abas da mesma conta não sobrescrevem uma à outra."""
    result = db.session.execute(
        update(User)
        .where(
            User.id == user_id,
            User.deleted_at.is_(None),
            User.govbr_sub.is_(None),
            or_(User.cpf_govbr.is_(None), User.cpf_govbr == cpf),
        )
        .values(cpf_govbr=cpf, govbr_sub=sub)
        .execution_options(synchronize_session=False)
    )
    return result.rowcount == 1
