"""Endpoints dos DOCUMENTOS do projeto.

    - ``POST /api/projetos/<id>/documentos``     — envia um arquivo (multipart).
    - ``GET  /api/documentos/<id>``              — abre; ``?baixar=1`` baixa.
    - ``GET  /api/documentos/<id>/miniatura``    — miniatura da primeira página.
    - ``POST /api/documentos/<id>/miniatura``    — põe a miniatura que falta.
    - ``POST /api/documentos/<id>/delete``       — exclui, com volta por 1 hora.
    - ``POST /api/documentos/<id>/restaurar``    — o "Desfazer".

A lista vem em ``GET /api/projetos/<id>/detalhe``. Ver exige ver o projeto; enviar
exige editar; excluir e restaurar, ter enviado o arquivo ou ser administrador.
Documento excluído responde 404 em tudo, menos em ``restaurar``. ``stored_filename``
nunca sai no payload. Regras em ``services/project_documents.py``.
"""

from __future__ import annotations

import os
from typing import TypedDict

from flask import Response, g, request, send_file, url_for
from sqlalchemy.orm.exc import StaleDataError

from models import Project, ProjectDocument, User, db
from services.attachment_files import erro_do_arquivo_enviado, extension_of
from services.authorization import PAPEL_LEITOR, require_project_rank
from services.document_thumbnails import medidas_pelo_nome
from services.project_documents import (
    apagar_excluidos_de_vez,
    arquivos_do_documento,
    caminho_do_arquivo,
    documentos_do_projeto,
    excluir_documento,
    guardar_documento,
    guardar_miniatura,
    pode_excluir_documento,
    por_miniatura_que_falta,
    registrar_documento,
    remover_arquivos,
    restaurar_documento,
)
from time_utils import iso_utc

from ..blueprint import main_bp
from .envelope import fail, fail_internal, fail_not_found, ok
from .negotiation import api_login_required
from .project_edit_gate import negar_edicao_do_projeto
from .serializers import _author_display_name

_ApiResponse = Response | tuple[Response, int]

_SOMENTE_QUEM_ENVIOU = (
    "Somente quem enviou o documento ou um administrador pode excluí-lo."
)
# Tipos que o navegador mostra; os demais aceitos (Office) vão sempre como anexo.
_TIPO_NA_TELA = {
    "png": "image/png",
    "jpg": "image/jpeg",
    "jpeg": "image/jpeg",
    "gif": "image/gif",
    "webp": "image/webp",
    "pdf": "application/pdf",
    # O Flask acrescenta "; charset=utf-8" a todo text/*; ``_declarar_codificacao`` corrige.
    "txt": "text/plain",
}


class DocumentoDoProjeto(TypedDict):
    """Documento como a SPA recebe."""

    id: int
    nome: str
    tamanho: int
    enviado_por: str
    enviado_por_mim: bool
    enviado_em: str
    url: str
    url_miniatura: str | None
    medidas_da_miniatura: tuple[int, int] | None
    pode_excluir: bool


def _serializar(documento: ProjectDocument, user: User) -> DocumentoDoProjeto:
    return {
        "id": documento.id,
        "nome": documento.filename,
        "tamanho": documento.size_bytes,
        "enviado_por": _author_display_name(documento.uploaded_by),
        "enviado_por_mim": documento.uploaded_by_id == user.id,
        "enviado_em": iso_utc(documento.created_at),
        "url": url_for("main.api_documento_abrir", documento_id=documento.id),
        "url_miniatura": (
            url_for("main.api_documento_miniatura", documento_id=documento.id)
            if documento.stored_thumbnail
            else None
        ),
        "medidas_da_miniatura": medidas_pelo_nome(documento.stored_thumbnail),
        "pode_excluir": pode_excluir_documento(user, documento),
    }


def serializar_documentos(project: Project, user: User) -> list[DocumentoDoProjeto]:
    """Documentos do projeto para a SPA, do mais novo ao mais antigo."""
    return [
        _serializar(documento, user) for documento in documentos_do_projeto(project)
    ]


def _resposta_com_documento(documento: ProjectDocument) -> Response:
    return ok(
        {
            "documento": _serializar(documento, g.user),
            "documentos": serializar_documentos(documento.project, g.user),
        }
    )


@main_bp.route("/api/projetos/<int:project_id>/documentos", methods=["POST"])
@api_login_required
def api_projeto_documento_enviar(project_id: int) -> _ApiResponse:
    """Envia UM arquivo (multipart: ``file`` e, opcional, ``miniatura`` JPEG).

    Returns:
        ``ok({documento, documentos})`` (200); 422 arquivo recusado ou projeto
        Finalizado; 413 acima do limite; 403 leitor; 404; 401.
    """
    project = db.session.get(Project, project_id)
    negado = negar_edicao_do_projeto(project)
    if negado:
        return negado
    arquivo = request.files.get("file")
    erro = erro_do_arquivo_enviado(arquivo)
    if erro:
        return fail(erro, status=422, code="validation")

    try:
        documento = guardar_documento(
            project, arquivo, request.files.get("miniatura"), g.user
        )
    except OSError as exc:
        return fail_internal(
            exc,
            "api_projeto_documento_enviar",
            public_message="Erro ao salvar o arquivo.",
        )
    novos = arquivos_do_documento(documento)
    try:
        vencidos = apagar_excluidos_de_vez()
        registrar_documento(documento)
        db.session.commit()
    except Exception as exc:
        db.session.rollback()
        remover_arquivos(novos)
        return fail_internal(
            exc,
            "api_projeto_documento_enviar",
            public_message="Erro ao salvar o documento.",
        )
    remover_arquivos(vencidos)
    return _resposta_com_documento(documento)


def _carregar_para_leitura(
    documento_id: int,
) -> tuple[ProjectDocument | None, tuple[Response, int] | None]:
    """Documento visível, ou o 404 único de inexistente, excluído e invisível."""
    documento = db.session.get(ProjectDocument, documento_id)
    if documento is None or documento.deleted_at is not None:
        return None, fail_not_found()
    negado = require_project_rank(documento.project, PAPEL_LEITOR)
    return (None, negado) if negado else (documento, None)


def _enviar_do_disco(
    stored_filename: str, mimetype: str | None, nome: str, *, baixar: bool
) -> _ApiResponse:
    caminho = caminho_do_arquivo(stored_filename)
    if not os.path.exists(caminho):
        return fail("Arquivo não encontrado.", status=404, code="not_found")
    return send_file(
        caminho, mimetype=mimetype, download_name=nome, as_attachment=baixar
    )


@main_bp.route("/api/documentos/<int:documento_id>", methods=["GET"])
@api_login_required
def api_documento_abrir(documento_id: int) -> _ApiResponse:
    """Entrega o arquivo (binário, sem envelope) a quem vê o projeto.

    Imagem, PDF e TXT abrem na tela; Office e ``?baixar=1`` vão como anexo.
    """
    documento, negado = _carregar_para_leitura(documento_id)
    if negado:
        return negado
    mimetype = _TIPO_NA_TELA.get(extension_of(documento.filename))
    baixar = mimetype is None or request.args.get("baixar") == "1"
    # A prévia do PDF é um iframe do próprio sistema (app.py::set_security_headers).
    g.permite_moldura_propria = mimetype == "application/pdf" and not baixar
    resposta = _enviar_do_disco(
        documento.stored_filename, mimetype, documento.filename, baixar=baixar
    )
    if mimetype == "text/plain" and isinstance(resposta, Response):
        _declarar_codificacao(resposta, documento.stored_filename)
    return resposta


def _declarar_codificacao(resposta: Response, stored_filename: str) -> None:
    """TXT antigo do Windows não é UTF-8: lido como tal, os acentos viram "\ufffd"."""
    with open(caminho_do_arquivo(stored_filename), "rb") as arquivo:
        conteudo = arquivo.read()
    try:
        conteudo.decode("utf-8")
    except UnicodeDecodeError:
        resposta.headers["Content-Type"] = "text/plain; charset=windows-1252"


@main_bp.route("/api/documentos/<int:documento_id>/miniatura", methods=["GET"])
@api_login_required
def api_documento_miniatura(documento_id: int) -> _ApiResponse:
    """Entrega a miniatura JPEG; 404 quando o documento não tem uma."""
    documento, negado = _carregar_para_leitura(documento_id)
    if negado:
        return negado
    if not documento.stored_thumbnail:
        return fail_not_found()
    return _enviar_do_disco(
        documento.stored_thumbnail, "image/jpeg", "miniatura.jpg", baixar=False
    )


def _negar_exclusao(documento: ProjectDocument) -> tuple[Response, int] | None:
    negado = negar_edicao_do_projeto(documento.project)
    if negado:
        return negado
    if not pode_excluir_documento(g.user, documento):
        return fail(_SOMENTE_QUEM_ENVIOU, status=403, code="forbidden")
    return None


@main_bp.route("/api/documentos/<int:documento_id>/miniatura", methods=["POST"])
@api_login_required
def api_documento_miniatura_enviar(documento_id: int) -> _ApiResponse:
    """Põe a miniatura (multipart: ``miniatura``) num documento que ainda não tem.

    Ela vem do navegador, e o servidor não sabe se corresponde ao arquivo. Por isso só
    quem pode excluir o documento a envia, e a que já existe nunca é trocada: ninguém
    disfarça o arquivo de outra pessoa.

    Returns:
        ``ok({documento, documentos})`` (200), com a miniatura que ficou valendo; 422
        miniatura recusada ou projeto Finalizado; 403; 404; 401.
    """
    documento, negado = _carregar_para_leitura(documento_id)
    negado = negado or _negar_exclusao(documento)
    if negado:
        return negado
    if documento.stored_thumbnail:
        return _resposta_com_documento(documento)
    nome = guardar_miniatura(request.files.get("miniatura"))
    if nome is None:
        return fail("Miniatura inválida.", status=422, code="validation")
    try:
        gravada = por_miniatura_que_falta(documento_id, nome)
        db.session.commit()
    except Exception as exc:
        db.session.rollback()
        remover_arquivos([nome])
        return fail_internal(
            exc,
            "api_documento_miniatura_enviar",
            public_message="Erro ao salvar a miniatura.",
        )
    if not gravada:
        remover_arquivos([nome])
    db.session.refresh(documento)
    return _resposta_com_documento(documento)


@main_bp.route("/api/documentos/<int:documento_id>/delete", methods=["POST"])
@api_login_required
def api_documento_excluir(documento_id: int) -> _ApiResponse:
    """Exclui o documento; ``restaurar`` desfaz enquanto ele não some de vez.

    Returns:
        ``ok({documento_id, documentos})`` (200); 403 quem não enviou nem é
        administrador; 422 projeto Finalizado; 404; 401.
    """
    documento, negado = _carregar_para_leitura(documento_id)
    negado = negado or _negar_exclusao(documento)
    if negado:
        return negado
    project = documento.project
    try:
        vencidos = apagar_excluidos_de_vez()
        excluir_documento(documento, g.user)
        db.session.commit()
    except Exception as exc:
        db.session.rollback()
        return fail_internal(
            exc,
            "api_documento_excluir",
            public_message="Erro ao excluir o documento.",
        )
    remover_arquivos(vencidos)
    return ok(
        {
            "documento_id": documento_id,
            "documentos": serializar_documentos(project, g.user),
        }
    )


@main_bp.route("/api/documentos/<int:documento_id>/restaurar", methods=["POST"])
@api_login_required
def api_documento_restaurar(documento_id: int) -> _ApiResponse:
    """Desfaz a exclusão, com o mesmo id. Documento não excluído fica como está.

    Returns:
        ``ok({documento, documentos})`` (200); 404 se já foi apagado de vez; 403 e
        422 como na exclusão; 401.
    """
    documento = db.session.get(ProjectDocument, documento_id)
    if documento is None:
        return fail_not_found()
    negado = _negar_exclusao(documento)
    if negado:
        return negado
    if documento.deleted_at is None:
        return _resposta_com_documento(documento)
    try:
        restaurar_documento(documento)
        db.session.commit()
    except StaleDataError:
        # A limpeza de outro pedido apagou a linha entre a leitura e a gravação.
        db.session.rollback()
        return fail_not_found()
    except Exception as exc:
        db.session.rollback()
        return fail_internal(
            exc,
            "api_documento_restaurar",
            public_message="Erro ao restaurar o documento.",
        )
    return _resposta_com_documento(documento)
