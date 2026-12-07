"""Garante a sub-hierarquia Projeto > Etapa > Tarefa exposta pela API do hub.

Apos o cut-over KEEP-ENDPOINT, ``/tarefas`` serve a shell da SPA; a renderizacao
dos sub-cabecalhos/DnD vive nos componentes Svelte. O contrato de DADOS da
sub-hierarquia (etapa por tarefa + ordem dentro do projeto) e validado aqui via
``GET /api/tarefas`` (mesma fonte ``build_task_hub_context``). A logica pura de
agrupamento por etapa continua coberta por ``tests/test_task_hub_grouping_unit``.
"""

from models import Etapa, Task, db


def test_api_hub_exposes_stage_metadata_per_task(app, client_user, seed_data):
    project_id = seed_data["project_id"]
    etapa_id = seed_data["etapa_id"]
    user_id = seed_data["user_id"]

    with app.app_context():
        # Tarefa legada (sem etapa) + tarefa com etapa no mesmo projeto.
        legacy = Task(
            descricao="Legado sem etapa",
            project_id=project_id,
            etapa_id=None,
            created_by_id=user_id,
            ordem=10,
        )
        in_stage = Task(
            descricao="Nova com etapa",
            project_id=project_id,
            etapa_id=etapa_id,
            created_by_id=user_id,
            ordem=11,
        )
        db.session.add_all([legacy, in_stage])
        db.session.commit()
        legacy_id = legacy.id
        in_stage_id = in_stage.id

    payload = client_user.get("/api/tarefas").get_json()
    assert payload["ok"] is True

    group = next(g for g in payload["data"]["groups"] if g["project_id"] == project_id)
    cards_by_id = {card["id"]: card for card in group["tasks"]}

    assert legacy_id in cards_by_id
    assert in_stage_id in cards_by_id
    # A tarefa em etapa expoe o titulo da etapa; a legada cai no bucket
    # "Sem etapa" (subgrupo das tarefas sem etapa).
    assert cards_by_id[in_stage_id]["etapa_titulo"] not in (None, "", "Sem etapa")
    assert cards_by_id[legacy_id]["etapa_titulo"] == "Sem etapa"
    # ``is_first_of_stage`` marca a abertura de cada subgrupo de etapa.
    assert any(card["is_first_of_stage"] for card in group["tasks"])


def _hub_stage_codes(client, path: str, project_id: int) -> dict[int, str]:
    """``etapa_id`` -> ``etapa_display_id`` dos cards do projeto no hub."""
    payload = client.get(path).get_json()
    assert payload["ok"] is True
    group = next(g for g in payload["data"]["groups"] if g["project_id"] == project_id)
    return {
        card["etapa_id"]: card["etapa_display_id"]
        for card in group["tasks"]
        if card["etapa_id"] is not None
    }


def test_api_hub_stage_code_matches_project_detail_position(
    app, client_user, seed_data
):
    """Regressão: o "projeto.posição" do hub é o da tabela de etapas do Detalhe.

    O projeto tem 4 etapas (planejada, iniciada, reunião Google, final) e só a
    iniciada e a final têm tarefa. Antes o hub contava só as etapas com tarefa
    ("P.1" e "P.2"); agora conta todas, reunião inclusive ("P.2" e "P.4").
    """
    project_id = seed_data["project_id"]
    etapa_started_id = seed_data["etapa_started_id"]
    user_id = seed_data["user_id"]
    with app.app_context():
        reuniao = Etapa(
            descricao="Reunião de alinhamento",
            entry_type="google_meeting",
            project_id=project_id,
            ordem=2,
        )
        final = Etapa(descricao="Etapa Final", project_id=project_id, ordem=3)
        db.session.add_all([reuniao, final])
        db.session.flush()
        db.session.add_all(
            [
                Task(
                    descricao="Tarefa na iniciada",
                    project_id=project_id,
                    etapa_id=etapa_started_id,
                    created_by_id=user_id,
                    ordem=20,
                ),
                Task(
                    descricao="Tarefa na final",
                    project_id=project_id,
                    etapa_id=final.id,
                    created_by_id=user_id,
                    ordem=21,
                ),
            ]
        )
        db.session.commit()
        final_id = final.id

    detalhe = client_user.get(f"/api/projetos/{project_id}/detalhe").get_json()
    posicao = {e["id"]: i + 1 for i, e in enumerate(detalhe["data"]["etapas"])}
    esperado = {
        etapa_started_id: f"{project_id}.{posicao[etapa_started_id]}",
        final_id: f"{project_id}.{posicao[final_id]}",
    }

    assert esperado == {
        etapa_started_id: f"{project_id}.2",
        final_id: f"{project_id}.4",
    }
    assert _hub_stage_codes(client_user, "/api/tarefas", project_id) == esperado
    assert _hub_stage_codes(client_user, "/api/tarefas?todas=1", project_id) == esperado
