"""Arquivos enviados pelas pessoas: tipos aceitos, conferência, disco e limpeza.

Parte comum entre os anexos de tarefa e os documentos do projeto. O nome no disco
é sempre um UUID; o nome original só existe no banco.
"""

from __future__ import annotations

import os
import uuid
from collections.abc import Iterable
from dataclasses import dataclass
from logging import Logger
from pathlib import Path

from werkzeug.datastructures import FileStorage

ALLOWED_EXTENSIONS = {
    "png",
    "jpg",
    "jpeg",
    "gif",
    "webp",
    "pdf",
    "doc",
    "docx",
    "xls",
    "xlsx",
    "txt",
}
FILENAME_MAX_LENGTH = 255  # limite das colunas VARCHAR(255)

# Assinaturas (magic bytes) nos primeiros bytes do arquivo. Office moderno (docx/xlsx)
# é container ZIP (PK\x03\x04); Office legado (doc/xls) usa OLE2 (D0 CF 11 E0).
# TXT não tem assinatura determinística — validado por ausência de bytes NUL.
_MAGIC_SIGNATURES = {
    "png": [b"\x89PNG\r\n\x1a\n"],
    "jpg": [b"\xff\xd8\xff"],
    "jpeg": [b"\xff\xd8\xff"],
    "gif": [b"GIF87a", b"GIF89a"],
    "webp": [b"RIFF"],  # complementar: verifica 'WEBP' no offset 8
    "pdf": [b"%PDF-"],
    "docx": [b"PK\x03\x04"],
    "xlsx": [b"PK\x03\x04"],
    "doc": [b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"],
    "xls": [b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"],
}


@dataclass(frozen=True)
class ArquivoGuardado:
    """Arquivo já no disco: nome original, nome aleatório e tamanho em bytes."""

    filename: str
    stored_filename: str
    size_bytes: int


def allowed_attachment(filename: str) -> bool:
    """True para extensão aceita. Exemplo: ``allowed_attachment("ata.PDF")``."""
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS


def extension_of(filename: str) -> str:
    """Extensão em minúsculas, sem o ponto. Exemplo: ``extension_of("a.PDF") == "pdf"``."""
    return filename.rsplit(".", 1)[1].lower() if "." in filename else ""


def file_content_matches_extension(file_storage: FileStorage, extension: str) -> bool:
    """Lê os primeiros 16 bytes e valida contra a assinatura esperada da extensão.

    Retorna True para `txt` se o conteúdo não tiver NUL bytes (heurística simples
    para evitar que binários sejam enviados com extensão .txt).
    """
    extension = (extension or "").lower()
    try:
        head = file_storage.stream.read(16)
    except Exception:
        return False
    finally:
        try:
            file_storage.stream.seek(0)
        except Exception:
            pass

    if not head:
        return False

    if extension == "txt":
        return b"\x00" not in head

    signatures = _MAGIC_SIGNATURES.get(extension)
    if not signatures:
        return False

    if extension == "webp":
        return head.startswith(b"RIFF") and len(head) >= 12 and head[8:12] == b"WEBP"

    return any(head.startswith(sig) for sig in signatures)


def erro_do_arquivo_enviado(file: FileStorage | None) -> str | None:
    """Mensagem de recusa do arquivo do formulário, ou ``None`` se ele serve.

    Exemplo: ``erro_do_arquivo_enviado(request.files.get("file"))``.
    """
    if file is None:
        return "Nenhum arquivo enviado."
    if not file or not file.filename:
        return "Arquivo inválido."
    if not allowed_attachment(file.filename):
        return "Tipo de arquivo não permitido."
    if not file_content_matches_extension(file, extension_of(file.filename)):
        return "Conteúdo do arquivo não corresponde à extensão informada."
    return None


def guardar_arquivo_enviado(file: FileStorage, pasta: str | Path) -> ArquivoGuardado:
    """Grava em ``pasta`` com nome aleatório um arquivo já conferido.

    Exemplo: ``guardar_arquivo_enviado(arquivo, "/tmp/x").stored_filename``.
    Falha de disco levanta ``OSError`` sem deixar arquivo pela metade.
    """
    original = file.filename or ""
    guardado = f"{uuid.uuid4()}.{extension_of(original)}"
    caminho = Path(pasta) / guardado
    try:
        file.save(caminho)
        tamanho = os.path.getsize(caminho)
    except OSError:
        caminho.unlink(missing_ok=True)
        raise
    return ArquivoGuardado(_nome_que_cabe(original), guardado, tamanho)


def _nome_que_cabe(filename: str) -> str:
    """Corta o nome antes da extensão: sem ela o arquivo baixado não abriria.

    Caractere de controle sai: ele quebraria o cabeçalho do download.
    """
    filename = "".join(c for c in filename if c >= " " and c != "\x7f")
    if len(filename) <= FILENAME_MAX_LENGTH:
        return filename
    sufixo = f".{extension_of(filename)}"
    return filename[: FILENAME_MAX_LENGTH - len(sufixo)] + sufixo


def remove_stored_files(
    nomes: Iterable[str], *, upload_folder: str | Path, logger: Logger, event: str
) -> list[str]:
    """Remove arquivos após commit; devolve e registra os nomes que exigem retry.

    Exemplo: ``remove_stored_files(nomes, upload_folder=pasta, logger=log, event="x")``.
    Arquivo já ausente é sucesso. O caller nunca chama antes de um commit válido.
    """
    # ``Path`` recebido é usado como veio: quem chama pode injetar uma subclasse.
    pasta = upload_folder if isinstance(upload_folder, Path) else Path(upload_folder)
    failed: list[str] = []
    for filename in dict.fromkeys(nomes):
        try:
            if (
                not filename
                or Path(filename).name != filename
                or filename in {".", ".."}
            ):
                raise ValueError(
                    f"Nome de anexo inválido: {filename!r}; esperado nome simples sem diretório."
                )
            (pasta / filename).unlink(missing_ok=True)
        except (OSError, ValueError):
            failed.append(filename)
            logger.exception(
                "Falha ao remover arquivo de anexo",
                extra={
                    "event": event,
                    "stored_filename": filename,
                    "upload_folder": str(upload_folder),
                },
            )
    return failed
