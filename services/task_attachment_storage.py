"""Limpeza de arquivos de anexos após persistir a remoção dos seus registros."""

from collections.abc import Iterable
from logging import Logger
from pathlib import Path

from services.attachment_files import remove_stored_files


def remove_task_attachment_files(
    stored_filenames: Iterable[str], *, upload_folder: str | Path, logger: Logger
) -> list[str]:
    """Remove arquivos após commit; devolve e registra os nomes que exigem retry.

    Ex.: ``remove_task_attachment_files(names, upload_folder=folder, logger=log)``.
    Arquivo já ausente é sucesso. O caller nunca chama antes de um commit válido.
    """
    return remove_stored_files(
        stored_filenames,
        upload_folder=Path(upload_folder),
        logger=logger,
        event="task_attachment_cleanup_failed",
    )
