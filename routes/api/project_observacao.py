"""Gravação da Observação formatada do projeto.

``PUT /api/projetos/<id>/observacao`` recebe o documento do editor e a versão que a
pessoa tinha aberta. Versão velha => 409 ``conflito`` sem gravar nada: a tela relê o
detalhe e preserva o que foi escrito. A leitura vem no próprio
``GET /api/projetos/<id>/detalhe``. Regras em ``services/project_observacao.py``.
"""

from __future__ import annotations

from flask import Response, g, request

from models import Project, db
from services.observacao_documento import DocumentoInvalido
from services.project_observacao import (
    ConflitoDeObservacao,
    documento_para_leitura,
    salvar_observacao,
)

from ..blueprint import main_bp
from .envelope import fail, fail_internal, ok
from .negotiation import api_login_required
from .project_edit_gate import negar_edicao_do_projeto

_CONFLITO = "Outra pessoa alterou esta observação enquanto você escrevia."


def _ler_corpo() -> tuple[object, int] | None:
    """``(doc, versao)`` do corpo, ou ``None`` se ele não tem a forma esperada."""
    try:
        corpo = request.get_json(silent=True)
    except RecursionError:
        # JSON fundo demais estoura no próprio parser, antes da nossa conferência.
        return None
    if not isinstance(corpo, dict) or "doc" not in corpo:
        return None
    versao = corpo.get("versao")
    # `type` e não `isinstance`: booleano também é int em Python.
    if type(versao) is not int:
        return None
    return corpo["doc"], versao


@main_bp.route("/api/projetos/<int:project_id>/observacao", methods=["PUT"])
@api_login_required
def api_projeto_observacao_salvar(project_id: int) -> Response | tuple[Response, int]:
    """Grava a observação do projeto.

    Body: ``{"doc": <documento> | null, "versao": <int>}``.

    Returns:
        ``ok({observacao, observacao_doc, observacao_versao})`` (200); 409 versão
        velha; 422 corpo ou documento inválido e projeto Finalizado; 403 leitor;
        404 inexistente ou invisível; 401 sem sessão.
    """
    project = db.session.get(Project, project_id)
    negado = negar_edicao_do_projeto(project)
    if negado:
        return negado
    corpo = _ler_corpo()
    if corpo is None:
        return fail("Corpo JSON inválido.", status=422, code="validation")

    doc, versao = corpo
    try:
        salvar_observacao(project, doc, versao, user_id=g.user.id)
        db.session.commit()
    except DocumentoInvalido as exc:
        db.session.rollback()
        return fail(str(exc), status=422, code="validation")
    except ConflitoDeObservacao:
        db.session.rollback()
        return fail(_CONFLITO, status=409, code="conflito")
    except Exception as exc:
        db.session.rollback()
        return fail_internal(
            exc,
            "api_projeto_observacao_salvar",
            public_message="Erro ao salvar a observação.",
        )
    return ok(
        {
            "observacao": project.observacao,
            "observacao_doc": documento_para_leitura(project),
            "observacao_versao": project.observacao_versao,
        }
    )
