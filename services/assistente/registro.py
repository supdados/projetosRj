"""Registro mascarado do que não funcionou, para virar frase nova no mapa de ações.

Nada identificável é gravado: nomes, títulos, números, endereços e textos ditados
viram marcadores ANTES de ir ao arquivo, e palavra que não está no vocabulário de
comandos (``vocabulario.txt``) vira ``[PALAVRA]``, mesmo que ninguém saiba o que ela é.
Some em 90 dias. Só existe com ``ASSISTENTE_REGISTRO`` ligado.
"""

from __future__ import annotations

import json
import os
import re
import unicodedata
from collections.abc import Iterable
from datetime import datetime, timedelta
from pathlib import Path

from services.assistente.arquivos import (
    acrescentar,
    pasta_privada,
    substituir,
    trava,
)
from services.assistente.instrucoes import BRASILIA
from services.assistente.mapa import Mapa

_DIAS, _TETO = 90, 5_000_000
_TIPOS = frozenset({"nao_entendi", "nao_sei", "desfez", "repetiu"})
_COMUNS = (Path(__file__).with_name("vocabulario.txt")).read_text(encoding="utf-8")
_ALGARISMO = (
    "zero|um|uma|dois|duas|tres|três|quatro|cinco|seis|meia|sete|oito|nove|dez|o"
    "nze|doze|treze|quatorze|catorze|quinze|dezesseis|dezessete|dezoito|dezenove"
    "|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|cem|cento"
    "|duzentos|trezentos|mil"
)
_PALAVRA = re.compile(r"\[[^\[\]]+\]|[^\W_]+(?:-[^\W_]+)*")
_ENDERECOS = [
    re.compile(r"\S+@\S+|\b\S+\s+arroba\s+\S+(?:\s+ponto\s+\S+)*", re.I),
    re.compile(
        r"https?\S+|www\.\S+|\b[\w-]+(?:\.[\w-]+)+(?:[/:?#]\S*)?",
        re.I,
    ),
    re.compile(r"\b[\w-]+(?:\s+(?:ponto|barra|traço)\s+[\w-]+)+", re.I),
]
_NUMEROS = [
    (
        re.compile(r"\b(?:sei\s*[-:nº°]*\s*)?\d{4,}(?:[\s./-]*\d+)*", re.I),
        "[NÚMERO]",
    ),
    (re.compile(r"\d+(?:[\s./-]+\d+)+"), "[NÚMERO]"),
    (
        re.compile(
            rf"\b(?:{_ALGARISMO})"
            rf"(?:(?:\s+e)?\s+(?:{_ALGARISMO}|barra|traço|ponto)){{2,}}\b",
            re.I,
        ),
        "[NÚMERO]",
    ),
    (re.compile(r"\d+"), "[N]"),
]
# Daqui para a frente é conteúdo ditado, mesmo quando ninguém entendeu o pedido.
_DITADO = re.compile(
    r"\b(?:(?:escrev|anot|coment|registr|acrescent)\w*\b.*?(?:\bque\b|:|,|\bobserva\w+)"
    r"|(?:observa\w+|coment[aá]rio|descri\w+|t[ií]tulo|nome|[oó]rg[aã]o)\b[^,;]*?"
    r"(?:\b(?:pr[ao]|para|como|[eé]|que|agora)\b|:)"
    r"|\b(?:chama(?:d[ao])?|renomei\w+\b.*?\b(?:pr[ao]|para))\b|:)",
    re.I,
)

Conhecidos = dict[str, list[str]]


def _simples(texto: str) -> str:
    aberto = unicodedata.normalize("NFD", texto.lower())
    return "".join(c for c in aberto if not unicodedata.combining(c))


def _palavras(texto: str) -> list[str]:
    return _PALAVRA.findall(_simples(texto))


def _trocar_nomes(texto: str, valores: Iterable[str], marca: str) -> str:
    """Troca cada valor pelo marcador, sem ligar para acento, maiúscula ou pontuação."""
    alvos = {tuple(_palavras(v)) for v in valores}
    for alvo in sorted(alvos, key=len, reverse=True):
        if not alvo or (len(alvo) == 1 and len(alvo[0]) < 2):
            continue
        achadas = list(_PALAVRA.finditer(texto))
        ditas = [_simples(m.group()) for m in achadas]
        i = len(ditas) - len(alvo)
        while i >= 0:  # de trás para a frente: as posições de antes continuam valendo
            if tuple(ditas[i : i + len(alvo)]) == alvo:
                inicio, fim = achadas[i].start(), achadas[i + len(alvo) - 1].end()
                texto = texto[:inicio] + marca + texto[fim:]
                i -= len(alvo)
            else:
                i -= 1
    return texto


class Mascarador:
    """Tira da frase o que identifica alguém.

    Ex.: ``mascarar("bota a Carla na homologação", {"PESSOA": ["Carla Dias"],
    "ETAPA": ["Homologação"]}, [])`` → ``"bota a [PESSOA] na [ETAPA]"``.
    """

    def __init__(self, mapa: Mapa) -> None:
        dados = mapa.dados
        do_mapa = [
            *dados.get("palavras", {}).values(),
            *(parte.get("palavras", "") for parte in dados.get("partes", {}).values()),
        ]
        self._vocabulario = {_simples(p) for p in _COMUNS.split()}
        self._vocabulario |= {p for texto in do_mapa for p in texto.split()}

    def mascarar(self, texto: str, conhecidos: Conhecidos, ditados: list[str]) -> str:
        texto = re.sub(r"[\[\]]", " ", texto)
        for forma in _ENDERECOS:
            texto = forma.sub("[ENDEREÇO]", texto)
        if m := _DITADO.search(texto):
            resto = " [TEXTO]" if texto[m.end() :].strip() else ""
            texto = texto[: m.end()] + resto
        for forma, marca in _NUMEROS:
            texto = forma.sub(marca, texto)
        for marca, valores in conhecidos.items():
            texto = _trocar_nomes(texto, valores, f"[{marca}]")
        pedacos = self._pedacos_de_nome(conhecidos)
        proprios = [d for d in ditados if self._tem_conteudo(d, pedacos)]
        texto = _trocar_nomes(texto, proprios, "[TEXTO]")
        texto = _PALAVRA.sub(lambda m: self._trocar(m.group(), pedacos), texto)
        return re.sub(r"(\[[^\]]+\])(?:\s*\1)+", r"\1", texto).strip()[:300]

    def _pedacos_de_nome(self, conhecidos: Conhecidos) -> dict[str, str]:
        """Cada palavra de um nome conhecido e o marcador dela. O primeiro nome de uma
        pessoa é escondido mesmo quando também é palavra comum ("Rosa")."""
        return {
            palavra: marca
            for marca, valores in conhecidos.items()
            for valor in valores
            for i, palavra in enumerate(_palavras(valor))
            if (marca == "PESSOA" and not i) or palavra not in self._vocabulario
        }

    def _tem_conteudo(self, ditado: str, pedacos: dict[str, str]) -> bool:
        return any(
            p not in self._vocabulario and p not in pedacos for p in _palavras(ditado)
        )

    def _trocar(self, palavra: str, pedacos: dict[str, str]) -> str:
        if palavra.startswith("["):
            return palavra
        simples = _simples(palavra)
        if simples in self._vocabulario and simples not in pedacos:
            return palavra.lower()
        parecida = next(
            (
                marca
                for pedaco, marca in pedacos.items()
                if min(len(pedaco), len(simples)) > 4 and pedaco[:5] == simples[:5]
            ),
            None,
        )
        return f"[{pedacos.get(simples) or parecida or 'PALAVRA'}]"


def _textos(valor: object, teto: int = 600) -> list[str]:
    if not isinstance(valor, list):
        return []
    return [x[:2000] for x in valor if isinstance(x, str) and x.strip()][:teto]


def _inteiro(valor: object) -> int:
    return max(0, min(int(valor), 600_000)) if isinstance(valor, (int, float)) else 0


def _quando(linha: str) -> str:
    """A data da linha; vazia, e portanto velha, se uma queda a cortou no meio."""
    try:
        return str(json.loads(linha)["quando"])
    except (ValueError, KeyError, TypeError):
        return ""


class Registro:
    """Uma linha JSON por caso. Ex.: ``Registro(raiz / "registro.jsonl", mapa)``."""

    def __init__(self, arquivo: Path, mapa: Mapa) -> None:
        self._arquivo, self._mascarador = arquivo, Mascarador(mapa)
        acoes = mapa.dados["acoes"]
        self._campos = {c for a in acoes for c in a.get("campos", {})} | {"botao"}
        self._acoes = mapa.nomes | {a["id"] for a in acoes}

    def anotar(self, bruto: bytes) -> None:
        """Aviso malformado não vale uma linha, e nada dele pode ir para log."""
        try:
            linha = self._montar(json.loads(bruto))
        except (ValueError, TypeError, AttributeError, KeyError, RecursionError):
            return
        if linha:
            self._gravar(linha)

    def _montar(self, corpo: dict) -> dict | None:
        if corpo.get("tipo") not in _TIPOS:
            return None
        conhecidos = {
            marca: _textos(valores)
            for marca, valores in (corpo.get("conhecidos") or {}).items()
            if re.fullmatch(r"[A-Z]{3,12}", marca)
        }
        depois = corpo.get("depois") if isinstance(corpo.get("depois"), dict) else None
        ditados = _textos(corpo.get("ditados"))
        ditados += _textos((depois or {}).get("ditados"))
        linha = {
            "quando": datetime.now(BRASILIA).isoformat(timespec="minutes"),
            "tipo": corpo["tipo"],
            **self._limpo(corpo, conhecidos, ditados),
        }
        if depois:
            linha["depois"] = self._limpo(depois, conhecidos, ditados)
        return linha

    def _limpo(self, caso: dict, conhecidos: Conhecidos, ditados: list[str]) -> dict:
        """Só o previsto: frase mascarada, quem decidiu, nomes de função e de campo
        (nunca os valores) e tempo."""
        acoes = [
            {
                "nome": a["nome"],
                "campos": sorted(self._campos & set(_textos(a.get("campos")))),
            }
            for a in caso.get("acoes") or []
            if isinstance(a, dict) and a.get("nome") in self._acoes
        ]
        quem = str(caso.get("quem") or "")
        conhecido = quem == "frase pronta" or re.fullmatch(
            r"(?:llama|mistral)[\w.-]{1,60}", quem
        )
        pedido = str(caso.get("pedido") or "")[:4000]
        return {
            "pedido": self._mascarador.mascarar(pedido, conhecidos, ditados),
            "quem": quem if conhecido else "nenhum",
            "acoes": acoes[:30],
            "primeira_ms": _inteiro(caso.get("primeira")),
            "total_ms": _inteiro(caso.get("total")),
            "idas": _inteiro(caso.get("idas")),
        }

    def _gravar(self, linha: dict) -> None:
        pasta = pasta_privada(self._arquivo.parent)
        with trava(pasta):
            self._limpar()
            if self._arquivo.exists() and self._arquivo.stat().st_size > _TETO:
                return
            texto = json.dumps(linha, ensure_ascii=False) + "\n"
            acrescentar(self._arquivo, texto.encode())

    def _limpar(self) -> None:
        """Tira o que passou de 90 dias, trocando o arquivo inteiro de uma vez."""
        if not self._arquivo.exists():
            return
        limite = (datetime.now(BRASILIA) - timedelta(days=_DIAS)).isoformat()
        linhas = self._arquivo.read_text(encoding="utf-8").splitlines(keepends=True)
        # As linhas estão em ordem de data: se a primeira vale, todas valem.
        if not linhas or _quando(linhas[0]) >= limite:
            return
        novas = [x for x in linhas if _quando(x) >= limite]
        temporario = self._arquivo.with_suffix(".novo")
        substituir(temporario, "".join(novas).encode())
        os.replace(temporario, self._arquivo)
