"""observação formatada e documentos do projeto

Revision ID: e8b3c5d7f9a2
Revises: d4f7a2c9e1b5
Create Date: 2026-12-29 15:00:00.000000

- ``project.observacao_doc`` / ``observacao_doc_hash`` / ``observacao_versao``: o
  documento formatado, o hash do texto puro que ele gerou e a versão conferida a
  cada gravação. ``project.observacao`` não muda e nenhuma observação antiga é
  migrada: ela vira documento quando alguém a edita.
- ``project_document``: arquivos enviados ao projeto.

Guardas de existência em cada objeto: reexecutar é no-op.

Downgrade apaga a tabela e as três colunas. O texto puro da observação fica;
perdem-se a formatação, os registros dos documentos e o vínculo deles com os
arquivos. Os arquivos em ``instance/uploads/projects`` não são tocados.
"""

import sqlalchemy as sa
from alembic import op

revision = "e8b3c5d7f9a2"
down_revision = "d4f7a2c9e1b5"
branch_labels = None
depends_on = None

_PROJETO = "project"
_DOCUMENTO = "project_document"
_INDICES = {
    "ix_project_document_project_id": "project_id",
    "ix_project_document_deleted_at": "deleted_at",
}


def _colunas_novas() -> list[sa.Column]:
    return [
        sa.Column("observacao_doc", sa.Text(), nullable=True),
        sa.Column("observacao_doc_hash", sa.String(length=64), nullable=True),
        sa.Column(
            "observacao_versao", sa.Integer(), nullable=False, server_default="0"
        ),
    ]


def _tabelas() -> set[str]:
    return set(sa.inspect(op.get_bind()).get_table_names())


def _colunas_do_projeto() -> set[str]:
    inspector = sa.inspect(op.get_bind())
    return {coluna["name"] for coluna in inspector.get_columns(_PROJETO)}


def _indices_do_documento() -> set[str]:
    inspector = sa.inspect(op.get_bind())
    return {indice["name"] for indice in inspector.get_indexes(_DOCUMENTO)}


def _adicionar_colunas() -> None:
    existentes = _colunas_do_projeto()
    for coluna in _colunas_novas():
        if coluna.name not in existentes:
            op.add_column(_PROJETO, coluna)


def _criar_documento() -> None:
    if _DOCUMENTO in _tabelas():
        return
    op.create_table(
        _DOCUMENTO,
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("filename", sa.String(length=255), nullable=False),
        sa.Column("stored_filename", sa.String(length=255), nullable=False),
        sa.Column("stored_thumbnail", sa.String(length=255), nullable=True),
        sa.Column("size_bytes", sa.Integer(), nullable=False),
        sa.Column("uploaded_by_id", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("deleted_at", sa.DateTime(), nullable=True),
        sa.Column("deleted_by_id", sa.Integer(), nullable=True),
        sa.ForeignKeyConstraint(["project_id"], [f"{_PROJETO}.id"]),
        sa.ForeignKeyConstraint(["uploaded_by_id"], ["user.id"]),
        sa.ForeignKeyConstraint(["deleted_by_id"], ["user.id"]),
        sa.PrimaryKeyConstraint("id"),
        # Id de documento apagado não pode voltar: menções antigas apontam para ele.
        sqlite_autoincrement=True,
    )


def _criar_indices() -> None:
    existentes = _indices_do_documento()
    for nome, coluna in _INDICES.items():
        if nome not in existentes:
            op.create_index(nome, _DOCUMENTO, [coluna])


def upgrade() -> None:
    _adicionar_colunas()
    _criar_documento()
    _criar_indices()


def downgrade() -> None:
    if _DOCUMENTO in _tabelas():
        op.drop_table(_DOCUMENTO)
    existentes = _colunas_do_projeto()
    for coluna in reversed(_colunas_novas()):
        if coluna.name in existentes:
            op.drop_column(_PROJETO, coluna.name)
