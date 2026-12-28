"""``GET /api/tarefas?responsavel_id=``: as tarefas da PESSOA, não do nome.

É o número de "Minhas tarefas" do Início no celular. ``?responsavel=`` (filtro
do computador) segue procurando por trecho do nome.
"""

import pytest

from models import Task, TaskAssignee, User, UserOrgao, db
from routes.api.tasks import _parse_responsavel_id
from services.authorization import PAPEL_EDITOR


@pytest.fixture
def duas_anas(app, seed_data) -> dict[str, int]:
    """Cria "Ana" e "Ana Paula", cada uma com a sua tarefa, e uma das duas."""
    with app.app_context():
        pessoas = {}
        for username, name in (("ana", "Ana"), ("ana.paula", "Ana Paula")):
            user = User(username=username, name=name, orgao="Orgao Teste")
            user.set_password("senha123")
            db.session.add(user)
            db.session.flush()
            db.session.add(
                UserOrgao(
                    user_id=user.id,
                    orgao_id=seed_data["auditoria_orgao_id"],
                    papel=PAPEL_EDITOR,
                )
            )
            pessoas[name] = user.id
        for descricao, nomes in (
            ("Só da Ana", ["Ana"]),
            ("Só da Ana Paula", ["Ana Paula"]),
            ("Das duas", ["Ana", "Ana Paula"]),
        ):
            db.session.add(
                Task(
                    descricao=descricao,
                    status="nao_iniciada",
                    project_id=seed_data["project_id"],
                    created_by_id=seed_data["user_id"],
                    assignees=[TaskAssignee(user_id=pessoas[nome]) for nome in nomes],
                )
            )
        db.session.commit()
        return pessoas


def _hub(client, **filtros) -> dict:
    resposta = client.get("/api/tarefas", query_string=filtros)
    assert resposta.status_code == 200, resposta.get_json()
    return resposta.get_json()["data"]


def _descricoes(hub: dict) -> set[str]:
    return {t["descricao"] for grupo in hub["groups"] for t in grupo["tasks"]}


@pytest.mark.parametrize("paginacao", [{"todas": "1"}, {}])
def test_filtra_pela_pessoa_mesmo_com_um_nome_dentro_do_outro(
    client_user, duas_anas, paginacao
) -> None:
    da_ana = _hub(client_user, responsavel_id=duas_anas["Ana"], **paginacao)
    da_ana_paula = _hub(client_user, responsavel_id=duas_anas["Ana Paula"], **paginacao)

    assert _descricoes(da_ana) == {"Só da Ana", "Das duas"}
    assert da_ana["total_items"] == 2
    assert _descricoes(da_ana_paula) == {"Só da Ana Paula", "Das duas"}


def test_filtro_por_nome_do_computador_nao_muda(client_user, duas_anas) -> None:
    pelo_nome = _hub(client_user, responsavel="Ana")

    assert _descricoes(pelo_nome) == {"Só da Ana", "Só da Ana Paula", "Das duas"}


def test_filtrar_por_outra_pessoa_nao_abre_projeto_invisivel(
    client_outsider, duas_anas
) -> None:
    assert _hub(client_outsider, responsavel_id=duas_anas["Ana"])["groups"] == []


def test_valor_invalido_devolve_422(client_user) -> None:
    resposta = client_user.get("/api/tarefas", query_string={"responsavel_id": "ana"})

    assert resposta.status_code == 422
    assert resposta.get_json()["error"]["code"] == "validation"


@pytest.mark.parametrize(
    ("valor", "esperado"),
    [
        (None, (None, False)),
        (" ", (None, False)),
        ("7", (7, False)),
        ("-1", (None, True)),
    ],
)
def test_parse_responsavel_id(valor, esperado) -> None:
    assert _parse_responsavel_id(valor) == esperado
