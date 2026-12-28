"""P2-18: preservar buckets/ordem/escopo sem carregar a carteira inteira."""

from datetime import date, timedelta

import pytest

from models import Etapa, EtapaResponsavel, Project, ProjectMember, Task, db
from tests.model_load_counter import ModelLoadCounter

TODAY = date(2026, 9, 28)


class PendingClock:
    def __call__(self) -> date:
        return TODAY


@pytest.fixture(autouse=True)
def fixed_pending_clock(monkeypatch) -> None:
    monkeypatch.setattr("routes.projects.views.hoje_utc", PendingClock())


def offset_day(days: int | None) -> date | None:
    return TODAY + timedelta(days=days) if days is not None else None


def add_pending_project(
    orgao_id: int,
    title: str,
    ends: list[int | None],
    responsible: str = "PERF",
    starts: list[int | None] | None = None,
) -> Project:
    """Etapas com fim em ``ends`` dias; início em ``starts`` (padrão: há 30 dias)."""
    project = Project(titulo=title, orgao_id=orgao_id, prioridade="alta")
    db.session.add(project)
    db.session.flush()
    starts = starts if starts is not None else [-30] * len(ends)
    for order, (start, end) in enumerate(zip(starts, ends, strict=True)):
        stage = Etapa(
            descricao=f"Etapa {order}",
            project_id=project.id,
            ordem=order,
            data_inicio=offset_day(start),
            data_fim=offset_day(end),
        )
        stage.responsaveis = [
            EtapaResponsavel(area_id=None, label=responsible, ordem=0)
        ]
        db.session.add(stage)
    db.session.flush()
    return project


@pytest.fixture
def pending_windows(app, seed_data) -> dict[str, int]:
    with app.app_context():
        # Faixas por etapa (início, fim): atrasada; andamento x2 (termina hoje /
        # começou hoje); começa em 7, 14, 21 e 22 dias; legada sem início que
        # termina em 5 dias (conta pelo fim); sem datas.
        alpha = add_pending_project(
            seed_data["auditoria_orgao_id"],
            "P2 Janela Alfa",
            ends=[-2, 0, 90, 90, 90, 90, 90, 5, None],
            starts=[-30, -30, 0, 7, 14, 21, 22, None, None],
        )
        beta = add_pending_project(
            seed_data["auditoria_orgao_id"],
            "P2 Janela Beta",
            ends=[90],
            responsible="OUTRO",
            starts=[10],
        )
        add_pending_project(
            seed_data["auditoria_orgao_id"],
            "P2 Janela Futuro",
            ends=[90],
            starts=[22],
        )
        stage = Etapa.query.filter_by(project_id=alpha.id, ordem=0).one()
        stage.responsaveis.append(
            EtapaResponsavel(
                area_id=seed_data["auditoria_orgao_id"], label="DUAL", ordem=1
            )
        )
        db.session.add_all(
            [
                Task(
                    descricao="aberta",
                    project_id=alpha.id,
                    etapa_id=stage.id,
                    created_by_id=seed_data["user_id"],
                ),
                Task(
                    descricao="concluída",
                    project_id=alpha.id,
                    etapa_id=stage.id,
                    created_by_id=seed_data["user_id"],
                    status="finalizada",
                ),
                Task(
                    descricao="arquivada",
                    project_id=alpha.id,
                    etapa_id=stage.id,
                    created_by_id=seed_data["user_id"],
                    status="finalizada",
                    is_archived=True,
                ),
                Etapa(
                    descricao="Concluída",
                    project_id=alpha.id,
                    ordem=8,
                    done=True,
                    iniciada=True,
                    data_fim=TODAY - timedelta(days=99),
                ),
                Etapa(
                    descricao="Reunião",
                    project_id=alpha.id,
                    ordem=9,
                    entry_type="google_meeting",
                    data_fim=TODAY - timedelta(days=200),
                ),
            ]
        )
        db.session.commit()
        return {"alpha": alpha.id, "beta": beta.id, "stage": stage.id}


@pytest.mark.parametrize(
    "period,visible,total",
    [("atrasados", 1, 1), ("7dias", 5, 1), ("14dias", 6, 2), ("21dias", 7, 2)],
)
def test_windows_boundaries_global_counts_and_progress(
    client_user, pending_windows, period, visible, total
) -> None:
    response = client_user.get(
        "/api/projetos-pendentes",
        query_string={"search": "P2 Janela", "periodo": period},
    )
    assert response.status_code == 200
    payload = response.get_json()["data"]
    assert payload["summary_counts"] == {
        "total_projects": total,
        "atrasada": 1,
        "andamento": 2,
        "7dias": 2,
        "14dias": 2,
        "21dias": 1,
        "sem_data": 1,
    }
    assert payload["data_referencia"] == TODAY.isoformat()
    alpha = payload["projetos"][0]
    assert alpha["project"]["id"] == pending_windows["alpha"]
    assert alpha["qtd_visiveis"] == visible
    assert alpha["qtd_outras"] == 9 - visible
    assert alpha["qtd_andamento"] == 2
    assert [alpha["qtd_7dias"], alpha["qtd_14dias"], alpha["qtd_21dias"]] == [2, 3, 4]
    assert payload["etapa_task_progress"][str(pending_windows["stage"])] == {
        "total": 2,
        "done": 1,
    }
    assert (
        len(payload["etapa_bucket_map"]) == 11
    )  # Inclui também as etapas fora do período.


def test_in_progress_stage_shows_in_every_window_and_cards_read_by_risk(
    client_user, pending_windows
) -> None:
    """Regressão da demanda 2026-10-13: etapa longa em andamento não some."""
    payload = client_user.get(
        "/api/projetos-pendentes",
        query_string={"search": "P2 Janela Alfa", "periodo": "7dias"},
    ).get_json()["data"]
    buckets = payload["etapa_bucket_map"]
    visible = payload["projetos"][0]["etapas_visiveis"]
    assert [buckets[str(stage["id"])] for stage in visible] == [
        "atrasada",
        "andamento",
        "andamento",
        "7dias",
        "7dias",
    ]
    # Termina hoje antes de começou hoje: dentro da faixa vale o fim mais próximo.
    assert [stage["data_fim"] for stage in visible[1:3]] == [
        TODAY.isoformat(),
        offset_day(90).isoformat(),
    ]
    others = payload["projetos"][0]["etapas_outras"]
    assert [buckets[str(stage["id"])] for stage in others] == [
        "14dias",
        "21dias",
        "futuro",
        "sem_data",
    ]


def test_responsavel_matches_nn_exactly_without_narrowing_options(
    client_user, pending_windows
) -> None:
    response = client_user.get(
        "/api/projetos-pendentes",
        query_string={
            "search": "P2 Janela",
            "periodo": "21dias",
            "responsavel": "dual",
        },
    )
    payload = response.get_json()["data"]
    assert payload["responsaveis_options"] == ["DUAL", "OUTRO", "PERF"]
    assert payload["summary_counts"]["atrasada"] == 1
    assert payload["summary_counts"]["7dias"] == 0
    assert payload["projetos"][0]["qtd_visiveis"] == 1
    empty = client_user.get("/api/projetos-pendentes?search=P2+Janela&responsavel=DU")
    assert empty.get_json()["data"]["pagination"] == {
        "page": 1,
        "per_page": 15,
        "total_pages": 0,
        "total": 0,
    }


def test_sql_page_keeps_unicode_ties_and_materializes_only_its_models(
    app, client_user, seed_data
) -> None:
    with app.app_context():
        heavy = [
            add_pending_project(
                seed_data["auditoria_orgao_id"], f"P2 Página pesada {i:02}", [-5, -5]
            ).id
            for i in range(16)
        ]
        titles = ["Água", "água", "Straße", "STRASSE", "Zeta", "Alfa"]
        light = [
            (
                title,
                add_pending_project(
                    seed_data["auditoria_orgao_id"], f"P2 Página {title}", [-5]
                ).id,
            )
            for title in titles
            for _ in range(3)
        ]
        db.session.commit()
    # Casefold é o contrato existente; empate final mantém a ordem por ID.
    expected = heavy + [
        project_id
        for _, project_id in sorted(
            light, key=lambda item: (item[0].casefold(), item[1])
        )
    ]
    with ModelLoadCounter() as loaded:
        response = client_user.get("/api/projetos-pendentes?search=P2+Página&page=2")
    payload = response.get_json()["data"]
    assert [row["project"]["id"] for row in payload["projetos"]] == expected[15:30]
    assert payload["pagination"]["total"] == 34
    assert loaded.counts["Project"] == 15
    assert loaded.counts["Etapa"] == 16
    assert len(payload["etapa_bucket_map"]) == 50  # Contrato global preservado.
    last = client_user.get(
        "/api/projetos-pendentes?search=P2+Página&page=999"
    ).get_json()["data"]
    assert last["pagination"]["page"] == 3
    assert [row["project"]["id"] for row in last["projetos"]] == expected[30:]


def test_pending_scope_includes_invitation_but_not_unshared_project(
    app, client_user, seed_data
) -> None:
    with app.app_context():
        invited = add_pending_project(
            seed_data["vpd_orgao_id"], "P2 Escopo convidado", [-3]
        )
        hidden = add_pending_project(
            seed_data["vpd_orgao_id"], "P2 Escopo oculto", [-4]
        )
        db.session.add(
            ProjectMember(
                project_id=invited.id,
                user_id=seed_data["user_id"],
                papel="leitor",
                granted_by_id=seed_data["admin_id"],
            )
        )
        db.session.commit()
        invited_id, hidden_id = invited.id, hidden.id
    payload = client_user.get("/api/projetos-pendentes?search=P2+Escopo").get_json()[
        "data"
    ]
    assert [row["project"]["id"] for row in payload["projetos"]] == [invited_id]
    assert payload["summary_counts"]["total_projects"] == 1
    assert hidden_id != invited_id


@pytest.fixture
def pending_sort_projects(app, seed_data) -> list[dict[str, object]]:
    """18 projetos (2 páginas) com empates de propósito em todas as chaves."""
    priorities = ["baixa", None, "urgente", "media", "alta", ""]
    projects = []
    with app.app_context():
        for i in range(18):
            overdue = [-(1 + i % 3)] * (i % 4)  # 0 a 3 vencidas, fim há 1 a 3 dias
            running = [90] * (1 + (i % 2) * 4)  # visíveis que NÃO contam como vencidas
            project = add_pending_project(
                seed_data["auditoria_orgao_id"],
                f"P2 Ordem {'Água' if i % 2 else 'zeta'}",
                overdue + running,
            )
            project.prioridade = priorities[i % len(priorities)]
            projects.append(
                {
                    "id": project.id,
                    "titulo": project.titulo,
                    "prioridade": project.prioridade,
                    "vencidas": len(overdue),
                    "visiveis": len(overdue + running),
                    "fim": min(overdue, default=None),
                }
            )
        db.session.commit()
    return projects


def overdue_first_key(project: dict[str, object]) -> tuple[object, ...]:
    """Ordem histórica: fim mais antigo, mais etapas visíveis, título e ID."""
    fim = project["fim"]
    return (
        fim if fim is not None else 10**6,
        -project["visiveis"],
        project["titulo"].casefold(),
        project["id"],
    )


def priority_key(project: dict[str, object]) -> tuple[object, ...]:
    order = ["urgente", "alta", "media", "baixa"]
    priority = project["prioridade"]
    rank = order.index(priority) if priority in order else len(order)
    return (rank, *overdue_first_key(project))


def overdue_count_key(project: dict[str, object]) -> tuple[object, ...]:
    return (-project["vencidas"], *overdue_first_key(project))


def project_id_key(project: dict[str, object]) -> tuple[object, ...]:
    return (project["id"],)


@pytest.mark.parametrize(
    "ordenar,applied,key",
    [
        (None, "atraso", overdue_first_key),
        ("atraso", "atraso", overdue_first_key),
        ("prioridade", "prioridade", priority_key),
        ("vencidas", "vencidas", overdue_count_key),
        ("id", "id", project_id_key),
        ("titulo; drop", "atraso", overdue_first_key),
    ],
)
def test_sort_option_orders_before_paginating(
    client_user, pending_sort_projects, ordenar, applied, key
) -> None:
    query = {"search": "P2 Ordem", "periodo": "7dias"}
    if ordenar is not None:
        query["ordenar"] = ordenar
    pages = [
        client_user.get(
            "/api/projetos-pendentes", query_string={**query, "page": page}
        ).get_json()["data"]
        for page in (1, 2)
    ]
    assert [page["selected_ordenacao"] for page in pages] == [applied, applied]
    assert [len(page["projetos"]) for page in pages] == [15, 3]
    returned = [row["project"]["id"] for page in pages for row in page["projetos"]]
    assert returned == [p["id"] for p in sorted(pending_sort_projects, key=key)]


@pytest.mark.parametrize("sort", ["atraso", "prioridade", "vencidas", "id"])
def test_ranked_query_groups_every_plain_column_for_mysql(app, sort) -> None:
    """Produção roda MySQL com ONLY_FULL_GROUP_BY: coluna solta quebra a tela."""
    from sqlalchemy.dialects import mysql

    from routes.projects.views_pending import _ranked_projects, _stage_projection

    with app.app_context():
        stages = _stage_projection(db.select(Project.id), "", TODAY)
        sql = str(
            _ranked_projects(stages, ("atrasada",), sort)
            .element.compile(dialect=mysql.dialect())
        )
    group_by = sql.split("GROUP BY")[1].split("HAVING")[0]
    assert "titulo" in group_by and "project_id" in group_by
    rank = sql.split(" AS sort_rank")[0].split("titulo, ")[-1]
    assert rank.startswith(("min(", "-sum(", "%s", "anon_1.project_id")), rank
