"""Documento da Observação do projeto: validação, texto puro e limite de tamanho.

A tela escreve num editor e manda o documento (JSON do Tiptap). Aqui ele é
percorrido e REMONTADO: só passam nós, marcas e atributos conhecidos, e cor é
nome de uma lista fechada, nunca estilo. Nada de HTML entra ou sai.

O texto puro que alimenta busca, CSV e telas antigas é derivado do documento por
``texto_da_observacao``; o caminho inverso (observação antiga vira documento só
na leitura) é ``texto_para_documento``. Funções puras: sem banco e sem request.

Exemplo:
    >>> doc = validar_documento({"type": "doc", "content": [
    ...     {"type": "paragraph", "content": [{"type": "text", "text": "Oi"}]}]})
    >>> texto_da_observacao(doc)
    'Oi'
"""

from __future__ import annotations

import json
import re
from collections.abc import Callable, Iterator
from typing import NotRequired, TypedDict

#: Cabe no ``TEXT`` do MySQL (65.535 bytes) e no ``fetch`` com ``keepalive`` (64 KiB).
LIMITE_BYTES = 60_000
NIVEIS_MAXIMOS = 40
NOME_DA_MENCAO_MAX = 300
ID_DA_MENCAO_MAX = 510
#: Os mesmos do editor (``$lib/observacao/tabela.ts``).
LINHAS_DA_TABELA_MAX = 200
COLUNAS_DA_TABELA_MAX = 20

MENSAGEM_NAO_RECONHECIDO = "A observação tem um conteúdo que o sistema não reconhece."
MENSAGEM_GRANDE_DEMAIS = (
    "A observação passou do tamanho máximo. Reduza o texto para salvar."
)
MENSAGEM_TABELA_GRANDE = (
    f"A tabela pode ter até {LINHAS_DA_TABELA_MAX} linhas"
    f" e {COLUNAS_DA_TABELA_MAX} colunas."
)

_CORES_DA_MARCA: dict[str, frozenset[str]] = {
    "corTexto": frozenset({"vermelho", "laranja", "verde", "azul"}),
    "marcaTexto": frozenset({"amarelo", "verde", "azul", "rosa"}),
}
_MARCAS_SIMPLES = frozenset({"bold", "italic"})
_CELULAS = frozenset({"tableHeader", "tableCell"})

_NUMERO = "[1-9][0-9]{0,9}"
# Só formato e tamanho: se o item existe, e se quem lê pode vê-lo, é resolvido na
# tela contra o detalhe do projeto, que já saiu filtrado para aquela pessoa.
_FORMATO_DO_ID: dict[str, re.Pattern[str]] = {
    "sei": re.compile(r"\S(?:.{0,48}\S)?"),
    "documento": re.compile(_NUMERO),
    "etapa": re.compile(_NUMERO),
    "tarefa": re.compile(_NUMERO),
    "link": re.compile(
        r"github|documentacao|produto|url:https?://.+", re.IGNORECASE | re.DOTALL
    ),
    "data": re.compile(rf"(?:inicio|fim)(?:-{_NUMERO})?"),
    "area": re.compile(rf"area|orgao|area:{_NUMERO}|nome:.{{1,300}}"),
}


class MarcaDoTexto(TypedDict):
    type: str
    attrs: NotRequired[dict[str, str]]


class NoDoDocumento(TypedDict):
    type: str
    attrs: NotRequired[dict[str, object]]
    content: NotRequired[list["NoDoDocumento"]]
    marks: NotRequired[list[MarcaDoTexto]]
    text: NotRequired[str]


class DocumentoInvalido(ValueError):
    """Documento recusado; a mensagem já é a que a tela mostra."""


def validar_documento(bruto: object) -> NoDoDocumento | None:
    """Devolve o documento canônico, ou ``None`` quando ele está vazio.

    Atributo a mais é descartado; nó, marca, cor, tipo de menção ou aninhamento
    fora do esquema levanta ``DocumentoInvalido``.

    Exemplo: ``validar_documento({"type": "doc", "content": []})`` devolve ``None``.
    """
    if bruto is None:
        return None
    _conferir_niveis(bruto)
    if _tipo(bruto) != "doc":
        raise DocumentoInvalido(MENSAGEM_NAO_RECONHECIDO)
    filhos = _filhos(bruto)
    if len(filhos) == 1 and _tipo(filhos[0]) == "colunas":
        conteudo = [_colunas(filhos[0])]
    else:
        conteudo = [_bloco_ou_tabela(filho) for filho in filhos]
    doc: NoDoDocumento = {"type": "doc", "content": conteudo}
    return None if _sem_conteudo(doc) else doc


def serializar_documento(doc: NoDoDocumento) -> str:
    """JSON compacto do documento; acima de ``LIMITE_BYTES`` levanta erro."""
    serializado = compactar_documento(doc)
    if len(serializado.encode("utf-8")) > LIMITE_BYTES:
        raise DocumentoInvalido(MENSAGEM_GRANDE_DEMAIS)
    return serializado


def compactar_documento(doc: NoDoDocumento) -> str:
    """Mesma forma de ``serializar_documento``, sem o limite (serve para comparar)."""
    return json.dumps(doc, ensure_ascii=False, separators=(",", ":"))


def texto_da_observacao(doc: NoDoDocumento) -> str:
    """Texto puro e legível do documento.

    Exemplo: uma lista de caixinhas vira ``"[x] Feito\\n[ ] Falta"``.
    """
    linhas = [linha for bloco in _blocos_em_ordem(doc) for linha in _linhas(bloco)]
    return "\n".join(linhas).rstrip()


def texto_para_documento(texto: str | None) -> NoDoDocumento | None:
    """Observação antiga como documento: um parágrafo por linha, sem interpretar.

    Exemplo: ``texto_para_documento("a\\n\\nb")`` tem três parágrafos, o do meio vazio.
    """
    limpo = _limpar(texto or "").replace("\r\n", "\n").replace("\r", "\n")
    if not limpo.strip():
        return None
    return {
        "type": "doc",
        "content": [_paragrafo_da_linha(linha) for linha in limpo.split("\n")],
    }


# ── Validação ────────────────────────────────────────────────────────────────


def _conferir_niveis(bruto: object) -> None:
    """Percorre sem recursão, para um JSON fundo demais não derrubar o processo."""
    pilha: list[tuple[object, int]] = [(bruto, 1)]
    while pilha:
        valor, nivel = pilha.pop()
        if isinstance(valor, dict):
            filhos = list(valor.values())
        elif isinstance(valor, list):
            filhos = valor
        else:
            continue
        if nivel > NIVEIS_MAXIMOS:
            raise DocumentoInvalido(MENSAGEM_NAO_RECONHECIDO)
        pilha.extend((filho, nivel + 1) for filho in filhos)


def _tipo(bruto: object) -> str:
    tipo = bruto.get("type") if isinstance(bruto, dict) else None
    if not isinstance(tipo, str):
        raise DocumentoInvalido(MENSAGEM_NAO_RECONHECIDO)
    return tipo


def _lista(bruto: dict[str, object], chave: str) -> list[object]:
    valor = bruto.get(chave)
    if valor is None:
        return []
    if not isinstance(valor, list):
        raise DocumentoInvalido(MENSAGEM_NAO_RECONHECIDO)
    return valor


def _filhos(bruto: dict[str, object]) -> list[object]:
    return _lista(bruto, "content")


def _filhos_obrigatorios(bruto: dict[str, object]) -> list[object]:
    filhos = _filhos(bruto)
    if not filhos:
        raise DocumentoInvalido(MENSAGEM_NAO_RECONHECIDO)
    return filhos


def _atributos(bruto: dict[str, object]) -> dict[str, object]:
    atributos = bruto.get("attrs")
    return atributos if isinstance(atributos, dict) else {}


def _limpar(texto: str) -> str:
    """Tira NUL e metade solta de par substituto: nenhum dos dois grava em UTF-8."""
    return texto.replace("\x00", "").encode("utf-8", "ignore").decode("utf-8")


def _colunas(bruto: dict[str, object]) -> NoDoDocumento:
    colunas = _filhos(bruto)
    if len(colunas) not in (1, 2):
        raise DocumentoInvalido(MENSAGEM_NAO_RECONHECIDO)
    return {"type": "colunas", "content": [_coluna(coluna) for coluna in colunas]}


def _coluna(bruto: object) -> NoDoDocumento:
    if _tipo(bruto) != "coluna":
        raise DocumentoInvalido(MENSAGEM_NAO_RECONHECIDO)
    return {
        "type": "coluna",
        "content": [_bloco_ou_tabela(filho) for filho in _filhos_obrigatorios(bruto)],
    }


def _bloco_ou_tabela(bruto: object) -> NoDoDocumento:
    """Tabela só existe solta no texto: nunca em item de lista nem noutra tabela."""
    return _tabela(bruto) if _tipo(bruto) == "table" else _bloco(bruto)


def _tabela(bruto: dict[str, object]) -> NoDoDocumento:
    linhas = _filhos_obrigatorios(bruto)
    if len(linhas) > LINHAS_DA_TABELA_MAX:
        raise DocumentoInvalido(MENSAGEM_TABELA_GRANDE)
    remontadas = [_linha_da_tabela(linha) for linha in linhas]
    # Linha com célula a menos ou a mais desalinharia a tabela em toda tela.
    if len({len(linha["content"]) for linha in remontadas}) != 1:
        raise DocumentoInvalido(MENSAGEM_NAO_RECONHECIDO)
    return {"type": "table", "content": remontadas}


def _linha_da_tabela(bruto: object) -> NoDoDocumento:
    if _tipo(bruto) != "tableRow":
        raise DocumentoInvalido(MENSAGEM_NAO_RECONHECIDO)
    celulas = _filhos_obrigatorios(bruto)
    if len(celulas) > COLUNAS_DA_TABELA_MAX:
        raise DocumentoInvalido(MENSAGEM_TABELA_GRANDE)
    return {"type": "tableRow", "content": [_celula(celula) for celula in celulas]}


def _celula(bruto: object) -> NoDoDocumento:
    """Um parágrafo só; mesclagem não existe, e o atributo dela é descartado."""
    tipo = _tipo(bruto)
    filhos = _filhos(bruto) if tipo in _CELULAS else []
    if len(filhos) != 1 or _tipo(filhos[0]) != "paragraph":
        raise DocumentoInvalido(MENSAGEM_NAO_RECONHECIDO)
    return {"type": tipo, "content": [_paragrafo(filhos[0])]}


def _bloco(bruto: object) -> NoDoDocumento:
    remontar = _BLOCOS.get(_tipo(bruto))
    if remontar is None:
        raise DocumentoInvalido(MENSAGEM_NAO_RECONHECIDO)
    return remontar(bruto)


def _com_inline(no: NoDoDocumento, bruto: dict[str, object]) -> NoDoDocumento:
    conteudo = [item for filho in _filhos(bruto) if (item := _inline(filho))]
    if conteudo:
        no["content"] = conteudo
    return no


def _paragrafo(bruto: dict[str, object]) -> NoDoDocumento:
    return _com_inline({"type": "paragraph"}, bruto)


def _titulo(bruto: dict[str, object]) -> NoDoDocumento:
    if _atributos(bruto).get("level") != 4:
        raise DocumentoInvalido(MENSAGEM_NAO_RECONHECIDO)
    return _com_inline({"type": "heading", "attrs": {"level": 4}}, bruto)


def _lista_com_marcador(bruto: dict[str, object]) -> NoDoDocumento:
    return {"type": "bulletList", "content": _itens(bruto, "listItem")}


def _lista_numerada(bruto: dict[str, object]) -> NoDoDocumento:
    inicio = _atributos(bruto).get("start")
    # Lista colada pode vir com um início qualquer: vale 1, sem travar o salvamento.
    if type(inicio) is not int or not 1 <= inicio <= 9999:
        inicio = 1
    return {
        "type": "orderedList",
        "attrs": {"start": inicio},
        "content": _itens(bruto, "listItem"),
    }


def _lista_de_caixinhas(bruto: dict[str, object]) -> NoDoDocumento:
    return {"type": "taskList", "content": _itens(bruto, "taskItem")}


def _itens(bruto: dict[str, object], tipo: str) -> list[NoDoDocumento]:
    return [_item(filho, tipo) for filho in _filhos_obrigatorios(bruto)]


def _item(bruto: object, tipo: str) -> NoDoDocumento:
    if _tipo(bruto) != tipo:
        raise DocumentoInvalido(MENSAGEM_NAO_RECONHECIDO)
    blocos = [_bloco(filho) for filho in _filhos_obrigatorios(bruto)]
    if blocos[0]["type"] != "paragraph":
        raise DocumentoInvalido(MENSAGEM_NAO_RECONHECIDO)
    if tipo == "listItem":
        return {"type": tipo, "content": blocos}
    marcada = _atributos(bruto).get("checked") is True
    return {"type": tipo, "attrs": {"checked": marcada}, "content": blocos}


def _inline(bruto: object) -> NoDoDocumento | None:
    """Texto, quebra ou menção; ``None`` quando o texto ficou vazio."""
    remontar = _INLINE.get(_tipo(bruto))
    if remontar is None:
        raise DocumentoInvalido(MENSAGEM_NAO_RECONHECIDO)
    no = remontar(bruto)
    marcas = _marcas(bruto)
    if no is not None and marcas:
        no["marks"] = marcas
    return no


def _texto(bruto: dict[str, object]) -> NoDoDocumento | None:
    texto = bruto.get("text")
    if not isinstance(texto, str):
        raise DocumentoInvalido(MENSAGEM_NAO_RECONHECIDO)
    limpo = _limpar(texto)
    return {"type": "text", "text": limpo} if limpo else None


def _quebra(_bruto: dict[str, object]) -> NoDoDocumento:
    return {"type": "hardBreak"}


def _mencao(bruto: dict[str, object]) -> NoDoDocumento:
    atributos = _atributos(bruto)
    tipo, identificador, nome = (atributos.get(k) for k in ("tipo", "id", "nome"))
    if not all(isinstance(valor, str) for valor in (tipo, identificador, nome)):
        raise DocumentoInvalido(MENSAGEM_NAO_RECONHECIDO)
    formato = _FORMATO_DO_ID.get(tipo)
    identificador = _limpar(identificador)
    nome = " ".join(_limpar(nome).split())[:NOME_DA_MENCAO_MAX]
    if (
        formato is None
        or not nome
        or len(identificador) > ID_DA_MENCAO_MAX
        or formato.fullmatch(identificador) is None
    ):
        raise DocumentoInvalido(MENSAGEM_NAO_RECONHECIDO)
    return {
        "type": "mencao",
        "attrs": {"tipo": tipo, "id": identificador, "nome": nome},
    }


def _marcas(bruto: dict[str, object]) -> list[MarcaDoTexto]:
    marcas = [_marca(marca) for marca in _lista(bruto, "marks")]
    if len({marca["type"] for marca in marcas}) != len(marcas):
        raise DocumentoInvalido(MENSAGEM_NAO_RECONHECIDO)
    return marcas


def _marca(bruto: object) -> MarcaDoTexto:
    tipo = _tipo(bruto)
    if tipo in _MARCAS_SIMPLES:
        return {"type": tipo}
    cor = _atributos(bruto).get("cor")
    if not isinstance(cor, str) or cor not in _CORES_DA_MARCA.get(tipo, frozenset()):
        raise DocumentoInvalido(MENSAGEM_NAO_RECONHECIDO)
    return {"type": tipo, "attrs": {"cor": cor}}


_BLOCOS: dict[str, Callable[[dict[str, object]], NoDoDocumento]] = {
    "paragraph": _paragrafo,
    "heading": _titulo,
    "bulletList": _lista_com_marcador,
    "orderedList": _lista_numerada,
    "taskList": _lista_de_caixinhas,
}
_INLINE: dict[str, Callable[[dict[str, object]], NoDoDocumento | None]] = {
    "text": _texto,
    "hardBreak": _quebra,
    "mencao": _mencao,
}


def _sem_conteudo(no: NoDoDocumento) -> bool:
    if no["type"] == "paragraph":
        return "content" not in no
    if no["type"] not in {"doc", "colunas", "coluna"}:
        return False
    return all(_sem_conteudo(filho) for filho in no["content"])


# ── Texto puro ───────────────────────────────────────────────────────────────


def _blocos_em_ordem(no: NoDoDocumento) -> Iterator[NoDoDocumento]:
    """Blocos do documento; com colunas, a esquerda inteira e depois a direita."""
    for filho in no.get("content", []):
        if filho["type"] in {"colunas", "coluna"}:
            yield from _blocos_em_ordem(filho)
        else:
            yield filho


def _linhas(bloco: NoDoDocumento) -> list[str]:
    itens = bloco.get("content", [])
    if bloco["type"] == "bulletList":
        # "•" e não "-": o CSV neutraliza texto que começa com "-" (csv_safety).
        return _linhas_dos_itens(itens, lambda _posicao, _item: "• ")
    if bloco["type"] == "orderedList":
        inicio = int(bloco["attrs"]["start"])
        return _linhas_dos_itens(itens, lambda posicao, _item: f"{inicio + posicao}. ")
    if bloco["type"] == "taskList":
        return _linhas_dos_itens(
            itens, lambda _posicao, item: "[x] " if item["attrs"]["checked"] else "[ ] "
        )
    if bloco["type"] == "table":
        return [_texto_da_linha(linha) for linha in itens]
    return "".join(_texto_do_inline(item) for item in itens).split("\n")


def _texto_da_linha(linha: NoDoDocumento) -> str:
    """Uma linha de texto por linha da tabela: ``"Etapa | Prazo"``.

    Linha toda vazia vira linha em branco, sem separadores soltos.
    """
    celulas = [" ".join(_linhas(celula["content"][0])) for celula in linha["content"]]
    limpas = [celula.strip() for celula in celulas]
    return " | ".join(limpas).rstrip() if any(limpas) else ""


def _linhas_dos_itens(
    itens: list[NoDoDocumento], marcador: Callable[[int, NoDoDocumento], str]
) -> list[str]:
    linhas: list[str] = []
    for posicao, item in enumerate(itens):
        primeira, *demais = [
            linha for bloco in item["content"] for linha in _linhas(bloco)
        ]
        linhas.append(marcador(posicao, item) + primeira)
        linhas.extend(f"  {linha}" if linha else linha for linha in demais)
    return linhas


def _texto_do_inline(no: NoDoDocumento) -> str:
    if no["type"] == "hardBreak":
        return "\n"
    if no["type"] == "mencao":
        return str(no["attrs"]["nome"])
    return no["text"]


def _paragrafo_da_linha(linha: str) -> NoDoDocumento:
    if not linha:
        return {"type": "paragraph"}
    return {"type": "paragraph", "content": [{"type": "text", "text": linha}]}
