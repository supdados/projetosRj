"""Unitários de ``services/etapa_positions.py``.

Fixam a paridade da numeração com a tela de Detalhe: posição 1-based na lista
COMPLETA do projeto, ordenada por ``ordem`` (nulos como 0, desempate por id),
independente do subconjunto exibido em Pendentes, na busca ou no Hub de Tarefas.
"""

from __future__ import annotations

from dataclasses import dataclass

from models import Etapa, Project, db
from services import etapa_positions
from services.etapa_positions import (
    build_etapa_position_map,
    etapa_position_sort_key,
    etapa_positions_from_rows,
)


@dataclass(frozen=True)
class LinhaDeEtapaFalsa:
    """Linha ``(id, project_id, ordem)`` como a consulta de etapas devolve."""

    id: int
    project_id: int
    ordem: int | None


class ConsultaDeEtapasFalsa:
    """Substitui ``_etapa_rows_for_projects``: anota cada lote e filtra as linhas."""

    def __init__(self, linhas: list[LinhaDeEtapaFalsa]) -> None:
        self.linhas = linhas
        self.lotes: list[list[int]] = []

    def __call__(self, project_ids: list[int]) -> list[LinhaDeEtapaFalsa]:
        self.lotes.append(list(project_ids))
        return [linha for linha in self.linhas if linha.project_id in project_ids]


def test_sort_key_treats_null_ordem_as_zero_then_id():
    assert etapa_position_sort_key(LinhaDeEtapaFalsa(8, 1, None)) == (0, 8)
    assert etapa_position_sort_key(LinhaDeEtapaFalsa(3, 1, 5)) == (5, 3)


def test_pure_positions_count_every_stage_per_project():
    linhas = [
        LinhaDeEtapaFalsa(id=9, project_id=1, ordem=2),
        LinhaDeEtapaFalsa(id=4, project_id=1, ordem=0),
        LinhaDeEtapaFalsa(id=7, project_id=1, ordem=1),
        LinhaDeEtapaFalsa(id=50, project_id=2, ordem=None),
        LinhaDeEtapaFalsa(id=51, project_id=2, ordem=1),
    ]

    assert etapa_positions_from_rows(linhas) == {4: 1, 7: 2, 9: 3, 50: 1, 51: 2}


def test_pure_positions_tie_on_ordem_breaks_by_id():
    linhas = [LinhaDeEtapaFalsa(12, 1, 3), LinhaDeEtapaFalsa(11, 1, 3)]

    assert etapa_positions_from_rows(linhas) == {11: 1, 12: 2}


def test_pure_positions_empty_rows_return_empty_map():
    assert etapa_positions_from_rows([]) == {}


def test_build_map_runs_one_query_per_batch_of_projects(monkeypatch):
    consulta = ConsultaDeEtapasFalsa(
        [
            LinhaDeEtapaFalsa(10, 1, 0),
            LinhaDeEtapaFalsa(20, 2, 0),
            LinhaDeEtapaFalsa(21, 2, 1),
            LinhaDeEtapaFalsa(30, 3, 0),
        ]
    )
    monkeypatch.setattr(etapa_positions, "_PROJETOS_POR_CONSULTA", 2)
    monkeypatch.setattr(etapa_positions, "_etapa_rows_for_projects", consulta)

    positions = build_etapa_position_map([3, 1, 2, 1])

    assert consulta.lotes == [[1, 2], [3]]
    assert positions == {10: 1, 20: 1, 21: 2, 30: 1}


def test_build_map_without_projects_skips_the_query(monkeypatch):
    consulta = ConsultaDeEtapasFalsa([])
    monkeypatch.setattr(etapa_positions, "_etapa_rows_for_projects", consulta)

    assert build_etapa_position_map(set()) == {}
    assert consulta.lotes == []


def _create_project_with_stages(titulo: str, ordens: list[int]) -> Project:
    project = Project(titulo=titulo, status="Vigente")
    db.session.add(project)
    db.session.flush()
    for ordem in ordens:
        db.session.add(
            Etapa(descricao=f"Etapa ordem {ordem}", project_id=project.id, ordem=ordem)
        )
    db.session.commit()
    return project


def test_positions_follow_ordem_not_id(app, seed_data):
    with app.app_context():
        project = _create_project_with_stages("Posicoes", [30, 10, 20])
        etapas_por_ordem = {e.ordem: e.id for e in project.etapas}

        positions = build_etapa_position_map([project.id])

        assert positions[etapas_por_ordem[10]] == 1
        assert positions[etapas_por_ordem[20]] == 2
        assert positions[etapas_por_ordem[30]] == 3


def test_positions_cover_multiple_projects_in_one_call(app, seed_data):
    with app.app_context():
        project_a = _create_project_with_stages("Posicoes A", [1, 2])
        project_b = _create_project_with_stages("Posicoes B", [1])

        positions = build_etapa_position_map([project_a.id, project_b.id])

        assert sorted(positions[e.id] for e in project_a.etapas) == [1, 2]
        assert [positions[e.id] for e in project_b.etapas] == [1]


def test_positions_tie_on_ordem_breaks_by_id(app, seed_data):
    with app.app_context():
        project = _create_project_with_stages("Posicoes Empate", [7, 7])
        primeiro, segundo = sorted(project.etapas, key=lambda e: e.id)

        positions = build_etapa_position_map([project.id])

        assert positions[primeiro.id] == 1
        assert positions[segundo.id] == 2


def test_positions_empty_input_returns_empty_map(app):
    with app.app_context():
        assert build_etapa_position_map([]) == {}


def test_positions_count_google_meetings_like_the_detail_table(app, seed_data):
    """A reunião Google ocupa posição: o StageList do Detalhe também a numera."""
    with app.app_context():
        project = _create_project_with_stages("Posicoes Reuniao", [0, 2])
        reuniao = Etapa(
            descricao="Reunião de alinhamento",
            entry_type="google_meeting",
            project_id=project.id,
            ordem=1,
        )
        db.session.add(reuniao)
        db.session.commit()
        ultima = next(e for e in project.etapas if e.ordem == 2)

        positions = build_etapa_position_map([project.id])

        assert positions[reuniao.id] == 2
        assert positions[ultima.id] == 3
