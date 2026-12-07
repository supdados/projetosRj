"""Posição de exibição das etapas dentro do projeto ("<projeto>.<posição>").

A tela de Detalhe numera as etapas em ordem de render (1-based, lista completa
ordenada por ``ordem``) — ver ``StageList.displayNumber`` no frontend, que conta
TODAS as etapas do payload ``GET /api/projetos/<id>/detalhe`` (reuniões Google e
concluídas inclusive). Telas de listagem (Projetos Pendentes, busca, Hub de
Tarefas) recebem só um SUBCONJUNTO das etapas, então a posição precisa vir do
servidor para a numeração bater com a do Detalhe.
"""

from collections import defaultdict
from collections.abc import Iterable, Iterator
from typing import Protocol

from models import Etapa

#: Projetos por consulta. Fica abaixo do limite de 999 variáveis do SQLite
#: anterior à 3.32 (pode ser o das VMs): o Hub de Tarefas sem paginação
#: (``/api/tarefas?todas=1``, lista do celular) pede centenas de projetos de uma vez.
_PROJETOS_POR_CONSULTA = 500


class EtapaPositionRow(Protocol):
    """O mínimo de uma etapa para numerá-la: linha da consulta ou ``Etapa``."""

    @property
    def id(self) -> int: ...

    @property
    def project_id(self) -> int: ...

    @property
    def ordem(self) -> int | None: ...


def etapa_position_sort_key(etapa: EtapaPositionRow) -> tuple[int, int]:
    """Chave da ordem da tabela de etapas: ``ordem`` (nulo vale 0), depois ``id``.

    O desempate por ``id`` é o mesmo de ``_renumber_etapas_pinning_meetings`` e
    da cascata de datas — empate em ``ordem`` não pode ficar a cargo do banco.

    Exemplo: ``etapa_position_sort_key(Etapa(id=8, ordem=None))`` → ``(0, 8)``
    """
    return (etapa.ordem if etapa.ordem is not None else 0, etapa.id)


def etapa_positions_from_rows(rows: Iterable[EtapaPositionRow]) -> dict[int, int]:
    """Mapeia ``etapa.id`` -> posição 1-based dentro do próprio projeto (pura).

    Conta TODAS as linhas recebidas de cada projeto, na ordem de
    ``etapa_position_sort_key`` — a regra de ``StageList.displayNumber`` sobre o
    payload do Detalhe. Quem chama passa as etapas completas dos projetos.

    Exemplo:
        >>> etapa_positions_from_rows([Linha(9, 1, 2), Linha(4, 1, 0)])
        {4: 1, 9: 2}
    """
    ordenadas = sorted(
        rows, key=lambda row: (row.project_id, *etapa_position_sort_key(row))
    )
    contagem_por_projeto: dict[int, int] = defaultdict(int)
    positions: dict[int, int] = {}
    for row in ordenadas:
        contagem_por_projeto[row.project_id] += 1
        positions[row.id] = contagem_por_projeto[row.project_id]
    return positions


def _project_id_batches(project_ids: list[int]) -> Iterator[list[int]]:
    """Fatias de até ``_PROJETOS_POR_CONSULTA`` ids (um projeto nunca se divide)."""
    for inicio in range(0, len(project_ids), _PROJETOS_POR_CONSULTA):
        yield project_ids[inicio : inicio + _PROJETOS_POR_CONSULTA]


def _etapa_rows_for_projects(project_ids: list[int]) -> list[EtapaPositionRow]:
    """Todas as etapas (id, projeto, ordem) dos projetos pedidos, numa consulta."""
    return (
        Etapa.query.filter(Etapa.project_id.in_(project_ids))
        .with_entities(Etapa.id, Etapa.project_id, Etapa.ordem)
        .all()
    )


def build_etapa_position_map(project_ids: Iterable[int]) -> dict[int, int]:
    """Mapeia ``etapa.id`` -> posição 1-based na lista completa do projeto.

    Ordena como a tela de Detalhe (``etapa_position_sort_key``). Uma consulta
    por lote de ``_PROJETOS_POR_CONSULTA`` projetos — nunca uma por etapa ou
    por tarefa. Ids repetidos são ignorados.

    Exemplo:
        >>> build_etapa_position_map([294])
        {8101: 1, 8102: 2, 8103: 3}
    """
    unicos = sorted(set(project_ids))
    rows = [
        row
        for batch in _project_id_batches(unicos)
        for row in _etapa_rows_for_projects(batch)
    ]
    return etapa_positions_from_rows(rows)
