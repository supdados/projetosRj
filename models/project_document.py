"""Documentos do projeto: metadados; o arquivo fica em ``instance/uploads/projects``."""

from time_utils import utc_now

from .base import db


class ProjectDocument(db.Model):
    """Arquivo enviado a um projeto. ``deleted_at`` preenchido = excluído, com Desfazer.

    O tipo servido sai da extensão, nunca do que o navegador declarou: por isso não
    há ``content_type``.
    """

    __tablename__ = "project_document"
    # No SQLite o id de um documento apagado seria reaproveitado, e uma menção
    # antiga na Observação passaria a apontar para outro arquivo.
    __table_args__ = {"sqlite_autoincrement": True}

    id = db.Column(db.Integer, primary_key=True)
    project_id = db.Column(
        db.Integer, db.ForeignKey("project.id"), nullable=False, index=True
    )
    filename = db.Column(db.String(255), nullable=False)
    stored_filename = db.Column(db.String(255), nullable=False)
    stored_thumbnail = db.Column(db.String(255), nullable=True)
    size_bytes = db.Column(db.Integer, nullable=False)
    uploaded_by_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    created_at = db.Column(db.DateTime, default=utc_now, nullable=False)
    deleted_at = db.Column(db.DateTime, nullable=True, index=True)
    deleted_by_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=True)

    project = db.relationship("Project", back_populates="documentos")
    uploaded_by = db.relationship("User", foreign_keys=[uploaded_by_id])
    deleted_by = db.relationship("User", foreign_keys=[deleted_by_id])

    def __repr__(self) -> str:
        return f"<ProjectDocument {self.filename!r} (project {self.project_id})>"
