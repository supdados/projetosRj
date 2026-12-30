"""Documentos do projeto: disco, permissão de excluir, Desfazer e limpeza.

Nenhuma função faz ``commit``. As que apagam linhas devolvem os nomes dos arquivos
para a rota removê-los DEPOIS do commit (``remover_arquivos``): se a gravação
falha, nada some do disco.
"""

from __future__ import annotations

import datetime
import os

from flask import current_app
from sqlalchemy import delete, update
from sqlalchemy.orm import joinedload
from werkzeug.datastructures import FileStorage

from models import Project, ProjectDocument, User, db
from routes.shared import log_project_action
from services.attachment_files import guardar_arquivo_enviado, remove_stored_files
from services.authorization import (
    ADMIN_RANK,
    area_project_rank,
    user_can_edit_project,
)
from services.document_thumbnails import MINIATURA_MAX_BYTES, nome_da_miniatura
from time_utils import utc_now

#: Tempo em que o documento excluído ainda pode voltar pelo "Desfazer".
RETENCAO_DO_EXCLUIDO = datetime.timedelta(hours=1)


def pasta_dos_documentos() -> str:
    """Pasta dos arquivos, fora de ``static/``; criada na primeira vez."""
    raiz = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    pasta = os.path.join(raiz, "instance", "uploads", "projects")
    os.makedirs(pasta, exist_ok=True)
    return pasta


def caminho_do_arquivo(stored_filename: str) -> str:
    """Caminho no disco de um arquivo guardado (documento ou miniatura)."""
    return os.path.join(pasta_dos_documentos(), stored_filename)


def documentos_do_projeto(project: Project) -> list[ProjectDocument]:
    """Documentos não excluídos, do mais novo ao mais antigo."""
    return (
        ProjectDocument.query.options(joinedload(ProjectDocument.uploaded_by))
        .filter(
            ProjectDocument.project_id == project.id,
            ProjectDocument.deleted_at.is_(None),
        )
        .order_by(ProjectDocument.created_at.desc(), ProjectDocument.id.desc())
        .all()
    )


def pode_excluir_documento(user: User, documento: ProjectDocument) -> bool:
    """Quem edita o projeto e enviou o arquivo, ou um administrador.

    Projeto Finalizado é somente leitura para todos. Vale também para restaurar.
    """
    project = documento.project
    if project.status == "Finalizado" or not user_can_edit_project(user, project):
        return False
    if documento.uploaded_by_id == user.id:
        return True
    return area_project_rank(user, project) >= ADMIN_RANK


def guardar_documento(
    project: Project, arquivo: FileStorage, miniatura: FileStorage | None, user: User
) -> ProjectDocument:
    """Grava os arquivos no disco e devolve o documento ainda fora do banco.

    O arquivo já passou por ``erro_do_arquivo_enviado``. Levanta ``OSError`` se o
    disco falhar.
    """
    guardado = guardar_arquivo_enviado(arquivo, pasta_dos_documentos())
    return ProjectDocument(
        project_id=project.id,
        filename=guardado.filename,
        stored_filename=guardado.stored_filename,
        stored_thumbnail=guardar_miniatura(miniatura),
        size_bytes=guardado.size_bytes,
        uploaded_by_id=user.id,
    )


def registrar_documento(documento: ProjectDocument) -> None:
    """Põe no banco e no histórico um documento vindo de ``guardar_documento``."""
    db.session.add(documento)
    db.session.flush()
    _registrar_no_historico(documento, "add_documento", "Enviou")


def excluir_documento(documento: ProjectDocument, user: User) -> None:
    """Marca como excluído; o arquivo continua no disco para o "Desfazer"."""
    documento.deleted_at = utc_now()
    documento.deleted_by_id = user.id
    _registrar_no_historico(documento, "delete_documento", "Excluiu")


def restaurar_documento(documento: ProjectDocument) -> None:
    """Desfaz a exclusão com o mesmo id: as menções a ele voltam a valer."""
    documento.deleted_at = None
    documento.deleted_by_id = None
    _registrar_no_historico(documento, "restore_documento", "Restaurou")


def apagar_excluidos_de_vez(*, agora: datetime.datetime | None = None) -> list[str]:
    """Apaga as linhas excluídas há mais de uma hora; devolve os arquivos delas.

    Roda no envio e na exclusão, para qualquer projeto: dispensa tarefa agendada.
    """
    limite = (agora or utc_now()) - RETENCAO_DO_EXCLUIDO
    vencidos = (
        db.session.query(
            ProjectDocument.id,
            ProjectDocument.stored_filename,
            ProjectDocument.stored_thumbnail,
        )
        .filter(ProjectDocument.deleted_at < limite)
        .all()
    )
    arquivos: list[str] = []
    for documento_id, stored_filename, stored_thumbnail in vencidos:
        # A data de novo no WHERE: um "Desfazer" que entrou agora salva o arquivo.
        apagado = db.session.execute(
            delete(ProjectDocument)
            .where(
                ProjectDocument.id == documento_id, ProjectDocument.deleted_at < limite
            )
            .execution_options(synchronize_session=False)
        )
        if apagado.rowcount:
            arquivos += [nome for nome in (stored_filename, stored_thumbnail) if nome]
    return arquivos


def arquivos_do_documento(documento: ProjectDocument) -> list[str]:
    """Nomes no disco: o arquivo e, se houver, a miniatura."""
    nomes = (documento.stored_filename, documento.stored_thumbnail)
    return [nome for nome in nomes if nome]


def arquivos_do_projeto(project: Project) -> list[str]:
    """Todos os arquivos do projeto, inclusive de documentos já excluídos.

    Chamar ANTES de excluir o projeto e remover os arquivos depois do commit.
    """
    documentos = ProjectDocument.query.filter_by(project_id=project.id).all()
    return [
        nome for documento in documentos for nome in arquivos_do_documento(documento)
    ]


def remover_arquivos(nomes: list[str]) -> list[str]:
    """Tira do disco, depois do commit; devolve (e registra no log) os que falharam."""
    if not nomes:
        return []
    return remove_stored_files(
        nomes,
        upload_folder=pasta_dos_documentos(),
        logger=current_app.logger,
        event="project_document_cleanup_failed",
    )


def guardar_miniatura(miniatura: FileStorage | None) -> str | None:
    """Grava no disco a miniatura gerada no navegador; devolve o nome dela.

    Fora do esperado é ignorada (``None``), sem recusar o envio do documento.
    """
    if miniatura is None:
        return None
    conteudo = miniatura.stream.read(MINIATURA_MAX_BYTES + 1)
    nome = nome_da_miniatura(conteudo)
    if nome is None:
        return None
    try:
        with open(caminho_do_arquivo(nome), "wb") as destino:
            destino.write(conteudo)
    except OSError:
        current_app.logger.warning(
            "Falha ao gravar miniatura de documento",
            extra={"event": "project_document_thumbnail_failed"},
            exc_info=True,
        )
        remover_arquivos([nome])
        return None
    return nome


def por_miniatura_que_falta(documento_id: int, nome: str) -> bool:
    """Liga a miniatura a um documento que não tem; nunca troca a que já existe.

    A condição vai no ``WHERE``: de dois pedidos ao mesmo tempo, só o primeiro vale.
    """
    resultado = db.session.execute(
        update(ProjectDocument)
        .where(
            ProjectDocument.id == documento_id,
            ProjectDocument.stored_thumbnail.is_(None),
            ProjectDocument.deleted_at.is_(None),
        )
        .values(stored_thumbnail=nome)
        .execution_options(synchronize_session=False)
    )
    return bool(resultado.rowcount)


def _registrar_no_historico(
    documento: ProjectDocument, action_type: str, verbo: str
) -> None:
    log_project_action(
        project_id=documento.project_id,
        action_type=action_type,
        description=f'{verbo} o documento "{documento.filename}"',
    )
