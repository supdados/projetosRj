"""IBM de mentira para o assistente: nada sai para a rede."""

from __future__ import annotations

import json
import time
from collections.abc import Callable, Iterator

from services.assistente.conexoes import Conexoes, Credenciais, FalhaIBM

MAPA_MINIMO: dict = {
    "tipos": {"texto": {"type": "string"}},
    "funcoes": {
        "desfazer": {"descricao": "Desfaz."},
        "responder": {"descricao": "Responde."},
        "etapa_atualizar": {"descricao": "Muda a etapa.", "so_se": "etapas"},
    },
    "acoes": [
        {
            "id": "etapa.nome",
            "grupo": "etapas",
            "funcao": "etapa_atualizar",
            "campos": {"nome": {"tipo": "texto"}},
            "frases": ["renomeia a etapa"],
        },
        {"id": "fora.cor", "fora": True, "sobre_o_que": "Mudar cor"},
    ],
    "instrucoes": {"intro": "Você opera a tela.", "Como agir": ["Aja só no pedido."]},
    "conversa": {"intro": "Continua.", "Como agir": "=instrucoes"},
    "palavras": {"neutras": "a o de"},
    "partes": {},
}

FUNCAO = {"t": "funcao", "nome": "desfazer", "args": {}}
FIM = {"t": "fim", "modelo": "falso", "reserva": ""}


class IBMFalsa:
    """Implementa ``ClienteIA``: devolve os eventos dados e anota o que recebeu."""

    def __init__(self, eventos: list[object] | None = None) -> None:
        self.eventos = [FUNCAO, FIM] if eventos is None else eventos
        self.pedidos: list[tuple[list, list, bool]] = []
        self.acordou = self.fechou = 0

    def acordar(self, mensagens: list, funcoes: list) -> None:
        self.acordou += 1

    def agir(
        self, mensagens: list, funcoes: list, vivo: Callable[[], bool], segunda: bool
    ) -> Iterator[dict]:
        self.pedidos.append((mensagens, funcoes, segunda))
        try:
            for evento in self.eventos:
                if isinstance(evento, Exception):
                    raise evento
                yield evento
        finally:
            self.fechou += 1


class RespostaFalsa:
    """Resposta da IBM em SSE que só começa depois de ``espera`` segundos."""

    status = 200

    def __init__(self, linhas: list[bytes], espera: float) -> None:
        self._linhas, self._espera = linhas, espera

    def __iter__(self) -> Iterator[bytes]:
        time.sleep(self._espera)
        return iter(self._linhas)

    def read(self, *_tamanho: int) -> bytes:
        return b""


class ConexaoFalsa:
    """O bastante de ``HTTPConnection`` para o corredor guardar e fechar."""

    sock = None

    def close(self) -> None:
        pass


class ConexoesFalsas(Conexoes):
    """Cada modelo com seu comportamento: ``{modelo: (linhas ou falha, segundos)}``."""

    def __init__(self, comportamento: dict[str, tuple[object, float]]) -> None:
        super().__init__(Credenciais("chave", "projeto"))
        self._comportamento = comportamento
        self.usados: list[tuple[str, int]] = []

    def pedir(self, corpo: bytes, guardar: Callable) -> tuple:
        pedido = json.loads(corpo)
        self.usados.append((pedido["model_id"], pedido["max_tokens"]))
        saida, espera = self._comportamento[pedido["model_id"]]
        guardar(ConexaoFalsa())
        if isinstance(saida, FalhaIBM):
            time.sleep(espera)
            raise saida
        return ConexaoFalsa(), RespostaFalsa(saida, espera)


def linhas_sse(*deltas: dict) -> list[bytes]:
    """``linhas_sse({"content": "oi"})`` → as linhas ``data:`` que a IBM mandaria."""
    return [
        ("data: " + json.dumps({"choices": [{"delta": delta}]})).encode()
        for delta in deltas
    ]


def chamada(nome: str, args: str, indice: int = 0) -> dict:
    """Um pedaço de chamada de função, no formato da IBM."""
    funcao = {"name": nome, "arguments": args}
    return {"tool_calls": [{"index": indice, "function": funcao}]}
