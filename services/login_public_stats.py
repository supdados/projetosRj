"""Estatísticas públicas da tela de login (contagens agregadas, sem dado pessoal).

A tela de login é anônima e sempre exibiu quatro números do sistema (áreas
ativas, projetos vigentes, projetos concluídos e tarefas). Elas saíram de
``routes/auth.py`` quando o ``/login`` passou a ser servido pela SPA: agora são
entregues por ``GET /api/login/contexto`` (``routes/api/login_context.py``).

Por que cache: a rota é pública e sem login, então qualquer visitante (ou robô)
dispararia 4 ``COUNT`` por acesso. O resultado fica em
``current_app.extensions[LOGIN_STATS_CACHE_KEY]`` pelo TTL de
``LOGIN_PUBLIC_STATS_CACHE_SECONDS`` (padrão 300 s; ``<= 0`` desliga o cache).
"""

from __future__ import annotations

import time
from typing import TypedDict

from flask import current_app

from models import OrgaoUnidade, Project, Task

LOGIN_STATS_CACHE_KEY = "login_public_stats"
_DEFAULT_CACHE_SECONDS = 300


class LoginPublicStats(TypedDict):
    """Contagens exibidas na tela de login (mesmos rótulos da tela antiga)."""

    areas: int
    projetos_vigentes: int
    projetos_finalizados: int
    tarefas: int


def query_login_public_stats() -> LoginPublicStats:
    """Consulta direto no banco as quatro contagens da tela de login.

    Exemplo:
        >>> query_login_public_stats()
        {'areas': 42, 'projetos_vigentes': 118, 'projetos_finalizados': 35, 'tarefas': 987}
    """
    return LoginPublicStats(
        areas=OrgaoUnidade.query.filter_by(ativo=True).count(),
        projetos_vigentes=Project.query.filter_by(status="Vigente").count(),
        projetos_finalizados=Project.query.filter_by(status="Finalizado").count(),
        tarefas=Task.query.count(),
    )


def _cache_ttl_seconds() -> int:
    """TTL configurado do cache; a config pode chegar como string do ``.env``."""
    return int(
        current_app.config.get(
            "LOGIN_PUBLIC_STATS_CACHE_SECONDS", _DEFAULT_CACHE_SECONDS
        )
    )


def cached_login_public_stats() -> LoginPublicStats:
    """Devolve as contagens da tela de login, reaproveitando o cache por TTL.

    O relógio é ``time.monotonic`` para que um ajuste do relógio do sistema
    não congele nem antecipe a expiração.

    Exemplo:
        >>> stats = cached_login_public_stats()  # 1ª chamada consulta o banco
        >>> stats is cached_login_public_stats()  # dentro do TTL, mesmo objeto
        True
    """
    ttl_seconds = _cache_ttl_seconds()
    if ttl_seconds <= 0:
        return query_login_public_stats()

    cache = current_app.extensions.setdefault(LOGIN_STATS_CACHE_KEY, {})
    now = time.monotonic()
    cached_stats = cache.get("stats")
    if cached_stats is not None and cache.get("expires_at", 0) > now:
        return cached_stats

    stats = query_login_public_stats()
    cache["stats"] = stats
    cache["expires_at"] = now + ttl_seconds
    return stats
