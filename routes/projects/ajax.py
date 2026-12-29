"""Lógica pura de edição inline de projeto, compartilhada com a API da SPA.

As rotas Jinja AJAX (``get_project_edit_data``/``update_project_inline``) foram
cortadas na migração — restam ``ProjectInlineError``,
``apply_project_inline_changes`` (tudo ou nada, o computador) e
``apply_project_inline_partial`` (grava o que está certo, o "Editar projeto" do
celular), importados por ``routes/api/project_detail.py``
(``POST /api/projetos/<id>/inline``).
"""

from typing import TypedDict

from flask import g

from catalogs.abep import normalize_abep_indicator
from catalogs.inventario import sanitize_special_project_for_orgao
from models import IndicadorProjeto, OrgaoUnidade, Project, db
from catalogs.objectives import normalize_goal_selection

from services.authorization import (
    user_can_edit_project,
    user_can_reassign_project_to_orgao,
)
from services.link_validation import LinkValidationError, normalize_link_url
from services.project_custom_links import (
    parse_custom_links_payload,
    replace_project_custom_links,
)
from services.project_observacao import definir_observacao_texto
from services.sei_process import (
    SEI_MAX_PER_PROJECT,
    SeiProcessValidationError,
    replace_project_sei_numbers,
)


class ProjectInlineError(Exception):
    """Erro de validação na edição inline de um projeto.

    Carrega a ``message`` legível e o ``status`` HTTP que a rota deve devolver
    (400 para entrada inválida, 403 quando o usuário não alcança rank ``editor``
    no projeto ou no órgão alvo). Permite que ``apply_project_inline_changes``
    sinalize falhas de validação e permissão sem acoplar-se ao formato de
    resposta (nasceu para servir ao jsonify Jinja e ao envelope canônico da
    API SPA). ``indice`` é a posição do item recusado quando o campo é uma lista
    (links personalizados).
    """

    def __init__(
        self, message: str, status: int = 400, indice: int | None = None
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status = status
        self.indice = indice


class CampoRecusado(TypedDict):
    """Campo que ficou de fora de uma gravação parcial, e por quê."""

    campo: str
    mensagem: str
    indice: int | None


# Os campos na ordem em que ``_apply_inline_fields`` os aplica, cada um com as
# chaves do corpo que gravam juntas. Campo novo lá precisa entrar aqui: a
# gravação parcial só enxerga o que está nesta lista. A EEGD é uma unidade.
_CAMPOS_DA_GRAVACAO_PARCIAL: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("titulo", ("titulo",)),
    ("status", ("status",)),
    ("prioridade", ("prioridade",)),
    ("orgao", ("orgao",)),
    ("orgao_id", ("orgao_id",)),
    ("special_project", ("special_project",)),
    ("sei_processes", ("sei_processes", "sei_process")),
    ("short_description", ("short_description",)),
    ("delivery_type", ("delivery_type",)),
    ("abep_indicator", ("abep_indicator",)),
    ("github_link", ("github_link",)),
    ("documentation_link", ("documentation_link",)),
    ("product_link", ("product_link",)),
    ("custom_links", ("custom_links",)),
    ("observacao", ("observacao",)),
    ("eegd", ("objetivo_id", "resultado_esperado_id", "indicadores_ids")),
)


def _apply_sei_processes_change(
    project_to_edit, raw_value: object, changes: list[str]
) -> None:
    """Substitui a lista de processos SEI do projeto, validando o payload."""
    if not isinstance(raw_value, list) or any(
        not isinstance(item, str) for item in raw_value
    ):
        raise ProjectInlineError(
            "Processos SEI devem ser uma lista de textos; "
            f"recebido {type(raw_value).__name__}.",
            status=400,
        )
    if len(raw_value) > SEI_MAX_PER_PROJECT:
        raise ProjectInlineError(
            f"Máximo de {SEI_MAX_PER_PROJECT} processos SEI; "
            f"recebidos {len(raw_value)}.",
            status=400,
        )
    try:
        old_numbers, new_numbers = replace_project_sei_numbers(
            project_to_edit, raw_value
        )
    except SeiProcessValidationError as exc:
        raise ProjectInlineError(str(exc), status=400) from exc
    if old_numbers != new_numbers:
        changes.append(
            f'processos SEI de "{"; ".join(old_numbers) or "vazio"}" '
            f'para "{"; ".join(new_numbers) or "vazio"}"'
        )


def _links_summary(links: list[dict]) -> str:
    """Rótulos dos links personalizados para o histórico ("vazio" se lista vazia)."""
    return "; ".join(link["label"] for link in links) or "vazio"


def _apply_custom_links_change(
    project_to_edit, raw_value: object, changes: list[str]
) -> None:
    """Substitui a lista de links personalizados do projeto, validando o payload."""
    try:
        items = parse_custom_links_payload(raw_value)
        old_links, new_links = replace_project_custom_links(project_to_edit, items)
    except LinkValidationError as exc:
        raise ProjectInlineError(str(exc), status=400, indice=exc.indice) from exc
    if old_links != new_links:
        changes.append(
            f'links personalizados de "{_links_summary(old_links)}" '
            f'para "{_links_summary(new_links)}"'
        )


def _require_editor_rank(project_to_edit) -> None:
    """Gate de escrita da edição inline: rank >= editor no projeto (§5.4, F2-3).

    Levanta ``ProjectInlineError`` (403) em vez do envelope canônico porque a
    função é compartilhada por chamadores com formatos de resposta distintos.
    """
    if not user_can_edit_project(getattr(g, "user", None), project_to_edit):
        raise ProjectInlineError(
            "Você não tem permissão para editar este projeto.", status=403
        )


def _require_orgao_reassign_rank(project_to_edit, new_orgao_id: int) -> None:
    """Regra dupla da §5.4: rank >= editor no órgão DESTINO e no próprio projeto."""
    if not user_can_reassign_project_to_orgao(
        getattr(g, "user", None), project_to_edit, new_orgao_id
    ):
        raise ProjectInlineError(
            "Você não tem permissão para mover o projeto para este órgão.",
            status=403,
        )


def _normalize_inline_link(raw_value: object) -> str | None:
    """Normaliza/valida um link fixo; scheme inválido vira ProjectInlineError 400."""
    value = raw_value if isinstance(raw_value, str) else None
    try:
        return normalize_link_url(value)
    except LinkValidationError as exc:
        raise ProjectInlineError(str(exc), status=400) from exc


def _normalize_inline_abep(raw_value: object) -> str | None:
    """Valida o indicador ABEP; valor fora do catálogo vira ProjectInlineError 400."""
    try:
        return normalize_abep_indicator(raw_value)
    except ValueError as exc:
        raise ProjectInlineError(str(exc), status=400) from exc


def _normalize_inline_goals(
    objetivo_raw: object, resultado_raw: object, indicadores_raw: object
) -> tuple[int | None, int | None, list[int]]:
    """Valida objetivo/resultado/indicadores; combinação inválida vira ProjectInlineError 400."""
    try:
        return normalize_goal_selection(objetivo_raw, resultado_raw, indicadores_raw)
    except ValueError as exc:
        raise ProjectInlineError(str(exc), status=400) from exc


def apply_project_inline_changes(project_to_edit, data):
    """Aplica os campos editáveis inline a um projeto (sem ``commit``).

    Fonte de verdade ÚNICA da edição inline: validações, normalização (ABEP,
    objetivos/indicadores) e a montagem da descrição legível das mudanças. NÃO
    faz ``commit`` nem registra histórico — isso fica a cargo do chamador (hoje,
    o endpoint JSON da SPA ``/api/projetos/<id>/inline``; a rota Jinja
    ``update_project_inline``, que dividia a lógica, foi cortada).

    Args:
        project_to_edit: Instância de ``Project`` a ser mutada.
        data: ``dict`` com os campos a atualizar (subconjunto dos campos do
            formulário inline).

    Returns:
        Lista de strings descrevendo cada mudança aplicada (para o histórico).

    Raises:
        ProjectInlineError: Quando o usuário não alcança rank ``editor`` no
            projeto (403), quando um campo é inválido (órgão inexistente/inativo,
            400) ou quando não pode mover o projeto para o órgão alvo (403).
    """
    _require_inline_editable(project_to_edit, data)
    return _apply_inline_fields(project_to_edit, data)


def apply_project_inline_partial(
    project_to_edit: Project, data: dict[str, object]
) -> tuple[list[str], list[CampoRecusado]]:
    """Aplica os campos válidos e devolve os recusados (sem ``commit``).

    Mesmas validações de ``apply_project_inline_changes``, campo a campo: o
    recusado fica como estava e não entra no histórico. Quem não pode editar o
    projeto, ou edita um Finalizado, continua recusado por inteiro
    (``ProjectInlineError``).

    Exemplo:
        >>> apply_project_inline_partial(
        ...     projeto, {"titulo": "Novo", "github_link": "ftp://x"}
        ... )
        (['título de "Antigo" para "Novo"'],
         [{'campo': 'github_link', 'mensagem': "URL inválida 'ftp://x': ...", 'indice': None}])
    """
    _require_inline_editable(project_to_edit, data)
    changes: list[str] = []
    recusados: list[CampoRecusado] = []
    for campo, chaves in _CAMPOS_DA_GRAVACAO_PARCIAL:
        enviado = {chave: data[chave] for chave in chaves if chave in data}
        if not enviado:
            continue
        try:
            changes += _apply_inline_fields(project_to_edit, enviado)
        except ProjectInlineError as exc:
            recusados.append(
                {"campo": campo, "mensagem": exc.message, "indice": exc.indice}
            )
    return changes, recusados


def _require_inline_editable(project_to_edit: Project, data: dict[str, object]) -> None:
    """Regras que valem para o pedido inteiro: rank de edição e status Finalizado."""
    _require_editor_rank(project_to_edit)

    # Regra 1: finalizar NUNCA passa pelo inline — só pelo botão Concluir
    # (POST /api/projetos/<id>/concluir, services/project_completion.py).
    if data.get("status") == "Finalizado":
        raise ProjectInlineError(
            "Não é possível finalizar o projeto pela edição de status. "
            'Use o botão "Concluir Projeto".',
            status=400,
        )
    # Regra 2: projeto Finalizado é somente leitura; a ÚNICA edição aceita é a
    # reabertura ({"status": "Vigente"} sozinho, enviada pelo botão Reabrir).
    if project_to_edit.status == "Finalizado":
        is_reopen = set(data) == {"status"} and data["status"] == "Vigente"
        if not is_reopen:
            raise ProjectInlineError(
                'Projeto finalizado é somente leitura. Use "Reabrir Projeto" '
                "para voltar o status a Vigente e editar os campos.",
                status=400,
            )


def _apply_inline_fields(project_to_edit: Project, data: dict) -> list[str]:
    """Aplica os campos de ``data``, sem as regras do pedido inteiro.

    Cada campo valida antes de mudar o projeto: a gravação parcial depende disso
    para que um campo recusado não deixe nada para trás.
    """
    project_id = project_to_edit.id
    changes = []

    if "titulo" in data and data["titulo"] != project_to_edit.titulo:
        changes.append(f'título de "{project_to_edit.titulo}" para "{data["titulo"]}"')
        project_to_edit.titulo = data["titulo"]

    if "status" in data and data["status"] != project_to_edit.status:
        changes.append(f'status de "{project_to_edit.status}" para "{data["status"]}"')
        project_to_edit.status = data["status"]

    if "prioridade" in data and data["prioridade"] != project_to_edit.prioridade:
        changes.append(
            f'prioridade de "{project_to_edit.prioridade}" para "{data["prioridade"]}"'
        )
        project_to_edit.prioridade = data["prioridade"]

    if "orgao" in data:
        old_orgao = project_to_edit.orgao or ""
        new_orgao = data["orgao"] or ""
        if old_orgao != new_orgao:
            changes.append(
                f'órgão de "{old_orgao or "vazio"}" para "{new_orgao or "vazio"}"'
            )
        project_to_edit.orgao = data["orgao"] or None

    if "orgao_id" in data and data["orgao_id"] not in (None, "", "None"):
        try:
            new_orgao_id = int(data["orgao_id"])
        except (TypeError, ValueError):
            raise ProjectInlineError("Órgão inválido.", status=400)
        new_orgao_obj = db.session.get(OrgaoUnidade, new_orgao_id)
        if new_orgao_obj is None:
            raise ProjectInlineError("Órgão não encontrado.", status=400)
        if not new_orgao_obj.ativo and new_orgao_id != project_to_edit.orgao_id:
            raise ProjectInlineError(
                "Este órgão está inativo e não pode receber novos projetos.",
                status=400,
            )
        _require_orgao_reassign_rank(project_to_edit, new_orgao_id)
        if project_to_edit.orgao_id != new_orgao_id:
            old_sigla = (
                project_to_edit.orgao_ref.sigla
                if project_to_edit.orgao_ref
                else "vazio"
            )
            changes.append(
                f'órgão responsável de "{old_sigla}" para "{new_orgao_obj.sigla}"'
            )
            project_to_edit.orgao_id = new_orgao_id
            project_to_edit.special_project = sanitize_special_project_for_orgao(
                project_to_edit.special_project, new_orgao_obj.sigla
            )

    if "special_project" in data:
        current_orgao = db.session.get(OrgaoUnidade, project_to_edit.orgao_id)
        project_to_edit.special_project = sanitize_special_project_for_orgao(
            data["special_project"] or None,
            current_orgao.sigla if current_orgao else None,
        )

    if "sei_processes" in data:
        _apply_sei_processes_change(project_to_edit, data["sei_processes"], changes)
    elif "sei_process" in data:
        # Compat 1 release: bundle SPA cacheado pré-deploy ainda envia o escalar.
        # O cliente antigo só enxerga o primeiro número (serializer compat), então
        # o escalar edita apenas a posição 0 — preserva os números 2..N.
        scalar = data["sei_process"]
        tail = [item.numero for item in project_to_edit.sei_processes][1:]
        _apply_sei_processes_change(
            project_to_edit, ([scalar] if scalar else []) + tail, changes
        )

    if "short_description" in data:
        project_to_edit.short_description = data["short_description"] or None

    if "delivery_type" in data:
        project_to_edit.delivery_type = data["delivery_type"] or None

    if "abep_indicator" in data:
        old_abep = project_to_edit.abep_indicator
        new_abep = _normalize_inline_abep(data["abep_indicator"])
        if old_abep != new_abep:
            changes.append(
                f'indicador ABEP de "{old_abep or "vazio"}" para "{new_abep or "vazio"}"'
            )
        project_to_edit.abep_indicator = new_abep

    if "github_link" in data:
        project_to_edit.github_link = _normalize_inline_link(data["github_link"])

    if "documentation_link" in data:
        project_to_edit.documentation_link = _normalize_inline_link(
            data["documentation_link"]
        )

    if "product_link" in data:
        project_to_edit.product_link = _normalize_inline_link(data["product_link"])

    if "custom_links" in data:
        _apply_custom_links_change(project_to_edit, data["custom_links"], changes)

    if "observacao" in data:
        definir_observacao_texto(project_to_edit, data["observacao"])

    goal_fields_present = any(
        field in data
        for field in ("objetivo_id", "resultado_esperado_id", "indicadores_ids")
    )
    if goal_fields_present:
        objetivo_raw = data.get("objetivo_id", project_to_edit.objetivo_id)
        resultado_raw = data.get(
            "resultado_esperado_id", project_to_edit.resultado_esperado_id
        )
        indicadores_raw = data.get(
            "indicadores_ids",
            [ip.indicador_id for ip in project_to_edit.indicadores],
        )

        objetivo_norm, resultado_norm, indicadores_norm = _normalize_inline_goals(
            objetivo_raw, resultado_raw, indicadores_raw
        )

        project_to_edit.objetivo_id = objetivo_norm
        project_to_edit.resultado_esperado_id = resultado_norm

        IndicadorProjeto.query.filter_by(project_id=project_id).delete()
        for indicador_id in indicadores_norm:
            indicador_projeto_novo = IndicadorProjeto(
                project_id=project_id,
                indicador_id=indicador_id,
            )
            db.session.add(indicador_projeto_novo)

    return changes
