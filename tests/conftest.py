import datetime
import os
import time
import uuid
from pathlib import Path

import pytest
from sqlalchemy.pool import NullPool

os.environ.setdefault("SKIP_STARTUP_DB_INIT", "true")

from app import create_app
from models import (
    CalendarEvent,
    Etapa,
    IndicadorProjeto,
    OrgaoUnidade,
    OrgaoTipo,
    Project,
    ProjectHistory,
    StageTemplate,
    StageTemplateItem,
    Task,
    TaskAnexo,
    TaskItem,
    TaskItemComment,
    User,
    UserOrgao,
    db,
)
from catalogs.objectives import sync_goal_catalog_to_db
import routes.spa as spa_module
from routes.orgao_tree import backfill_orgao_tipo_ids, ensure_default_orgao_tipos
from routes.tasks.constants import _get_upload_folder

TEST_PASSWORD = "senha123"

# Shell mínimo com os MESMOS placeholders/metas de frontend/src/app.html. Os
# testes que conferem o conteúdo do shell usam este arquivo e não o build real
# do frontend, que pode estar ausente ou defasado em relação aos fontes.
FAKE_SPA_SHELL_HTML = """<!DOCTYPE html>
<html lang="pt-br">
<head>
<meta charset="utf-8" />
<title>ProjetosRJ</title>
<meta name="csrf-token" content="%CSRF_TOKEN%" />
<meta name="chatbot-base-url" content="%CHATBOT_BASE_URL%" />
<meta name="assistente" content="%ASSISTENTE%" />
<meta name="server-flashes" content="%SERVER_FLASHES%" />
<script nonce="%CSP_NONCE%">window.__fakeSpaShell = true;</script>
</head>
<body data-sveltekit-preload-data="hover">
<div style="display: contents"></div>
</body>
</html>
"""


@pytest.fixture(autouse=True)
def _sem_credenciais_watsonx(monkeypatch):
    """Suíte determinística mesmo com WATSONX_* no .env da máquina (rota → 503)."""
    monkeypatch.delenv("WATSONX_API_KEY", raising=False)
    monkeypatch.delenv("WATSONX_PROJECT_ID", raising=False)
    # O .env do setup_local traz WATSONX_ENABLED=0: sem isto, teste que liga
    # as credenciais via setenv veria a IA desligada só nessa máquina.
    monkeypatch.delenv("WATSONX_ENABLED", raising=False)


def _ensure_setd():
    setd = OrgaoUnidade.query.filter_by(sigla="SETD").first()
    if setd is None:
        setd = OrgaoUnidade(
            sigla="SETD", nome="SETD", tipo="Secretaria", pai_id=None, ordem=0
        )
        db.session.add(setd)
        db.session.flush()
    return setd


def _ensure_orgao(sigla):
    existing = OrgaoUnidade.query.filter(
        db.func.lower(OrgaoUnidade.sigla) == sigla.lower()
    ).first()
    if existing is not None:
        return existing
    setd = _ensure_setd()
    orgao = OrgaoUnidade(
        sigla=sigla,
        nome=sigla,
        tipo="Subsecretaria",
        pai_id=setd.id,
        ordem=0,
    )
    db.session.add(orgao)
    db.session.flush()
    return orgao


def _create_user(
    username,
    name,
    *,
    is_admin=False,
    is_super_admin=False,
    orgao_siglas=None,
    orgao="Orgao Teste",
):
    user = User(
        username=username,
        name=name,
        orgao=orgao,
        is_admin=is_admin,
        is_super_admin=is_super_admin,
    )
    user.set_password(TEST_PASSWORD)
    db.session.add(user)
    db.session.flush()

    for sigla in orgao_siglas or []:
        orgao_unit = _ensure_orgao(sigla)
        db.session.add(UserOrgao(user_id=user.id, orgao_id=orgao_unit.id))

    return user


def _login(client, user_id):
    with client.session_transaction() as session:
        session["user_id"] = user_id
        session["login_at"] = time.time()


@pytest.fixture
def app(tmp_path):
    db_path = tmp_path / "test.sqlite"
    flask_app = create_app(
        {
            "TESTING": True,
            "SECRET_KEY": "test-secret-key",
            "SQLALCHEMY_DATABASE_URI": f"sqlite:///{db_path}",
            "SQLALCHEMY_TRACK_MODIFICATIONS": False,
            "SQLALCHEMY_ENGINE_OPTIONS": {"poolclass": NullPool},
            "SKIP_STARTUP_DB_INIT": True,
            "WTF_CSRF_ENABLED": False,
            # Isola os testes do .env do desenvolvedor: features opcionais
            # ficam desligadas por padrão e cada teste que precisa delas liga
            # explicitamente via app.config.update(...).
            "CHATBOT_ENABLED": False,
            "GOVBR_OIDC_ENABLED": False,
            "GOVBR_OIDC_REDIRECT_URI_FIXED": "",
            "PROXYFIX_ENABLED": False,
            "CONVITES_HABILITADOS": False,
            # Chave vazia = integração desconfigurada: nenhum teste sai para a
            # rede do SIORG só porque o .env local tem SIORG_API_KEY.
            "SIORG_API_KEY": "",
            "SIORG_ENABLED": "",
            "ASSISTENTE_ATIVO": False,
            "ASSISTENTE_REGISTRO": False,
        }
    )

    with flask_app.app_context():
        db.drop_all()
        db.create_all()
        sync_goal_catalog_to_db(commit=True)

    yield flask_app

    with flask_app.app_context():
        db.session.remove()
        db.drop_all()
        db.engine.dispose()


@pytest.fixture
def client(app):
    return app.test_client()


@pytest.fixture
def fake_spa_shell(tmp_path, monkeypatch) -> Path:
    """Aponta ``_render_spa()`` para um ``index.html`` falso em ``tmp_path``.

    Torna determinístico todo teste que inspeciona o shell (``/login``,
    ``/dashboard``...), sem depender do ``npm run build``. Não é autouse: os
    testes de build real seguem usando ``static/spa/``.

    Exemplo:
        >>> def test_x(client, fake_spa_shell):
        ...     assert client.get("/login").status_code == 200
    """
    shell_dir = tmp_path / "fake_spa_shell"
    shell_dir.mkdir()
    index_path = shell_dir / "index.html"
    index_path.write_text(FAKE_SPA_SHELL_HTML, encoding="utf-8")
    monkeypatch.setattr(spa_module, "_BUNDLE_INDEX_PATH", str(index_path))
    return index_path


@pytest.fixture
def seed_data(app):
    with app.app_context():
        ensure_default_orgao_tipos()
        # O admin do seed é o administrador PRINCIPAL (super admin): é quem
        # pode conceder/remover `is_admin` (services/admin_grant_policy.py).
        admin = _create_user(
            "admin",
            "Administrador",
            is_admin=True,
            is_super_admin=True,
            orgao_siglas=["Auditoria"],
        )
        user = _create_user(
            "user_auditoria", "Usuario Auditoria", orgao_siglas=["Auditoria"]
        )
        outsider = _create_user("user_vpd", "Usuario VPD", orgao_siglas=["VPD"])
        editable = _create_user(
            "user_editavel", "Usuario Editavel", orgao_siglas=["Auditoria"]
        )
        deletable = _create_user(
            "user_deletavel", "Usuario Deletavel", orgao_siglas=["SUPDADOS"]
        )

        template = StageTemplate(
            name="Template Base", description="Template inicial de teste"
        )
        db.session.add(template)
        db.session.flush()
        db.session.add_all(
            [
                StageTemplateItem(
                    name="Planejamento",
                    duration_days=2,
                    order=0,
                    templateId=template.id,
                ),
                StageTemplateItem(
                    name="Execucao", duration_days=3, order=1, templateId=template.id
                ),
            ]
        )

        auditoria_orgao = _ensure_orgao("Auditoria")
        project = Project(
            titulo="Projeto Auditoria",
            orgao_id=auditoria_orgao.id,
            orgao="Orgao A",
            prioridade="alta",
            status="Vigente",
            objetivo_id=1,
            resultado_esperado_id=1,
            observacao="Projeto principal para testes",
        )
        db.session.add(project)
        db.session.flush()
        db.session.add(IndicadorProjeto(project_id=project.id, indicador_id=1))

        etapa = Etapa(
            descricao="Etapa Planejada",
            data_inicio=datetime.date(2026, 1, 10),
            data_fim=datetime.date(2026, 1, 15),
            responsavel="Usuario Auditoria",
            iniciada=False,
            done=False,
            comentarios="Sem comentarios",
            project_id=project.id,
            ordem=0,
        )
        etapa_started = Etapa(
            descricao="Etapa Iniciada",
            data_inicio=datetime.date(2026, 1, 16),
            data_fim=datetime.date(2026, 1, 20),
            responsavel="Usuario Auditoria",
            iniciada=True,
            done=False,
            comentarios="Em andamento",
            project_id=project.id,
            ordem=1,
        )
        db.session.add_all([etapa, etapa_started])

        project_complete = Project(
            titulo="Projeto Concluivel",
            orgao_id=auditoria_orgao.id,
            orgao="Orgao A",
            prioridade="media",
            status="Vigente",
            objetivo_id=1,
            resultado_esperado_id=1,
            observacao="Projeto pronto para concluir",
        )
        db.session.add(project_complete)
        db.session.flush()
        db.session.add(
            Etapa(
                descricao="Etapa Finalizada",
                data_inicio=datetime.date(2026, 2, 1),
                data_fim=datetime.date(2026, 2, 3),
                responsavel="Usuario Auditoria",
                iniciada=True,
                done=True,
                comentarios="Concluida",
                project_id=project_complete.id,
                ordem=0,
            )
        )

        vpd_orgao = _ensure_orgao("VPD")
        vpe_orgao = _ensure_orgao("VPE")
        foreign_project = Project(
            titulo="Projeto VPD",
            orgao_id=vpd_orgao.id,
            orgao="Orgao B",
            prioridade="baixa",
            status="Vigente",
            objetivo_id=1,
            resultado_esperado_id=1,
            observacao="Projeto para teste de permissao",
        )
        db.session.add(foreign_project)
        db.session.flush()
        foreign_etapa = Etapa(
            descricao="Etapa VPD",
            data_inicio=datetime.date(2026, 1, 5),
            data_fim=datetime.date(2026, 1, 12),
            responsavel="Usuario VPD",
            iniciada=True,
            done=False,
            comentarios="Etapa area VPD",
            project_id=foreign_project.id,
            ordem=0,
        )
        db.session.add(foreign_etapa)

        task = Task(
            descricao="Item Auditoria",
            status="nao_iniciada",
            responsavel="Usuario Auditoria",
            ordem=1,
            project_id=project.id,
            created_by_id=user.id,
        )
        foreign_task = Task(
            descricao="Item VPD",
            status="em_andamento",
            responsavel="Usuario VPD",
            ordem=1,
            project_id=foreign_project.id,
            created_by_id=outsider.id,
        )
        orphan_task = Task(
            descricao="Tarefa Sem Projeto",
            status="nao_iniciada",
            ordem=1,
            project_id=None,
            created_by_id=user.id,
        )
        db.session.add_all([task, foreign_task, orphan_task])
        db.session.flush()

        # Anexo REAL ligado à `orphan_task`: grava um PDF mínimo no disco com um
        # stored_filename UUID conhecido. Os magic bytes "%PDF-1.4" casam a
        # extensão (`_file_content_matches_extension`), permitindo que o smoke de
        # download/delete exerça o caminho feliz 200. Fica em `orphan_task`
        # (autor=`user`, sem projeto) — não em `task` — para preservar o
        # invariante "task inicia sem anexos" exigido pelos testes de contrato em
        # test_api_task_comments_attachments_contract.py. `user` é autor da
        # orphan_task, então pode VER (`_can_view_task`) e EXCLUIR
        # (`_can_manage_task_restricted_actions`). O arquivo é removido no
        # finalizador da fixture (teardown abaixo) para repetibilidade (FIRST).
        anexo_stored_filename = f"{uuid.uuid4()}.pdf"
        anexo_file_path = os.path.join(_get_upload_folder(), anexo_stored_filename)
        with open(anexo_file_path, "wb") as anexo_file:
            anexo_file.write(b"%PDF-1.4\n%minimal seed attachment\n")
        anexo = TaskAnexo(
            task_id=orphan_task.id,
            filename="doc.pdf",
            stored_filename=anexo_stored_filename,
            content_type="application/pdf",
            uploaded_by_id=user.id,
        )
        db.session.add(anexo)
        db.session.flush()

        calendar_event = CalendarEvent(
            user_id=user.id,
            title="Evento Seed",
            description="Evento inicial de calendário para testes",
            location="Sala 101",
            starts_at=datetime.datetime(2026, 3, 10, 12, 0),
            ends_at=datetime.datetime(2026, 3, 10, 13, 0),
            source="app",
            sync_status="pending",
        )
        db.session.add(calendar_event)
        db.session.flush()

        task_item = task
        foreign_task_item = foreign_task

        comment = TaskItemComment(
            content="Comentario inicial",
            user_id=user.id,
            task_id=task_item.id,
        )
        foreign_comment = TaskItemComment(
            content="Comentario externo",
            user_id=outsider.id,
            task_id=foreign_task_item.id,
        )
        db.session.add_all([comment, foreign_comment])

        db.session.add(
            ProjectHistory(
                project_id=project.id,
                user_id=user.id,
                action_type="seed",
                action_description="Seed inicial de teste",
            )
        )

        orgao_root = OrgaoUnidade(
            nome="Estado do Rio de Janeiro",
            sigla="ERJ",
            tipo="Estado",
            pai_id=None,
            ordem=0,
            ativo=True,
        )
        db.session.add(orgao_root)
        db.session.flush()
        orgao_secretaria = OrgaoUnidade(
            nome="Secretaria de Testes",
            sigla="SECT",
            tipo="Secretaria",
            pai_id=orgao_root.id,
            ordem=0,
            ativo=True,
        )
        db.session.add(orgao_secretaria)
        db.session.flush()

        backfill_orgao_tipo_ids()
        secretaria_tipo = OrgaoTipo.query.filter_by(nome="Secretaria").first()
        nucleo_tipo = OrgaoTipo.query.filter_by(nome="Núcleo").first()

        db.session.commit()

        seeded = {
            "admin_id": admin.id,
            "user_id": user.id,
            "outsider_id": outsider.id,
            "editable_user_id": editable.id,
            "deletable_user_id": deletable.id,
            "project_id": project.id,
            "project_complete_id": project_complete.id,
            "foreign_project_id": foreign_project.id,
            "etapa_id": etapa.id,
            "etapa_started_id": etapa_started.id,
            "foreign_etapa_id": foreign_etapa.id,
            "task_id": task.id,
            "anexo_id": anexo.id,
            "foreign_task_id": foreign_task.id,
            "orphan_task_id": orphan_task.id,
            "calendar_event_id": calendar_event.id,
            "task_item_id": task_item.id,
            "foreign_task_item_id": foreign_task_item.id,
            "comment_id": comment.id,
            "foreign_comment_id": foreign_comment.id,
            "template_id": template.id,
            "auditoria_orgao_id": auditoria_orgao.id,
            "vpd_orgao_id": vpd_orgao.id,
            "vpe_orgao_id": vpe_orgao.id,
            "orgao_root_id": orgao_root.id,
            "orgao_child_id": orgao_secretaria.id,
            "orgao_tipo_secretaria_id": secretaria_tipo.id if secretaria_tipo else 2,
            "orgao_tipo_nucleo_id": nucleo_tipo.id if nucleo_tipo else 11,
            "user_username": user.username,
            "user_password": TEST_PASSWORD,
            "admin_username": admin.username,
            "admin_password": TEST_PASSWORD,
        }

    yield seeded

    # Teardown do arquivo físico do anexo semeado (o smoke de delete pode tê-lo
    # removido; ignoramos a ausência) para garantir repetibilidade.
    try:
        os.remove(anexo_file_path)
    except OSError:
        pass


# Cada cliente autenticado cria seu PRÓPRIO test_client com cookie jar
# independente. Compartilhar o `client` único fazia o 2º login sobrescrever a
# sessão do 1º, mascarando os 403 esperados quando dois usuários distintos são
# pedidos no mesmo teste (P1b — defeito de fixture, produção está correta).
@pytest.fixture
def client_admin(app, seed_data):
    c = app.test_client()
    _login(c, seed_data["admin_id"])
    return c


@pytest.fixture
def client_user(app, seed_data):
    c = app.test_client()
    _login(c, seed_data["user_id"])
    return c


@pytest.fixture
def client_outsider(app, seed_data):
    c = app.test_client()
    _login(c, seed_data["outsider_id"])
    return c


@pytest.fixture
def client_editable(app, seed_data):
    c = app.test_client()
    _login(c, seed_data["editable_user_id"])
    return c


# Admin COMUM (is_admin sem is_super_admin) criado sob demanda, não no seed: um
# admin extra permanente mudaria a população de candidatos a responsável e a
# contagem de admins ativos vista por toda a suíte.
@pytest.fixture
def admin_comum(app, seed_data):
    with app.app_context():
        user = _create_user(
            "admin_comum", "Adm Secundario", is_admin=True, orgao_siglas=["Auditoria"]
        )
        db.session.commit()
        return {"id": user.id, "username": user.username}


@pytest.fixture
def client_admin_comum(app, admin_comum):
    c = app.test_client()
    _login(c, admin_comum["id"])
    return c
