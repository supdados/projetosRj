"""Do mapa de ações (``acoes.json``) saem as funções que a IA pode chamar e as instruções dela.

O arquivo é o mesmo que a página usa. Acrescentar uma ação é acrescentar uma
entrada nele; aqui não se escreve nada sobre ação nenhuma.
"""

from __future__ import annotations

import json
from collections.abc import Collection
from functools import lru_cache
from pathlib import Path

Json = dict[str, object]

CAMINHO = (
    Path(__file__).resolve().parents[2] / "frontend/src/lib/assistente/mapa/acoes.json"
)
FALAS_POR_ACAO = 2
_SEMPRE_EXIGIDOS = ("botao", "direcao", "texto", "modo")
_CORRIGE: Json = {
    "type": "integer",
    "description": (
        "Só quando a pessoa conserta algo que você fez: o número da fala consertada. "
        "A tela volta aquilo primeiro, e a conta parte do valor de antes"
    ),
}
# Uma função nova no mapa entra na lista com "corrige": true na própria entrada.
_MUDAM_DADO = frozenset(
    {
        "etapa_atualizar",
        "etapa_deslocar_datas",
        "etapa_reordenar",
        "tarefa_atualizar",
        "tarefa_criar",
        "etapa_criar",
        "projeto_atualizar",
        "observacao_escrever",
    }
)


class MapaInvalido(Exception):
    """O ``acoes.json`` falta ou não tem a forma esperada."""


class Mapa:
    """Funções e instruções já montadas, para não refazer a cada fala.

    Ex.: ``carregar_mapa().funcoes({"etapas"}, conversa=False)``.
    """

    def __init__(self, dados: dict) -> None:
        self.dados = dados
        self._acoes: list[dict] = dados["acoes"]
        self.nomes: frozenset[str] = frozenset(dados["funcoes"])
        self._estados_dos_botoes: frozenset[str] = frozenset(
            a["so_se"] for a in self._acoes if "acionar" in a and "so_se" in a
        )
        self._botoes: dict[tuple[bool, frozenset[str]], Json] = {}
        self._funcoes = {
            conversa: {
                nome: self._montar(nome, funcao, conversa)
                for nome, funcao in dados["funcoes"].items()
            }
            for conversa in (False, True)
        }
        self._instrucoes = {
            (aberto, conversa): self._escrever_instrucoes(aberto, conversa)
            for aberto in (False, True)
            for conversa in (False, True)
        }

    def funcoes(
        self, estados: Collection[str], *, tela: str = "projeto", conversa: bool = False
    ) -> list[Json]:
        """Só as funções que cabem na tela e no estado de agora.

        Ex.: ``funcoes({"etapas"})`` não leva as de documento. No meio da conversa
        vão também os campos em que a tela faz a conta.
        """
        return [
            (
                self._apertar(conversa, self._estados_dos_botoes & set(estados))
                if nome == "tela_acionar"
                else self._funcoes[conversa][nome]
            )
            for nome, funcao in self.dados["funcoes"].items()
            if tela in funcao.get("telas", ["projeto"])
            and (not funcao.get("so_se") or funcao["so_se"] in estados)
        ]

    def _apertar(self, conversa: bool, estados: frozenset[str]) -> Json:
        """``tela_acionar`` só com os botões que existem agora: os de dentro do
        documento não vão sem um documento aberto."""
        chave = (conversa, estados)
        if chave not in self._botoes:
            funcao = self.dados["funcoes"]["tela_acionar"]
            self._botoes[chave] = self._montar(
                "tela_acionar", funcao, conversa, estados
            )
        return self._botoes[chave]

    def instrucoes(self, *, com_aberto: bool, conversa: bool) -> str:
        """Texto de sistema da IA para um pedido solto ou no meio da conversa."""
        return self._instrucoes[com_aberto, conversa]

    # ---- funções ----
    def _com_botao(self, estados: frozenset[str]) -> list[dict]:
        return [
            a
            for a in self._acoes
            if "acionar" in a and ("so_se" not in a or a["so_se"] in estados)
        ]

    def _da_funcao(self, nome: str) -> list[dict]:
        return [a for a in self._acoes if a.get("funcao") == nome]

    def _enum(self, campo: dict) -> list[str] | None:
        if campo.get("enum_de") == "id_fora":
            return [a["id"].split(".")[-1] for a in self._acoes if "fora" in a]
        if "enum_de" in campo:
            chave = campo["enum_de"]
            return list(dict.fromkeys(a[chave] for a in self._acoes if chave in a))
        return campo.get("enum")

    def _tipo(self, campo: dict) -> Json:
        """``{"tipo": "data"}`` → ``{"type": "string", "description": "AAAA-MM-DD"}``."""
        valores = self._enum(campo)
        if valores:
            parametro: Json = {"type": "string", "enum": valores}
        else:
            parametro = dict(
                self.dados["tipos"].get(campo.get("tipo"), {"type": "string"})
            )
        if "descricao" in campo:
            parametro["description"] = campo["descricao"]
        return parametro

    def _campos(
        self, nome: str, conversa: bool, estados: frozenset[str]
    ) -> dict[str, dict]:
        campos: dict[str, dict] = {}
        for acao in self._da_funcao(nome):
            for chave, campo in acao.get("campos", {}).items():
                if conversa or not campo.get("so_conversa"):
                    campos.setdefault(chave, campo)
        botoes = [a["acionar"] for a in self._com_botao(estados)]
        if nome == "tela_acionar" and botoes:
            campos["botao"] = {"enum": botoes, "obrigatorio": True}
        return campos

    def _parametros(
        self, nome: str, funcao: dict, conversa: bool, estados: frozenset[str]
    ) -> Json:
        """União dos campos de todas as ações da função. Só é exigido da IA o que não
        tem pergunta: o que a pessoa não disse vem vazio e a tela pergunta."""
        campos = self._campos(nome, conversa, estados)
        propriedades = {chave: self._tipo(campo) for chave, campo in campos.items()}
        if funcao.get("corrige", nome in _MUDAM_DADO):
            propriedades["corrige"] = _CORRIGE
        exigidos = [
            chave
            for chave, campo in campos.items()
            if campo.get("obrigatorio")
            and chave in _SEMPRE_EXIGIDOS
            and nome != "observacao_escrever"
        ]
        return {"type": "object", "properties": propriedades, "required": exigidos}

    def _exemplos(self, nome: str, estados: frozenset[str]) -> list[str]:
        if nome == "tela_acionar":
            return [
                f'"{a["frases"][0]}" → {a["acionar"]}'
                for a in self._com_botao(estados)
                if a.get("frases")
            ]
        return [
            f'"{frase}"'
            for acao in self._da_funcao(nome)
            if acao.get("grupo") != "controle"
            for frase in acao.get("frases", [])[:FALAS_POR_ACAO]
        ]

    def _montar(
        self,
        nome: str,
        funcao: dict,
        conversa: bool,
        estados: frozenset[str] = frozenset(),
    ) -> Json:
        exemplos = self._exemplos(nome, estados)
        descricao = funcao["descricao"]
        if exemplos:
            descricao += " Ex.: " + "; ".join(exemplos) + "."
        return {
            "type": "function",
            "function": {
                "name": nome,
                "description": descricao,
                "parameters": self._parametros(nome, funcao, conversa, estados),
            },
        }

    # ---- instruções ----
    def _escrever_instrucoes(self, com_aberto: bool, conversa: bool) -> str:
        """Pedido solto lê ``instrucoes``; no meio da conversa vale ``conversa``, mais
        curta, que pode apontar de volta com ``"=instrucoes"``."""
        solto = self.dados["instrucoes"]
        secoes = solto
        if conversa:
            secoes = {
                titulo: solto[titulo] if linhas == "=instrucoes" else linhas
                for titulo, linhas in self.dados["conversa"].items()
            }
        partes = [secoes["intro"]]
        for titulo, linhas in secoes.items():
            if titulo == "intro" or (titulo == "Aberto na tela" and not com_aberto):
                continue
            partes.append("\n".join([titulo, *(f"- {linha}" for linha in linhas)]))
        partes.append(self._fora_do_alcance())
        return "\n\n".join(parte for parte in partes if parte)

    def _fora_do_alcance(self) -> str:
        fora = [
            f'- {a["sobre_o_que"]}: assunto {a["id"].split(".")[-1]}'
            for a in self._acoes
            if "fora" in a
        ]
        if not fora:
            return ""
        titulo = (
            "O que não dá para fazer nem consultar aqui: chame só indisponivel; "
            'não diga que "não há", porque a tela não mostra'
        )
        return "\n".join([titulo, *fora])


@lru_cache(maxsize=1)
def carregar_mapa(caminho: Path = CAMINHO) -> Mapa:
    """Lê o mapa uma vez por processo. Falha não fica guardada: a próxima fala relê.

    Raises:
        MapaInvalido: arquivo ausente, JSON quebrado ou sem as chaves esperadas.
    """
    try:
        return Mapa(json.loads(caminho.read_text(encoding="utf-8")))
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as exc:
        raise MapaInvalido(
            f"mapa de ações ilegível em {caminho}: esperado um JSON com acoes, "
            f"funcoes, tipos, instrucoes e conversa ({type(exc).__name__}: {exc})"
        ) from exc
