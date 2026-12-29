"""Portão comum das escritas no conteúdo do projeto (observação e documentos)."""

from __future__ import annotations

from flask import Response

from models import Project
from services.authorization import PAPEL_EDITOR, require_project_rank

from .envelope import fail

SEM_PERMISSAO_DE_EDICAO = "Você não tem permissão para editar este projeto."
PROJETO_FINALIZADO = (
    'Projeto finalizado é somente leitura. Use "Reabrir Projeto" '
    "para voltar o status a Vigente e editar os campos."
)


def negar_edicao_do_projeto(project: Project | None) -> tuple[Response, int] | None:
    """``None`` libera a escrita; senão, a resposta de recusa pronta.

    404 para inexistente ou invisível, 403 para quem só lê e 422 para projeto
    Finalizado.

    Exemplo:
        >>> negado = negar_edicao_do_projeto(project)
        >>> if negado:
        ...     return negado
    """
    negado = require_project_rank(
        project, PAPEL_EDITOR, message=SEM_PERMISSAO_DE_EDICAO
    )
    if negado:
        return negado
    if project.status == "Finalizado":
        return fail(PROJETO_FINALIZADO, status=422, code="validation")
    return None
