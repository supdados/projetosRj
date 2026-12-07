"""Regressão do defeito 42: os textos das notificações NOVAS nascem acentuados.

O banco guarda títulos antigos como "Atualizacao no projeto" e "Responsavel
atualizado na tarefa" (gravados antes do commit 8ae5183, de 29/07/2026). As
linhas antigas ficam como estão (sem migração de dados); estes testes impedem
que a geração volte a gravar o texto sem acento.
"""

from models import Project, Task, User, UserNotification, db
from services.notifications import (
    notify_project_history_action,
    notify_project_invite,
    notify_task_assignment_change,
)
from tests._orgao_helpers import ensure_orgao, link_user_to_orgao


def _criar_usuario(username: str, nome: str, *, admin: bool = False) -> User:
    usuario = User(username=username, name=nome, orgao="Auditoria", is_admin=admin)
    usuario.set_password("senha123")
    db.session.add(usuario)
    db.session.flush()
    link_user_to_orgao(usuario.id, "Auditoria")
    return usuario


def _criar_projeto(titulo: str) -> Project:
    projeto = Project(
        titulo=titulo,
        orgao_id=ensure_orgao("Auditoria").id,
        orgao="Auditoria",
        prioridade="media",
        status="Vigente",
        objetivo_id=1,
        resultado_esperado_id=1,
    )
    db.session.add(projeto)
    db.session.flush()
    return projeto


def _unica_notificacao(destinatario_id: int) -> UserNotification:
    avisos = UserNotification.query.filter_by(recipient_user_id=destinatario_id).all()
    assert len(avisos) == 1, f"esperado 1 aviso para {destinatario_id}, veio {avisos}"
    return avisos[0]


def test_titulo_de_atualizacao_no_projeto_nasce_acentuado(app):
    with app.app_context():
        admin = _criar_usuario("admin_acento", "Admin Acento", admin=True)
        ator = _criar_usuario("ator_acento", "Ator Acento")
        projeto = _criar_projeto("Projeto Acentuação")
        db.session.commit()

        with app.test_request_context():
            notify_project_history_action(
                projeto.id, ator.id, "edit", 'Editou o projeto: alterou título para "X"'
            )
        db.session.commit()

        aviso = _unica_notificacao(admin.id)
        assert aviso.title == 'Atualização no projeto "Projeto Acentuação"'


def test_responsavel_atualizado_na_tarefa_nasce_acentuado(app):
    with app.app_context():
        criador = _criar_usuario("criador_acento", "Criador Acento")
        ator = _criar_usuario("ator_tarefa_acento", "Ator Tarefa")
        tarefa = Task(
            descricao="Revisar o edital",
            status="nao_iniciada",
            project_id=None,
            created_by_id=criador.id,
        )
        db.session.add(tarefa)
        db.session.commit()

        with app.test_request_context():
            notify_task_assignment_change(
                tarefa, tarefa, ator.id, old_responsavel=None, new_responsavel=None
            )
        db.session.commit()

        aviso = _unica_notificacao(criador.id)
        assert aviso.title == "Responsável atualizado na tarefa"
        assert aviso.message == (
            'A tarefa "Revisar o edital" mudou de "Sem responsável" para "Sem responsável".'
        )


def test_convite_para_projeto_nasce_acentuado(app):
    with app.app_context():
        convidado = _criar_usuario("convidado_acento", "Convidado Acento")
        ator = _criar_usuario("dono_acento", "Dono Acento")
        projeto = _criar_projeto("Painel de Gestão")
        db.session.commit()

        with app.test_request_context():
            notify_project_invite(projeto, convidado.id, ator.id, "leitor")
        db.session.commit()

        aviso = _unica_notificacao(convidado.id)
        assert aviso.title == 'Você foi convidado para o projeto "Painel de Gestão"'
        assert aviso.message == (
            "Seu acesso é de leitor: você verá todo o conteúdo deste projeto."
        )
