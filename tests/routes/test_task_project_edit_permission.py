"""``permissions.can_edit_project`` da tarefa: quem edita o projeto dela.

``can_edit`` do detalhe é autoria (autor ou admin). Mudar a situação e anexar
seguem outra regra, a do rank no projeto, e as telas só podem oferecer o que o
servidor aceita: cada pessoa aqui é conferida nos dois lados (a permissão que o
servidor anuncia e a resposta dele à escrita).
"""

import io
import time

import pytest

import routes.api.projects_write as projects_write_api
import routes.api.tasks as tasks_api
from models import Project, Task, User, UserOrgao, db
from services.authorization import PAPEL_EDITOR, PAPEL_LEITOR

_PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"0" * 16

#: pessoa -> (papel no órgão do projeto, é admin, é autora, can_edit, edita o projeto)
PESSOAS = {
    "autor": (PAPEL_EDITOR, False, True, True, True),
    "outro_editor": (PAPEL_EDITOR, False, False, False, True),
    "leitor": (PAPEL_LEITOR, False, False, False, False),
    "administrador": (None, True, False, True, True),
    "autor_que_virou_leitor": (PAPEL_LEITOR, False, True, True, False),
}


class ContadorDePermissao:
    """Embrulha a função de permissão e guarda cada projeto perguntado."""

    def __init__(self, original) -> None:
        self.original = original
        self.projetos: list[int | None] = []

    def __call__(self, *args):
        self.projetos.append(getattr(args[-1], "id", None))
        return self.original(*args)


def _criar_pessoa(seed_data, nome: str, papel: str | None, is_admin: bool) -> int:
    user = User(username=nome, name=nome, orgao="Orgao Teste", is_admin=is_admin)
    user.set_password("senha123")
    db.session.add(user)
    db.session.flush()
    if papel is not None:
        db.session.add(
            UserOrgao(
                user_id=user.id, orgao_id=seed_data["auditoria_orgao_id"], papel=papel
            )
        )
    return user.id


def _logar(app, user_id: int):
    client = app.test_client()
    with client.session_transaction() as session:
        session["user_id"] = user_id
        session["login_at"] = time.time()
    return client


@pytest.fixture(params=sorted(PESSOAS))
def cenario(request, app, seed_data):
    """Uma pessoa logada e uma tarefa de etapa, dela ou de outra pessoa."""
    papel, is_admin, autora, can_edit, edita_projeto = PESSOAS[request.param]
    with app.app_context():
        user_id = _criar_pessoa(seed_data, request.param, papel, is_admin)
        task = Task(
            descricao="Tarefa das quatro pessoas",
            status="nao_iniciada",
            project_id=seed_data["project_id"],
            etapa_id=seed_data["etapa_id"],
            created_by_id=user_id if autora else seed_data["user_id"],
        )
        db.session.add(task)
        db.session.commit()
        task_id = task.id
    return _logar(app, user_id), task_id, can_edit, edita_projeto


def _permissoes_no_hub(client, task_id: int) -> dict:
    grupos = client.get("/api/tarefas?todas=1").get_json()["data"]["groups"]
    return next(
        tarefa["permissions"]
        for grupo in grupos
        for tarefa in grupo["tasks"]
        if tarefa["id"] == task_id
    )


def test_detalhe_separa_autoria_de_edicao_do_projeto(cenario) -> None:
    client, task_id, can_edit, edita_projeto = cenario

    detail = client.get(f"/api/tarefas/{task_id}/detalhe").get_json()["data"]["detail"]

    assert detail["permissions"]["can_edit"] is can_edit
    assert detail["permissions"]["can_edit_project"] is edita_projeto


def test_listas_trazem_a_mesma_permissao_do_detalhe(cenario, seed_data) -> None:
    client, task_id, _can_edit, edita_projeto = cenario
    etapa = client.get(
        f"/api/projetos/{seed_data['project_id']}"
        f"/etapas/{seed_data['etapa_id']}/tarefas"
    ).get_json()["data"]["tarefas"]

    assert _permissoes_no_hub(client, task_id)["can_edit_project"] is edita_projeto
    assert [
        tarefa["permissions"]["can_edit_project"]
        for tarefa in etapa
        if tarefa["id"] == task_id
    ] == [edita_projeto]


def test_servidor_recusa_situacao_e_anexo_de_quem_nao_edita(cenario) -> None:
    client, task_id, _can_edit, edita_projeto = cenario
    esperado = 200 if edita_projeto else 403

    situacao = client.post(
        f"/api/tarefas/{task_id}/status", json={"status": "em_andamento"}
    )
    anexo = client.post(
        f"/api/tarefas/{task_id}/anexos",
        data={"file": (io.BytesIO(_PNG_BYTES), "captura.png")},
        content_type="multipart/form-data",
    )

    assert situacao.status_code == esperado
    assert anexo.status_code == esperado


def test_projeto_finalizado_nao_muda_a_permissao(app, client_user, seed_data) -> None:
    """O servidor aceita mudar a situação da tarefa em projeto Finalizado."""
    task_id = seed_data["task_id"]
    with app.app_context():
        db.session.get(Project, seed_data["project_id"]).status = "Finalizado"
        db.session.commit()

    detail = client_user.get(f"/api/tarefas/{task_id}/detalhe").get_json()["data"]
    resposta = client_user.post(
        f"/api/tarefas/{task_id}/status", json={"status": "em_andamento"}
    )

    assert detail["detail"]["permissions"]["can_edit_project"] is True
    assert resposta.status_code == 200


def test_tarefa_avulsa_do_autor_pode_ser_escrita(client_user, seed_data) -> None:
    task_id = seed_data["orphan_task_id"]

    detail = client_user.get(f"/api/tarefas/{task_id}/detalhe").get_json()["data"]

    assert detail["detail"]["permissions"]["can_edit_project"] is True
    assert _permissoes_no_hub(client_user, task_id)["can_edit_project"] is True


def test_listas_perguntam_a_permissao_uma_vez_por_projeto(
    app, client_user, seed_data, monkeypatch
) -> None:
    with app.app_context():
        for numero in range(3):
            db.session.add(
                Task(
                    descricao=f"Tarefa {numero}",
                    project_id=seed_data["project_id"],
                    etapa_id=seed_data["etapa_id"],
                    created_by_id=seed_data["user_id"],
                )
            )
        db.session.commit()
    no_hub = ContadorDePermissao(tasks_api._can_edit_project_in_tasks)
    na_etapa = ContadorDePermissao(projects_write_api.user_can_edit_project)
    monkeypatch.setattr(tasks_api, "_can_edit_project_in_tasks", no_hub)
    monkeypatch.setattr(projects_write_api, "user_can_edit_project", na_etapa)

    grupos = client_user.get("/api/tarefas?todas=1").get_json()["data"]["groups"]
    client_user.get(
        f"/api/projetos/{seed_data['project_id']}"
        f"/etapas/{seed_data['etapa_id']}/tarefas"
    )

    assert no_hub.projetos == [grupo["project_id"] for grupo in grupos]
    assert na_etapa.projetos == [seed_data["project_id"]]
