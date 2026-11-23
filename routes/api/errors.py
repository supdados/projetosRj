"""Errorhandlers que garantem JSON no envelope canônico para as rotas ``/api/*``.

PROBLEMA (B1): uma exceção não tratada sob ``/api`` virava uma página HTML de
erro 500 do Flask; o cliente SPA (``client.ts``), que sempre faz ``response.json()``,
quebrava com ``Unrecognized token '<'`` ao tentar desempacotar HTML como JSON.

SOLUÇÃO: handlers globais (``@main_bp.app_errorhandler``) para ``Exception`` (500),
``NotFound`` (404), ``MethodNotAllowed`` (405), ``CSRFError`` (400) e
``TooManyRequests`` (429) que respondem o envelope ``fail(...)`` SOMENTE quando
``request.path`` começa com ``"/api/"``. Para os demais paths (shell da SPA,
redirects KEEP-ENDPOINT), o handler re-ergue/retorna o erro original para que o
Flask renderize a página de erro HTML padrão.

EXCEÇÃO DO LOGIN: o formulário nativo de ``POST /login`` (e os 429 das rotas
Gov.br) não vê HTML cru do Werkzeug — CSRF expirado e rate limit voltam à tela
de login com flash (PRG, ver ``routes/login_form_feedback.py``).

CUIDADOS:
    - NÃO engole os ``fail(...)`` já estruturados: ``fail`` retorna uma tupla
      ``(Response, status)`` (não levanta exceção), então os 4xx canônicos das
      views nunca passam por estes handlers.
    - NÃO conflita com o ``RequestEntityTooLarge`` (413) já tratado em
      ``routes/api/task_attachments.py``: aquele é um handler específico e tem
      precedência sobre o handler genérico de ``Exception`` registrado aqui.
    - ``HTTPException`` levantadas explicitamente nas views ``/api/*`` (ex.:
      ``abort(404)``) caem nos handlers de status apropriados.

Registrado via ``from . import errors`` em ``routes/api/__init__.py``.
"""

from __future__ import annotations

from flask import Response, flash, redirect, request, url_for
from flask_wtf.csrf import CSRFError
from werkzeug.exceptions import (
    HTTPException,
    MethodNotAllowed,
    NotFound,
    TooManyRequests,
)
from werkzeug.wrappers import Response as BaseResponse
from models import db

from ..blueprint import main_bp
from ..login_form_feedback import (
    LOGIN_CSRF_EXPIRED_MESSAGE,
    LOGIN_RATE_LIMIT_MESSAGE,
    is_login_form_post,
    login_form_guard_response,
)
from .envelope import fail, fail_internal, fail_not_found

# Rotas Gov.br com rate limit próprio: o 429 delas volta ao /login limpo (sem
# query), como todo erro do fluxo Gov.br.
_GOVBR_LOGIN_ENDPOINTS = frozenset({"main.login_govbr", "main.login_govbr_callback"})
_API_RATE_LIMIT_MESSAGE = "Muitas requisições. Aguarde um instante e tente novamente."


def _is_api_request() -> bool:
    """Indica se a requisição atual mira o namespace JSON da SPA (``/api/``).

    Returns:
        ``True`` quando ``request.path`` começa com ``"/api/"`` — único caso em
        que devemos responder no envelope canônico em vez de HTML.

    Exemplo:
        >>> # dentro de um request a "/api/projetos": _is_api_request() -> True
        >>> # dentro de um request a "/dashboard":    _is_api_request() -> False
    """
    return request.path.startswith("/api/")


@main_bp.app_errorhandler(NotFound)
def api_not_found(error: NotFound) -> Response | tuple[Response, int] | NotFound:
    """Converte 404 sob ``/api/*`` no envelope ``fail`` (``not_found``).

    Fora de ``/api/*`` re-ergue o ``NotFound`` original para que o Flask renderize
    a página 404 HTML padrão.

    Args:
        error: O ``NotFound`` (404) levantado pelo Werkzeug/roteador.

    Returns:
        ``fail(..., 404, "not_found")`` para paths ``/api/*``; senão o ``error``
        original (HTML padrão do Flask).
    """
    if not _is_api_request():
        return error
    # fail_not_found: o 404 do roteador e o 404 de autorização (S5) devem ser
    # byte a byte idênticos — anti-enumeração.
    return fail_not_found()


@main_bp.app_errorhandler(MethodNotAllowed)
def api_method_not_allowed(
    error: MethodNotAllowed,
) -> Response | tuple[Response, int] | MethodNotAllowed:
    """Converte 405 sob ``/api/*`` no envelope ``fail`` (``validation``).

    O método HTTP não é aceito pela rota; para a SPA isso é um erro de uso do
    cliente (``validation``). Fora de ``/api/*`` re-ergue o erro original (HTML).

    Args:
        error: O ``MethodNotAllowed`` (405) levantado pelo Werkzeug/roteador.

    Returns:
        ``fail(..., 405, "validation")`` para paths ``/api/*``; senão o ``error``
        original (HTML padrão do Flask).
    """
    if not _is_api_request():
        return error
    return fail(
        "Método não permitido para este recurso.", status=405, code="validation"
    )


@main_bp.app_errorhandler(CSRFError)
def api_csrf_error(
    error: CSRFError,
) -> BaseResponse | tuple[Response, int] | CSRFError:
    """Converte falha de CSRF sob ``/api/*`` no envelope ``fail`` (``code="csrf"``).

    O código dedicado permite ao ``client.ts`` distinguir CSRF expirado (re-busca
    o token e repete UMA vez) de erro de validação de domínio (``validation``,
    que não deve ser repetido — repetir queimava o rate limit em dobro).

    No ``POST /login`` (token vencido após 1 h com a tela aberta, ou ausente) o
    usuário volta ao formulário com aviso em vez do 400 HTML do Werkzeug. É um
    redirect e não a shell: o CSRF estoura antes de ``assign_csp_nonce``, então
    ``g.csp_nonce`` ainda não existe. Quem já tem sessão (token velho de outra
    aba) vai ao dashboard sem aviso. Nos demais paths devolve o erro original.

    Args:
        error: O ``CSRFError`` (400) levantado pelo Flask-WTF.

    Returns:
        ``303 → /login?local=1`` no formulário de login (``302 → /dashboard``
        se já logado); ``fail(..., 400, "csrf")`` para paths ``/api/*``; senão
        o ``error`` original.

    Exemplo:
        >>> # POST /login sem csrf_token -> 303 /login?local=1 + flash warning
    """
    if is_login_form_post():
        return login_form_guard_response(LOGIN_CSRF_EXPIRED_MESSAGE, "warning")
    if not _is_api_request():
        return error
    return fail("Token CSRF ausente ou expirado.", status=400, code="csrf")


@main_bp.app_errorhandler(TooManyRequests)
def rate_limit_exceeded(
    error: TooManyRequests,
) -> BaseResponse | tuple[Response, int] | TooManyRequests:
    """Traduz o 429 do Flask-Limiter (``RateLimitExceeded``) por superfície.

    Sem este handler o 429 saía como HTML do Werkzeug em inglês: o formulário de
    login perdia a tela e o ``client.ts`` quebrava ao fazer ``JSON.parse`` de
    HTML em ``/api/*``.

    Args:
        error: O ``TooManyRequests`` levantado pelo limiter.

    Returns:
        ``303 → /login?local=1`` no ``POST /login`` (``302 → /dashboard`` se já
        logado); flash + ``302 → /login`` nas rotas Gov.br; ``fail(..., 429,
        "rate_limited")`` em ``/api/*``; senão o ``error`` original.

    Exemplo:
        >>> # 6ª tentativa em 1 min na mesma conta -> 303 /login?local=1 + flash
    """
    if is_login_form_post():
        return login_form_guard_response(LOGIN_RATE_LIMIT_MESSAGE, "warning")
    if request.endpoint in _GOVBR_LOGIN_ENDPOINTS:
        flash(LOGIN_RATE_LIMIT_MESSAGE, "warning")
        return redirect(url_for("main.login_page"))
    if _is_api_request():
        return fail(_API_RATE_LIMIT_MESSAGE, status=429, code="rate_limited")
    return error


@main_bp.app_errorhandler(Exception)
def api_internal_error(
    error: Exception,
) -> Response | tuple[Response, int] | Exception:
    """Converte exceções NÃO TRATADAS sob ``/api/*`` no envelope ``fail`` (500).

    Este é o handler genérico de fallback: qualquer exceção que escape de uma view
    ``/api/*`` (e que não seja ``RequestEntityTooLarge``/``NotFound``/
    ``MethodNotAllowed``, tratadas por handlers específicos com precedência) vira um
    500 JSON estruturado em vez do HTML 500 que quebrava o cliente (B1).

    Fora de ``/api/*`` re-ergue a exceção original para preservar o comportamento
    padrão do Flask (página 500 HTML / propagação em ``TESTING``/debug).

    Args:
        error: A exceção não tratada que escapou da view.

    Returns:
        ``fail(..., 500, "server")`` para paths ``/api/*``; senão re-ergue ``error``.

    Raises:
        Exception: re-ergue a exceção original para paths fora de ``/api/*``.
    """
    # HTTPExceptions têm status/semântica próprios (ex.: CSRFError 400, abort(403))
    # e tratamento padrão do Flask — NÃO devem virar 500 aqui (isso já quebrou o
    # CSRF 400 fora de /api). Deixa o Flask renderizar a resposta normal.
    if isinstance(error, HTTPException):
        return error
    if not _is_api_request():
        raise error
    db.session.rollback()
    return fail_internal(
        error, "processar requisição", public_message="Erro interno do servidor."
    )
