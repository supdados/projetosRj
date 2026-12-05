"""``GET /api/tarefas?todas=1``: o hub inteiro numa página (página Tarefas do celular).

O parâmetro é aditivo: sem ele, a paginação por grupo de projeto do desktop
continua igual (regressão coberta abaixo).
"""

import pytest

from models import Project, Task, db
from routes.api.tasks import _hub_groups_per_page
from routes.tasks.hub import HUB_GROUPS_PER_PAGE

BUSCA = "Lote todas mobile"


@pytest.fixture
def mais_de_uma_pagina(app, seed_data) -> int:
    """Cria um projeto a mais do que cabe numa página do hub, cada um com 1 tarefa."""
    total = HUB_GROUPS_PER_PAGE + 1
    with app.app_context():
        for index in range(total):
            project = Project(
                titulo=f"Projeto todas {index:02d}",
                orgao_id=seed_data["auditoria_orgao_id"],
            )
            project.tasks = [
                Task(
                    descricao=BUSCA,
                    status="nao_iniciada",
                    created_by_id=seed_data["user_id"],
                )
            ]
            db.session.add(project)
        db.session.commit()
    return total


def test_todas_devolve_todos_os_grupos_numa_pagina(
    client_user, mais_de_uma_pagina
) -> None:
    resposta = client_user.get(
        "/api/tarefas", query_string={"search": BUSCA, "todas": "1"}
    )
    assert resposta.status_code == 200
    dados = resposta.get_json()["data"]
    assert len(dados["groups"]) == mais_de_uma_pagina
    assert dados["total_items"] == mais_de_uma_pagina
    assert dados["pagination"]["page"] == 1
    assert dados["pagination"]["total_pages"] == 1
    assert dados["pagination"]["total_groups"] == mais_de_uma_pagina


def test_sem_todas_a_paginacao_do_desktop_continua(
    client_user, mais_de_uma_pagina
) -> None:
    resposta = client_user.get("/api/tarefas", query_string={"search": BUSCA})
    assert resposta.status_code == 200
    dados = resposta.get_json()["data"]
    assert len(dados["groups"]) == HUB_GROUPS_PER_PAGE
    assert dados["total_items"] == mais_de_uma_pagina
    assert dados["pagination"]["total_pages"] == 2
    assert dados["pagination"]["per_page"] == HUB_GROUPS_PER_PAGE


def test_todas_respeita_o_modo_arquivadas(app, client_user, seed_data) -> None:
    with app.app_context():
        tarefa = db.session.get(Task, seed_data["task_id"])
        tarefa.is_archived = True
        db.session.commit()
    resposta = client_user.get(
        "/api/tarefas", query_string={"modo": "arquivadas", "todas": "1"}
    )
    assert resposta.status_code == 200
    ids = {
        task["id"]
        for group in resposta.get_json()["data"]["groups"]
        for task in group["tasks"]
    }
    assert seed_data["task_id"] in ids


@pytest.mark.parametrize(
    ("valor", "esperado"),
    [
        ("1", None),
        ("true", None),
        (" SIM ", None),
        (None, HUB_GROUPS_PER_PAGE),
        ("", HUB_GROUPS_PER_PAGE),
        ("0", HUB_GROUPS_PER_PAGE),
        ("talvez", HUB_GROUPS_PER_PAGE),
    ],
)
def test_hub_groups_per_page(valor: str | None, esperado: int | None) -> None:
    assert _hub_groups_per_page(valor) == esperado
