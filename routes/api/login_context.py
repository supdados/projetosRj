"""GET /api/login/contexto — dados públicos da tela de login da SPA.

A página ``/login`` (``frontend/src/routes/(public)/login``) é anônima e precisa
saber, antes de qualquer login, se o botão Gov.br aparece e quais números mostrar
no painel. Os dois já eram exibidos sem login pela tela antiga, por isso a rota
é PÚBLICA de propósito: sem ``api_login_required`` e sem nenhum dado de usuário
(logado ou anônimo recebem exatamente a mesma resposta).

Exceção conhecida: com o cookie de sessão além do teto absoluto,
``load_logged_in_user`` (``app.py``) responde ``401 unauthenticated`` e limpa a
sessão nessa mesma resposta; o cliente repete a chamada uma vez.
"""

from __future__ import annotations

from flask import Response, current_app

from services.govbr_oidc import is_govbr_oidc_enabled
from services.login_public_stats import cached_login_public_stats

from ..blueprint import main_bp
from .envelope import ok


@main_bp.route("/api/login/contexto", methods=["GET"])
def api_login_contexto() -> Response:
    """Devolve o flag do Gov.br e as estatísticas públicas (cache por TTL).

    Exemplo:
        >>> # GET /api/login/contexto
        >>> # {"ok": true, "data": {"govbr_habilitado": true, "estatisticas":
        >>> #   {"areas": 42, "projetos_vigentes": 118,
        >>> #    "projetos_finalizados": 35, "tarefas": 987}}}
    """
    return ok(
        {
            "govbr_habilitado": is_govbr_oidc_enabled(current_app.config),
            "estatisticas": cached_login_public_stats(),
        }
    )
