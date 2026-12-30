"""Arquivos que só o dono do serviço lê, escritos por vários processos ao mesmo tempo."""

from __future__ import annotations

import fcntl
import os
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path


def pasta_privada(pasta: Path) -> Path:
    """Cria a pasta com 0700, se faltar."""
    pasta.mkdir(mode=0o700, parents=True, exist_ok=True)
    return pasta


def _gravar(arquivo: Path, dados: bytes, modo: int) -> None:
    descritor = os.open(arquivo, os.O_WRONLY | os.O_CREAT | modo, 0o600)
    with os.fdopen(descritor, "wb") as saida:
        saida.write(dados)


def acrescentar(arquivo: Path, dados: bytes) -> None:
    """Escreve no fim do arquivo, criado com 0600."""
    _gravar(arquivo, dados, os.O_APPEND)


def substituir(arquivo: Path, dados: bytes) -> None:
    """Troca o conteúdo inteiro, com 0600."""
    _gravar(arquivo, dados, os.O_TRUNC)


@contextmanager
def trava(pasta: Path) -> Iterator[None]:
    """Um de cada vez nesta pasta, entre threads e entre workers do gunicorn.

    Por arquivo, e não ``threading.Lock``: dois pedaços da mesma fala podem cair em
    workers diferentes.
    """
    descritor = os.open(pasta / ".trava", os.O_WRONLY | os.O_CREAT, 0o600)
    try:
        fcntl.flock(descritor, fcntl.LOCK_EX)
        yield
    finally:
        os.close(descritor)
