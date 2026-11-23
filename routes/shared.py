from zoneinfo import ZoneInfo

from flask import abort, current_app, g
from sqlalchemy import ColumnElement, and_, or_

from catalogs.abep import normalize_abep_indicator
from models import OrgaoUnidade, Project, ProjectHistory, db
from catalogs.objectives import (
    OBJETIVO_IDS,
    get_indicadores_por_resultado,
    get_objetivos_choices,
    get_resultados_por_objetivo,
)
from services.notifications import notify_project_history_action

TIMEZONE_BR = ZoneInfo("America/Sao_Paulo")
DB_INTEGER_MIN = -(2**63)
DB_INTEGER_MAX = 2**63 - 1


def format_local_time(dt, fmt="%d/%m %H:%M"):
    """Converte datetime UTC (naive) para horário do Brasil e retorna string."""
    if dt is None:
        return None
    utc = dt.replace(tzinfo=ZoneInfo("UTC")) if dt.tzinfo is None else dt
    return utc.astimezone(TIMEZONE_BR).strftime(fmt)


def log_project_action(
    project_id,
    action_type,
    description,
    old_value=None,
    new_value=None,
    actor_user_id=None,
):
    """
    Registra uma ação no histórico do projeto.

    `actor_user_id` permite registrar ações fora de request autenticada
    (ex.: webhook do Google Calendar), onde `g.user` não existe.
    """
    try:
        if actor_user_id is None:
            actor_user_id = getattr(getattr(g, "user", None), "id", None)
        if actor_user_id is None:
            return

        history_entry = ProjectHistory(
            project_id=project_id,
            user_id=actor_user_id,
            action_type=action_type,
            action_description=description,
            old_value=old_value,
            new_value=new_value,
        )
        db.session.add(history_entry)

        try:
            notify_project_history_action(
                project_id=project_id,
                actor_user_id=actor_user_id,
                action_type=action_type,
                action_description=description,
                old_value=old_value,
                new_value=new_value,
            )
        except Exception as notification_error:
            current_app.logger.warning(
                "Falha ao notificar histórico de projeto: %s", notification_error
            )
    except Exception as e:
        current_app.logger.error("Falha ao registrar histórico de projeto: %s", e)


def get_goal_catalog_context():
    """Retorna estruturas de objetivo/resultado/indicador vindas do catalogo canonico."""
    return (
        get_objetivos_choices(),
        get_resultados_por_objetivo(),
        get_indicadores_por_resultado(),
    )


def parse_objetivo_filter(raw_value):
    if not raw_value:
        return None
    try:
        objetivo_id = int(raw_value)
    except (TypeError, ValueError):
        return None
    if objetivo_id not in OBJETIVO_IDS:
        return None
    return objetivo_id


def parse_db_integer_id(raw_value):
    if raw_value is None:
        return None
    try:
        parsed_id = int(str(raw_value).strip())
    except (TypeError, ValueError):
        return None
    if parsed_id < DB_INTEGER_MIN or parsed_id > DB_INTEGER_MAX:
        return None
    return parsed_id


def project_orgao_search_filter(pattern: str) -> ColumnElement[bool]:
    """Casa o órgão de um projeto contra ``pattern`` (ilike), preferindo o atual.

    Bug 2.8: ``Project.orgao`` (texto legado) dessincroniza de ``Project.orgao_id``
    — a SPA ao trocar Área Responsável grava só ``orgao_id``, deixando o texto
    stale/None. Casamos o órgão ATUAL via relacionamento (sigla/nome) com
    ``.has()`` (EXISTS, sem join que duplique linhas) e usamos o texto legado
    APENAS como fallback para projetos SEM ``orgao_id``.

    Exemplo de uso:
        >>> query.filter(project_orgao_search_filter(f"%{term}%"))
    """
    return or_(
        Project.orgao_ref.has(
            or_(
                OrgaoUnidade.sigla.ilike(pattern),
                OrgaoUnidade.nome.ilike(pattern),
            )
        ),
        and_(Project.orgao_id.is_(None), Project.orgao.ilike(pattern)),
    )


def parse_abep_indicator_filter(raw_value):
    if not raw_value:
        return None
    try:
        normalized = normalize_abep_indicator(raw_value)
    except ValueError:
        return None
    return normalized


def get_or_404(model, object_id):
    instance = db.session.get(model, object_id)
    if instance is None:
        abort(404)
    return instance
