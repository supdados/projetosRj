"""Migração e8b3c5d7f9a2: sobe, desce e sobe de novo sem perder o texto puro."""

import logging
from pathlib import Path

import pytest
from flask_migrate import downgrade, upgrade
from sqlalchemy import inspect, text
from sqlalchemy.pool import NullPool

from app import create_app
from models import db

_MIGRATIONS = str(Path(__file__).resolve().parents[1] / "migrations")
_ANTERIOR = "d4f7a2c9e1b5"
_NOVA = "e8b3c5d7f9a2"
_COLUNAS = {"observacao_doc", "observacao_doc_hash", "observacao_versao"}


@pytest.fixture
def loggers_intactos():
    """O ``fileConfig`` do ``migrations/env.py`` desliga os loggers já criados.

    Sem religá-los, testes seguintes do mesmo processo que conferem log falham.
    """
    registrados = logging.Logger.manager.loggerDict.values()
    ativos = [
        logger
        for logger in registrados
        if isinstance(logger, logging.Logger) and not logger.disabled
    ]
    yield
    for logger in ativos:
        logger.disabled = False


@pytest.fixture
def app_na_revisao_anterior(tmp_path, loggers_intactos):
    flask_app = create_app(
        {
            "TESTING": True,
            "SECRET_KEY": "test-secret-key",
            "SQLALCHEMY_DATABASE_URI": f"sqlite:///{tmp_path / 'observacao.sqlite'}",
            "SQLALCHEMY_ENGINE_OPTIONS": {"poolclass": NullPool},
            "SKIP_STARTUP_DB_INIT": True,
        }
    )
    with flask_app.app_context():
        upgrade(directory=_MIGRATIONS, revision=_ANTERIOR)
        with db.engine.begin() as conexao:
            conexao.execute(
                text(
                    "INSERT INTO project (titulo, status, observacao) "
                    "VALUES ('Antigo', 'Vigente', 'texto de antes')"
                )
            )
        yield flask_app
        db.session.remove()
        db.engine.dispose()


def _colunas_do_projeto() -> set[str]:
    return {coluna["name"] for coluna in inspect(db.engine).get_columns("project")}


def _observacao_antiga() -> tuple:
    with db.engine.connect() as conexao:
        return tuple(
            conexao.execute(
                text(
                    "SELECT observacao, observacao_doc, observacao_versao FROM project"
                )
            ).one()
        )


def test_sobe_desce_e_sobe_de_novo(app_na_revisao_anterior):
    upgrade(directory=_MIGRATIONS, revision=_NOVA)
    assert _COLUNAS <= _colunas_do_projeto()
    assert _observacao_antiga() == ("texto de antes", None, 0)
    indices = {i["name"] for i in inspect(db.engine).get_indexes("project_document")}
    assert indices == {
        "ix_project_document_project_id",
        "ix_project_document_deleted_at",
    }

    downgrade(directory=_MIGRATIONS, revision=_ANTERIOR)
    assert not _COLUNAS & _colunas_do_projeto()
    assert "project_document" not in inspect(db.engine).get_table_names()

    upgrade(directory=_MIGRATIONS, revision=_NOVA)
    assert _observacao_antiga() == ("texto de antes", None, 0)


def test_id_de_documento_nao_e_reaproveitado_no_sqlite(app_na_revisao_anterior):
    upgrade(directory=_MIGRATIONS, revision=_NOVA)
    with db.engine.connect() as conexao:
        ddl = conexao.execute(
            text("SELECT sql FROM sqlite_master WHERE name = 'project_document'")
        ).scalar()
    assert "AUTOINCREMENT" in ddl
