"""Feedback do formulário nativo de login (``POST /login``) no padrão PRG.

O ``/login`` é servido pela SPA: o servidor não re-renderiza mais a tela com o
erro. Toda resposta de erro do POST vira flash + ``303 → /login?local=1``, e a
SPA lê o flash da meta ``server-flashes`` do shell (``routes/spa.py``).
``local=1`` reabre o formulário local mesmo com o Gov.br ligado.

Por que um módulo próprio: ``routes/api/errors.py`` (handlers de CSRF e 429)
também devolve o usuário ao formulário, e importar ``routes.auth`` de lá criaria
import circular. Aqui não há dependência de ``routes.auth``.
"""

from __future__ import annotations

from flask import flash, redirect, request, session, url_for
from werkzeug.wrappers import Response as BaseResponse

from .safe_redirect import safe_internal_path

LOGIN_RATE_LIMIT_MESSAGE = (
    "Muitas tentativas de login. Aguarde um minuto e tente novamente."
)
LOGIN_CSRF_EXPIRED_MESSAGE = "A página de login expirou. Tente entrar novamente."

# Nomes dos campos do formulário nativo de login. São o contrato com
# ``frontend/src/lib/components/login/LocalLoginForm.svelte`` (conferido por
# ``tests/routes/test_login_form_source_contract.py``): renomear de um lado só
# faz todo login local cair em "Usuário e senha são obrigatórios.".
LOGIN_USERNAME_FIELD = "username"
LOGIN_PASSWORD_FIELD = "password"
LOGIN_NEXT_FIELD = "next"

_LOGIN_ENDPOINT = "main.login_page"


def is_login_form_post() -> bool:
    """Indica se o request atual é o envio do formulário de login local.

    Exemplo:
        >>> # POST /login          -> True
        >>> # GET  /login          -> False
        >>> # POST /api/conta/senha -> False
    """
    return request.method == "POST" and request.endpoint == _LOGIN_ENDPOINT


def redirect_to_login_form(message: str, category: str) -> BaseResponse:
    """Registra o flash e devolve ``303`` para o formulário local de login.

    O ``next`` segue o mesmo critério de ``_login_redirect_target`` (form antes
    de query string) e só é repassado se apontar para o próprio host; um destino
    externo ou inválido é descartado sem aviso.

    Exemplo:
        >>> redirect_to_login_form("Credenciais inválidas. Tente novamente.", "danger")
        <Response 303: Location /login?local=1&next=%2Fprojetos%2F1>
    """
    flash(message, category)
    safe_next = safe_internal_path(
        request.form.get(LOGIN_NEXT_FIELD) or request.args.get(LOGIN_NEXT_FIELD),
        request.host,
    )
    # url_for omite o parâmetro None: sem next seguro a URL é só /login?local=1.
    return redirect(url_for(_LOGIN_ENDPOINT, local=1, next=safe_next), code=303)


def login_form_guard_response(message: str, category: str) -> BaseResponse:
    """Resposta do CSRF/429 no ``POST /login``: dashboard se já há sessão.

    Os handlers rodam antes de ``load_logged_in_user`` (``g.user`` ainda não
    existe), por isso a sessão é lida direto. Caso típico: duas abas no
    ``/login``; o usuário entra pela primeira e envia a segunda com o token
    antigo (``session.clear()`` do login o descartou). Sem este desvio ele, já
    logado, chegaria ao dashboard com o toast "A página de login expirou".
    Sessão vencida pelo teto é tratada pelo próprio ``/dashboard``.

    Exemplo:
        >>> login_form_guard_response(LOGIN_CSRF_EXPIRED_MESSAGE, "warning")
        <Response 302: Location /dashboard>          # com user_id na sessão
        <Response 303: Location /login?local=1>      # anônimo
    """
    if session.get("user_id"):
        return redirect(url_for("main.dashboard"))
    return redirect_to_login_form(message, category)
