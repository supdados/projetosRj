"""Junta mapa, IA e registro num objeto só por processo, trocável nos testes."""

from __future__ import annotations

import json
import logging
import threading
from collections.abc import Callable, Iterator
from functools import cached_property
from pathlib import Path
from typing import Protocol

from flask import Flask

from services.assistente.conexoes import Conexoes, Credenciais, FalhaIBM
from services.assistente.fluxo import Evento, LeitorDeFluxo
from services.assistente.ibm import Funcoes, Mensagens, Watsonx
from services.assistente.instrucoes import PedidoDeAcao, hoje_em_brasilia, mensagens
from services.assistente.mapa import Mapa, carregar_mapa
from services.assistente.registro import Registro
from services.assistente.sessoes import Sessoes

# Cada fala ocupa até duas conexões com a IBM e, fora do gevent, três threads.
MAX_FALAS_AO_MESMO_TEMPO = 20
_LOTADO = "Muita gente usando o assistente agora. Tente de novo em instantes."
_PAROU = "A IA parou no meio. Tente de novo."
_EXTENSAO = "assistente"

_logger = logging.getLogger(__name__)
_trava_de_montagem = threading.Lock()


class ClienteIA(Protocol):
    """O que o serviço usa da IBM (``Watsonx``; fake nomeado nos testes)."""

    def acordar(self, mensagens: Mensagens, funcoes: Funcoes) -> None: ...

    def agir(
        self,
        mensagens: Mensagens,
        funcoes: Funcoes,
        vivo: Callable[[], bool],
        segunda: bool,
    ) -> Iterator[Evento]: ...


def _linha(evento: Evento) -> bytes:
    return json.dumps(evento, ensure_ascii=False).encode() + b"\n"


def _erro(mensagem: str) -> bytes:
    return _linha({"t": "erro", "mensagem": mensagem})


class Assistente:
    """Ex.: ``Assistente(ibm, mapa, raiz).agir(pedido, vivo)`` → linhas NDJSON."""

    def __init__(
        self,
        ibm: ClienteIA,
        mapa: Mapa,
        raiz: Path,
        *,
        segredos: tuple[str, ...] = (),
        vagas: int = MAX_FALAS_AO_MESMO_TEMPO,
    ) -> None:
        self._ibm, self._mapa, self._raiz = ibm, mapa, raiz
        self._vagas = threading.BoundedSemaphore(vagas)
        self.sessoes = Sessoes(raiz, segredos)

    @cached_property
    def registro(self) -> Registro:
        return Registro(self._raiz / "registro.jsonl", self._mapa)

    def acordar(self) -> None:
        """Adianta token, conexão e instruções, sem esperar por eles."""
        vazio = PedidoDeAcao("oi", "", "")
        self._ibm.acordar(
            mensagens(self._mapa, vazio, hoje_em_brasilia()), self._mapa.funcoes(())
        )

    def agir(self, pedido: PedidoDeAcao, vivo: Callable[[], bool]) -> Iterator[bytes]:
        """Uma linha por evento, assim que ele chega. Falha também é linha: a página já
        está lendo o fluxo e mostra a mensagem como está."""
        conversa = bool(pedido.conversa)
        textos = mensagens(self._mapa, pedido, hoje_em_brasilia())
        funcoes = self._mapa.funcoes(pedido.estados, conversa=conversa)
        # A vaga é tomada dentro do gerador: se a pessoa sumir antes da primeira
        # linha, ele nem começa, e uma vaga tomada fora nunca seria devolvida.
        if not self._vagas.acquire(blocking=False):
            yield _erro(_LOTADO)
            return
        fluxo = self._ibm.agir(textos, funcoes, vivo, pedido.segunda)
        try:
            yield from map(_linha, fluxo)
        except FalhaIBM as falha:
            yield _erro(str(falha))
        except Exception as exc:
            # Só o tipo: a mensagem da exceção pode trazer o que a pessoa disse.
            _logger.error(
                json.dumps({"event": "assistente_falhou", "erro": type(exc).__name__})
            )
            yield _erro(_PAROU)
        finally:
            fluxo.close()
            self._vagas.release()


def _montar(app: Flask) -> Assistente:
    credenciais, mapa = Credenciais.do_ambiente(), carregar_mapa()
    ibm = Watsonx(Conexoes(credenciais), credenciais.projeto, LeitorDeFluxo(mapa.nomes))
    return Assistente(
        ibm,
        mapa,
        Path(app.instance_path) / "assistente",
        segredos=(credenciais.chave, credenciais.projeto),
    )


def assistente_do(app: Flask) -> Assistente:
    """O assistente deste processo, montado no primeiro uso.

    No primeiro uso, e não no boot: as travas e conexões têm de nascer no worker, já
    depois do fork e do remendo do gevent, e desligado ele não custa nada.

    Raises:
        MapaInvalido: ``acoes.json`` ausente ou quebrado.
    """
    if _EXTENSAO not in app.extensions:
        with _trava_de_montagem:
            if _EXTENSAO not in app.extensions:
                app.extensions[_EXTENSAO] = _montar(app)
    return app.extensions[_EXTENSAO]
