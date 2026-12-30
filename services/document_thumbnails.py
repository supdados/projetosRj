"""Miniaturas dos documentos: conferidas aqui, geradas no navegador.

O servidor não tem biblioteca de imagem: lê só o cabeçalho do JPEG. As medidas vão no
nome do arquivo (``<uuid>-300x424.jpg``), porque a tela reserva o espaço da miniatura
antes de baixá-la e a lista não pode abrir um arquivo por documento.
"""

from __future__ import annotations

import re
import uuid

MINIATURA_MAX_BYTES = 60 * 1024
_LADO_MAXIMO = 1024
_ASSINATURA_JPEG = b"\xff\xd8\xff"
# SOF0 a SOF15, menos DHT (C4), JPG (C8) e DAC (CC): os blocos que trazem as medidas.
_BLOCOS_COM_MEDIDAS = frozenset(range(0xC0, 0xD0)) - {0xC4, 0xC8, 0xCC}
_MEDIDAS_NO_NOME = re.compile(r"-(\d{1,4})x(\d{1,4})\.jpg$")

Medidas = tuple[int, int]


def medidas_do_jpeg(conteudo: bytes) -> Medidas | None:
    """Largura e altura escritas no cabeçalho, ou ``None`` se não for um JPEG inteiro.

    Exemplo: ``medidas_do_jpeg(open("foto.jpg", "rb").read()) == (300, 424)``.
    """
    if not conteudo.startswith(_ASSINATURA_JPEG):
        return None
    posicao = 2
    while posicao + 9 <= len(conteudo) and conteudo[posicao] == 0xFF:
        bloco = conteudo[posicao + 1]
        if bloco in _BLOCOS_COM_MEDIDAS:
            altura = int.from_bytes(conteudo[posicao + 5 : posicao + 7], "big")
            largura = int.from_bytes(conteudo[posicao + 7 : posicao + 9], "big")
            return largura, altura
        tamanho = int.from_bytes(conteudo[posicao + 2 : posicao + 4], "big")
        posicao += 2 + max(tamanho, 2)
    return None


def nome_da_miniatura(conteudo: bytes) -> str | None:
    """Nome aleatório para guardar a miniatura, ou ``None`` se ela não serve.

    Serve o JPEG de até 60 KB e até 1024 px de lado.
    """
    if len(conteudo) > MINIATURA_MAX_BYTES:
        return None
    medidas = medidas_do_jpeg(conteudo)
    if medidas is None or not all(0 < lado <= _LADO_MAXIMO for lado in medidas):
        return None
    return f"{uuid.uuid4()}-{medidas[0]}x{medidas[1]}.jpg"


def medidas_pelo_nome(stored_thumbnail: str | None) -> Medidas | None:
    """Medidas de uma miniatura guardada; ``None`` nas antigas, sem medidas no nome.

    Exemplo: ``medidas_pelo_nome("ab-300x424.jpg") == (300, 424)``.
    """
    achado = _MEDIDAS_NO_NOME.search(stored_thumbnail or "")
    return (int(achado[1]), int(achado[2])) if achado else None
