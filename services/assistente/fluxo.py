"""Leitura do que a IBM devolve aos poucos: cada função sai assim que os argumentos fecham.

O Mistral erra de jeitos conhecidos (pedaços embaralhados, chamada escrita como
texto, JSON sem o nome da função); cada regra daqui existe por um caso visto em uso.
"""

from __future__ import annotations

import json
import re
from collections.abc import Collection, Iterable, Iterator
from dataclasses import dataclass

Evento = dict[str, object]

_FALAM = ("responder", "perguntar")
_CAMPO_PRINCIPAL = {
    "responder": "texto",
    "perguntar": "texto",
    "indisponivel": "o_que",
}
_FINGIU = re.compile(
    r"^\W*(?:desfazer|desfaz|corrige|voltar)\s+(?:a\s+)?fala\s+\d"
    r"|^\W*(?:VOC[ÊE]\W+)?(?:mudou|criou|excluiu|trocou|desfez)\b.*(?:\bera\b|\bficou\b|→|:)",
    re.I | re.S,
)
_DISSE = re.compile(
    r"^\W*(?:VOC[ÊE]\W+)?respondeu\W*?[\"“](.*?)[\"”]?\s*$", re.I | re.S
)
_ETIQUETA = re.compile(r"^\W*(?:responder|perguntar)\W+(?=\S)", re.I)
_DITO = re.compile(r"""^[\[(]?\s*(?:\w+\s*=\s*)?(["'])(.*?)\1\s*[,)\]]*""", re.S)
# Objeto solto, sem o nome da função: as chaves dizem qual é. Vale a primeira
# linha que tem todas as exigidas.
_PELAS_CHAVES: tuple[tuple[str, frozenset[str]], ...] = (
    ("responder", frozenset({"texto", "marcar"})),
    ("perguntar", frozenset({"texto", "candidatos"})),
    ("observacao_escrever", frozenset({"modo"})),
    ("observacao_escrever", frozenset({"trecho", "texto"})),
    ("observacao_formatar", frozenset({"formato"})),
    ("etapa_deslocar_datas", frozenset({"etapas", "quantidade"})),
    ("tarefa_criar", frozenset({"titulos"})),
    ("tarefa_atualizar", frozenset({"tarefa"})),
    ("tarefa_atualizar", frozenset({"tarefas"})),
    ("etapa_atualizar", frozenset({"etapa"})),
    ("documento_abrir", frozenset({"documento"})),
    ("desfazer", frozenset({"fala"})),
    ("indisponivel", frozenset({"o_que"})),
    ("responder", frozenset({"texto"})),
)


@dataclass
class _Chamada:
    nome: str = ""
    args: str = ""
    ok: bool = False
    avisou: bool = False


def _funcao(nome: str, args: object) -> Evento:
    return {"t": "funcao", "nome": nome, "args": args}


def _calada(nome: str, args: dict) -> bool:
    """Resposta sem texto é silêncio: a outra IA assume."""
    return nome in _FALAM and not str(args.get("texto") or "").strip()


def objeto_no_fim(bruto: str) -> dict | None:
    """O Mistral manda pedaços embaralhados e, no fim, o objeto inteiro de novo: vale
    o que fecha a sequência."""
    i = 0
    while (i := bruto.find("{", i)) >= 0:
        try:
            return json.loads(bruto[i:])
        except ValueError:
            i += 1
    return None


def _objetos(texto: str, aberturas: str) -> Iterator[object]:
    """Cada JSON completo dentro de um texto, na ordem."""
    leitor, i = json.JSONDecoder(), 0
    while True:
        inicios = [k for k in (texto.find(a, i) for a in aberturas) if k >= 0]
        if not inicios:
            return
        i = min(inicios)
        try:
            objeto, i = leitor.raw_decode(texto, i)
        except ValueError:
            i += 1
            continue
        yield objeto


def _deltas(linhas: Iterable[bytes]) -> Iterator[dict]:
    for bruta in linhas:
        linha = bruta.decode("utf-8", "replace").strip()
        if not linha.startswith("data:"):
            continue
        try:
            pedaco = json.loads(linha[5:])
        except ValueError:
            continue
        for escolha in pedaco.get("choices", []):
            yield escolha.get("delta", {})


class LeitorDeFluxo:
    """Transforma as linhas da IBM em eventos para a página.

    Ex.: ``list(LeitorDeFluxo({"desfazer"}).ler(resposta))`` →
    ``[{"t": "comeca", ...}, {"t": "funcao", "nome": "desfazer", "args": {}}]``.
    """

    def __init__(self, nomes: Collection[str]) -> None:
        self._nomes = frozenset(nomes)
        # Do maior para o menor: "etapa_criar" não pode casar só com um prefixo.
        todos = "|".join(map(re.escape, sorted(nomes, key=len, reverse=True)))
        compostos = "|".join(re.escape(n) for n in nomes if "_" in n) or r"(?!)"
        simples = "|".join(re.escape(n) for n in nomes if "_" not in n) or r"(?!)"
        self._escrita = re.compile(
            rf"^\W{{0,3}}(?:tool_calls?\W+|functions?\.)?({todos})\W*?\s*"
            r"([\[({\"'].*|\w+\s*[:=].*)$",
            re.I | re.S,
        )
        self._quase = re.compile(rf"^\W{{0,3}}({todos})\s*(?:[-–]|\n)\s*\w+\s*:", re.I)
        self._parece_codigo = re.compile(
            rf"→|\bentendi\s*[:=]|\b(?:{compostos})\b|\b(?:{simples})\s*[({{]"
            r"|\{\s*\"\w+\"\s*:",
            re.I,
        )

    def ler(self, linhas: Iterable[bytes]) -> Iterator[Evento]:
        """Eventos ``comeca``, ``funcao``, ``falhou`` e ``texto``, na ordem em que fecham."""
        chamadas: dict[int, _Chamada] = {}
        texto = ""
        for delta in _deltas(linhas):
            texto += delta.get("content") or ""
            for pedaco in delta.get("tool_calls") or []:
                yield from self._juntar(chamadas, pedaco)
        for chamada in chamadas.values():
            yield from self._fechar(chamada, ultimo=True)
            if not chamada.ok and chamada.nome in self._nomes:
                # Os argumentos chegaram quebrados: a página manda refazer.
                yield {"t": "falhou", "nome": chamada.nome}
        if texto.strip() and not any(c.ok for c in chamadas.values()):
            yield from self.do_texto(texto.strip())

    def _juntar(self, chamadas: dict[int, _Chamada], pedaco: dict) -> Iterator[Evento]:
        chamada = chamadas.setdefault(pedaco.get("index", 0), _Chamada())
        funcao = pedaco.get("function", {})
        chamada.nome += funcao.get("name") or ""
        chamada.args += funcao.get("arguments") or ""
        conhecida = chamada.nome in self._nomes and chamada.nome not in _FALAM
        if conhecida and not chamada.avisou:
            chamada.avisou = True
            yield {"t": "comeca", "nome": chamada.nome}
        yield from self._fechar(chamada)

    def _fechar(self, chamada: _Chamada, ultimo: bool = False) -> Iterator[Evento]:
        if chamada.ok or chamada.nome not in self._nomes:
            return
        bruto = chamada.args.strip() or ("{}" if ultimo else "")
        args = objeto_no_fim(bruto) if bruto.endswith("}") else None
        if not isinstance(args, dict):
            return
        chamada.ok = True
        if not _calada(chamada.nome, args):
            yield _funcao(chamada.nome, args)

    # ---- quando a chamada vem como texto ----
    def do_texto(self, texto: str) -> Iterator[Evento]:
        """O modelo às vezes escreve a chamada no texto; senão, o texto é a resposta."""
        if re.match(r"^\s*(?:```|[\[{])", texto):
            achadas = [f for o in _objetos(texto, "{[") for f in self._em_json(o)]
            if achadas:
                yield from (_funcao(n, a) for n, a in achadas if not _calada(n, a))
                return
        if chamada := self._chamada_escrita(texto):
            yield chamada
            return
        if dito := self._so_a_fala(texto):
            yield {"t": "texto", "texto": dito}
            return
        if _FINGIU.match(texto) or self._quase.match(texto):
            # Narrou a mudança como se já a tivesse feito, em vez de chamar a função.
            yield {"t": "falhou", "nome": "responder"}
            return
        yield from self._soltas_no_texto(texto)

    def _so_a_fala(self, texto: str) -> str:
        """Tira o enfeite que o modelo copiou da conversa: 'respondeu "…"' e '<responder> …'."""
        if m := _DISSE.match(texto):
            return m.group(1).strip()
        if texto[:1] not in ("<", "[", "*"):
            return ""
        dito = _ETIQUETA.sub("", texto, count=1).strip()
        return "" if dito == texto or self._parece_codigo.search(dito) else dito

    def _soltas_no_texto(self, texto: str) -> Iterator[Evento]:
        achou = False
        for objeto in _objetos(texto, "{"):
            nome = objeto.get("name") or objeto.get("function")
            args = objeto.get("parameters") or objeto.get("arguments") or {}
            if isinstance(nome, str) and nome in self._nomes and isinstance(args, dict):
                achou = True
                yield _funcao(nome, args)
        # Nome de função nunca chega à tela; sem nada, a outra IA assume.
        if not achou and not self._parece_codigo.search(texto):
            yield {"t": "texto", "texto": texto}

    def _em_json(self, objeto: object) -> list[tuple[str, dict]]:
        """``{"etapa_atualizar": {"etapa": "e2"}}`` → ``[("etapa_atualizar", {...})]``.
        O Mistral faz isso em uma de cada cinco falas de conversa."""
        if isinstance(objeto, list):
            return [f for item in objeto for f in self._em_json(item)]
        if not isinstance(objeto, dict) or not objeto:
            return []
        nome = objeto.get("name") or objeto.get("function") or objeto.get("nome")
        if isinstance(nome, str) and nome in self._nomes:
            return [(nome, self._args_de(objeto))]
        if all(chave in self._nomes for chave in objeto):
            return [
                (chave, args)
                for chave, valor in objeto.items()
                for args in (valor if isinstance(valor, list) else [valor])
                if isinstance(args, dict)
            ]
        pelas_chaves = (
            n
            for n, chaves in _PELAS_CHAVES
            if n in self._nomes and chaves <= objeto.keys()
        )
        achada = next(pelas_chaves, None)
        return [(achada, objeto)] if achada else []

    @staticmethod
    def _args_de(objeto: dict) -> dict:
        for chave in ("parameters", "arguments", "args"):
            if isinstance(objeto.get(chave), dict):
                return objeto[chave]
        return {
            k: v for k, v in objeto.items() if k not in ("name", "function", "nome")
        }

    def _chamada_escrita(self, texto: str) -> Evento | None:
        """'Indisponivel{"o_que": "mudar cor"}' e 'Responder("Sim.")' são chamadas."""
        if not (m := self._escrita.match(texto)):
            return None
        nome, resto = m.group(1).lower(), m.group(2)
        args = objeto_no_fim(resto[: resto.rfind("}") + 1]) if "{" in resto else None
        if isinstance(args, dict):
            return _funcao(nome, args)
        if not (campo := _CAMPO_PRINCIPAL.get(nome)):
            return None
        nomeado = re.search(
            rf"""\b{campo}\s*[:=]\s*(["'])(.*?)\1\s*(?:[,)}}]|\bmarcar\b|$)""",
            resto,
            re.S,
        )
        dito = nomeado or _DITO.match(resto)
        return _funcao(nome, {campo: dito.group(2)}) if dito else None
