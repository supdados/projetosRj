"""Provedor gov.br de mentira e contas de apoio dos testes de vínculo."""

from __future__ import annotations

import time
from collections.abc import Callable
from typing import Any

from flask import Flask

import services.govbr_link as govbr_link
from models import User, db
from services.govbr_oidc import GovBrOIDCError
from time_utils import utc_now

CPF = "52998224725"
CPF_FORMATADO = "529.982.247-25"
OUTRO_CPF = "11144477735"
SUB = "sub-da-pessoa"
ID_TOKEN = "id-token-do-vinculo"
CALLBACK_OFICIAL = "https://projetos.exemplo.gov.br/auth/govbr/callback"


def ligar_govbr(app: Flask, **extra: Any) -> None:
    app.config.update(
        GOVBR_OIDC_ENABLED=True,
        GOVBR_OIDC_BASE_URL="https://idp.exemplo.gov.br",
        GOVBR_OIDC_REALM="rj",
        GOVBR_OIDC_CLIENT_ID="cliente",
        GOVBR_OIDC_CLIENT_SECRET="segredo-do-cliente",
        GOVBR_OIDC_REDIRECT_URI=CALLBACK_OFICIAL,
        GOVBR_OIDC_POST_LOGOUT_REDIRECT_URI="https://projetos.exemplo.gov.br/login",
        GOVBR_OIDC_FEDERATED_LOGOUT_ENABLED=True,
        **extra,
    )


class ProvedorFake:
    """Responde no lugar do gov.br. Mude ``id_claims``/``userinfo`` antes do retorno.

    ``ao_trocar_codigo`` roda no meio da chamada de rede: é onde o administrador
    muda a conta nos testes de corrida.
    """

    def __init__(self) -> None:
        self.nonce = ""
        self.id_claims: dict[str, Any] = {
            "sub": SUB,
            "preferred_username": CPF,
            "auth_time": int(time.time()),
        }
        self.userinfo: dict[str, Any] = {"sub": SUB, "preferred_username": CPF}
        self.tokens: dict[str, Any] = {"access_token": "acesso", "id_token": ID_TOKEN}
        self.redirect_uris: list[str] = []
        self.erro_na_troca: GovBrOIDCError | None = None
        self.erro_no_jwt: GovBrOIDCError | None = None
        self.ao_trocar_codigo: Callable[[], None] | None = None

    @property
    def trocas(self) -> int:
        return len(self.redirect_uris)

    def exchange_code_for_tokens(self, config: Any, *, code: str) -> dict[str, Any]:
        self.redirect_uris.append(config["GOVBR_OIDC_REDIRECT_URI"])
        if self.erro_na_troca:
            raise self.erro_na_troca
        if self.ao_trocar_codigo:
            self.ao_trocar_codigo()
        return dict(self.tokens)

    def decode_jwt_payload(self, _token: str, *, config: Any) -> dict[str, Any]:
        if self.erro_no_jwt:
            raise self.erro_no_jwt
        return {"nonce": self.nonce, **self.id_claims}

    def fetch_userinfo(self, _config: Any, *, access_token: str) -> dict[str, Any]:
        return dict(self.userinfo)

    def instalar(self, monkeypatch: Any) -> "ProvedorFake":
        for nome in (
            "exchange_code_for_tokens",
            "decode_jwt_payload",
            "fetch_userinfo",
        ):
            monkeypatch.setattr(govbr_link, nome, getattr(self, nome))
        return self


def criar_conta(
    username: str,
    *,
    cpf: str | None = None,
    sub: str | None = None,
    removida: bool = False,
) -> int:
    """Cria a conta (dentro de um app_context) e devolve o id."""
    user = User(username=username, name=f"Pessoa {username}", orgao="SETD")
    user.set_password("senha123")
    user.cpf_govbr, user.govbr_sub = cpf, sub
    user.deleted_at = utc_now() if removida else None
    db.session.add(user)
    db.session.commit()
    return user.id


def definir_vinculo(user_id: int, *, cpf: str | None, sub: str | None = None) -> None:
    user = db.session.get(User, user_id)
    user.cpf_govbr, user.govbr_sub = cpf, sub
    db.session.commit()


def ler_vinculo(app: Flask, user_id: int) -> tuple[str | None, str | None]:
    """``(cpf_govbr, govbr_sub)`` gravados no banco."""
    with app.app_context():
        user = db.session.get(User, user_id)
        return user.cpf_govbr, user.govbr_sub
