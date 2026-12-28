#!/usr/bin/env python3
"""Lista os vínculos gov.br que o administrador precisa conferir. Só leitura.

Até o vínculo passar a exigir a entrada no gov.br, qualquer pessoa podia digitar
em Ajustes o CPF de outra, e o primeiro login do dono caía na conta de quem
digitou. Entram na lista:

- contas com CPF que nunca entraram pelo gov.br (o primeiro login do dono do CPF
  vai cair nelas);
- contas cujo CPF é o username de outra conta, mesmo já vinculadas;
- contas removidas que ainda guardam CPF ou vínculo (o dono não consegue vincular
  a conta nova enquanto isso não for limpo).

O banco não guarda quem cadastrou o CPF, a própria pessoa ou o administrador: a
conferência é caso a caso. CPF sai mascarado, inclusive no username.

Uso:
    venv/bin/python scripts/admin/listar_cpf_sem_primeiro_login.py    # produção
    .venv/bin/python scripts/admin/listar_cpf_sem_primeiro_login.py   # homologação
"""

from __future__ import annotations

import sys
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from sqlalchemy import Row, or_, select

from models import User, db
from scripts.migrations.backfill_cpf_govbr import _standalone_app
from services.govbr_link import accounts_with_cpf_username, mask_if_cpf
from services.govbr_oidc import mask_cpf


@dataclass(frozen=True)
class SuspectAccount:
    """Conta a conferir, já sem nenhum CPF completo."""

    user_id: int
    name: str
    username: str
    masked_cpf: str
    first_login_done: bool
    removed: bool
    same_cpf_username_ids: tuple[int, ...]


def list_suspect_accounts() -> list[SuspectAccount]:
    """Contas a conferir, por id. Ex.: ``[a.user_id for a in list_suspect_accounts()]``."""
    query = (
        select(
            User.id,
            User.name,
            User.username,
            User.cpf_govbr,
            User.govbr_sub,
            User.deleted_at,
        )
        .where(or_(User.cpf_govbr.is_not(None), User.govbr_sub.is_not(None)))
        .order_by(User.id)
    )
    accounts = [_describe(row) for row in db.session.execute(query).all()]
    return [account for account in accounts if _needs_review(account)]


def _describe(row: Row) -> SuspectAccount:
    cpf = row.cpf_govbr or ""
    same_cpf = accounts_with_cpf_username(cpf, except_user_id=row.id) if cpf else []
    return SuspectAccount(
        user_id=row.id,
        name=mask_if_cpf(row.name),
        username=mask_if_cpf(row.username),
        masked_cpf=mask_cpf(cpf) if cpf else "sem CPF",
        first_login_done=bool(row.govbr_sub),
        removed=row.deleted_at is not None,
        same_cpf_username_ids=tuple(same_cpf),
    )


def _needs_review(account: SuspectAccount) -> bool:
    return (
        not account.first_login_done
        or account.removed
        or bool(account.same_cpf_username_ids)
    )


def _format_account(account: SuspectAccount) -> str:
    line = (
        f"  id={account.user_id} | {account.name} | {account.username} | "
        f"CPF {account.masked_cpf} | "
        f"{'já entrou' if account.first_login_done else 'sem primeiro login'} | "
        f"{'removida' if account.removed else 'ativa'}"
    )
    if not account.same_cpf_username_ids:
        return line
    ids = ", ".join(str(user_id) for user_id in account.same_cpf_username_ids)
    return f"{line} | CPF É O USERNAME DE: id {ids}"


def print_report(accounts: Sequence[SuspectAccount]) -> None:
    """Imprime uma conta por linha e os totais."""
    for account in accounts:
        print(_format_account(account))
    pending = sum(not account.first_login_done for account in accounts)
    conflicts = sum(bool(account.same_cpf_username_ids) for account in accounts)
    removed = sum(account.removed for account in accounts)
    print(
        f"\n{len(accounts)} conta(s) a conferir: {pending} sem primeiro login, "
        f"{conflicts} com CPF igual ao username de outra, {removed} removida(s)."
    )


def main() -> int:
    with _standalone_app().app_context():
        print_report(list_suspect_accounts())
    return 0


if __name__ == "__main__":
    sys.exit(main())
