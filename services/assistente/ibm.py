"""Pedido à IA com um modelo principal e um de reserva, sem deixar ninguém esperando."""

from __future__ import annotations

import http.client
import json
import queue
import socket
import threading
import time
from collections.abc import Callable, Iterator, Sequence
from dataclasses import dataclass

from services.assistente.conexoes import Conexao, Conexoes, FalhaIBM
from services.assistente.fluxo import Evento, LeitorDeFluxo

Mensagens = list[dict[str, str]]
Funcoes = list[dict[str, object]]

# Medidos em 29/12/2026 no protótipo, com 381 falas.
PRINCIPAL = "mistralai/mistral-small-3-1-24b-instruct-2503"
RESERVA = "meta-llama/llama-4-maverick-17b-128e-instruct-fp8"
_MAX_TOKENS = 2500
_INTERVALO_DE_AQUECER = 60.0
_PAROU_NO_MEIO = "A IA parou no meio. Tente de novo."


class Vazia(FalhaIBM):
    """Terminou sem função e sem texto."""


@dataclass(frozen=True)
class Prazos:
    """Segundos. ``demora`` é o dobro do pior caso medido do principal (1,4 s)."""

    demora: float = 2.5  # sem resposta do principal, a reserva entra
    descanso: float = 60.0  # principal lento fica atrás da reserva por este tempo
    desiste: float = 12.0  # nada útil de nenhum dos dois
    calado: float = 10.0  # parou no meio


def _apelido(modelo: str) -> str:
    return modelo.split("/")[-1]


class Watsonx:
    """Uma por processo, para todas as pessoas: a velocidade da IBM vale para todos.

    O principal responde sempre, para a mesma frase dar o mesmo resultado. A reserva
    só entra se ele falhar, vier vazio ou demorar.
    """

    def __init__(
        self,
        conexoes: Conexoes,
        projeto: str,
        leitor: LeitorDeFluxo,
        *,
        prazos: Prazos = Prazos(),
        modelos: Sequence[str] = (PRINCIPAL, RESERVA),
    ) -> None:
        self.conexoes, self.leitor, self.prazos = conexoes, leitor, prazos
        self._projeto, self._modelos = projeto, tuple(modelos)
        self._acordado = 0.0
        self._lento_ate = 0.0  # até quando a reserva vai na frente
        self._trava = threading.Lock()

    def acordar(self, mensagens: Mensagens, funcoes: Funcoes) -> None:
        """Pedido mínimo com as mesmas instruções e funções: a próxima
        fala não paga a partida fria. Volta na hora; no máximo um por minuto."""
        with self._trava:
            if time.time() - self._acordado < _INTERVALO_DE_AQUECER:
                return
            self._acordado = time.time()
        self._medir(self._modelos, mensagens, funcoes)

    def agir(
        self,
        mensagens: Mensagens,
        funcoes: Funcoes,
        vivo: Callable[[], bool] = lambda: True,
        segunda: bool = False,
    ) -> Iterator[Evento]:
        """Eventos de um modelo só. O último é ``{"t": "fim", "modelo", "reserva"}``,
        com o motivo de a reserva ter entrado.

        ``vivo`` diz se ainda há alguém esperando: pedido cancelado não ocupa a IBM.
        ``segunda``: a página desconfiou da primeira leitura; a reserva vai na frente.
        """
        self._acordado = time.time()
        lento = time.time() < self._lento_ate
        ordem = self._modelos[::-1] if segunda or lento else self._modelos
        if lento and not segunda:
            # A fila dele pode ter acabado.
            self._medir(self._modelos[:1], mensagens, funcoes)
        motivo = "segunda leitura" if segunda else "principal lento" if lento else ""
        corpos = [(m, self._corpo(m, mensagens, _MAX_TOKENS, funcoes)) for m in ordem]
        try:
            yield from Corrida(self, corpos, motivo, vivo).eventos()
        finally:
            if ordem[0] == self._modelos[0] and time.time() < self._lento_ate:
                # Um atraso solto não pode deixar a reserva na frente por um minuto.
                self._medir(self._modelos[:1], mensagens, funcoes)

    def anotar_tempo(self, modelo: str, segundos: float) -> None:
        """Só o principal interessa: lento põe a reserva na frente, rápido o devolve."""
        if modelo == self._modelos[0]:
            lento = segundos > self.prazos.demora
            self._lento_ate = time.time() + self.prazos.descanso if lento else 0.0

    def _corpo(
        self,
        modelo: str,
        mensagens: Mensagens,
        limite: int,
        funcoes: Funcoes,
    ) -> bytes:
        corpo = {
            "model_id": modelo,
            "project_id": self._projeto,
            "messages": mensagens,
            "tools": funcoes,
            "tool_choice_option": "auto",
            "max_tokens": limite,
            "temperature": 0,
        }
        return json.dumps(corpo).encode()

    def _medir(
        self, modelos: Sequence[str], mensagens: Mensagens, funcoes: Funcoes
    ) -> None:
        for modelo in modelos:
            threading.Thread(
                target=self._acordar_um, args=(modelo, mensagens, funcoes), daemon=True
            ).start()

    def _acordar_um(self, modelo: str, mensagens: Mensagens, funcoes: Funcoes) -> None:
        inicio = time.time()
        try:
            corpo = self._corpo(modelo, mensagens, 1, funcoes)
            con, resposta = self.conexoes.pedir(corpo, lambda _con: True)
            resposta.read()
        except (FalhaIBM, OSError, http.client.HTTPException):
            return  # é só um adiantamento: a fala de verdade dirá o que houve
        self.anotar_tempo(modelo, time.time() - inicio)
        self.conexoes.devolver(con)


class Corrida:
    """Uma fala: larga o primeiro modelo, chama o outro se preciso e segue um só."""

    def __init__(
        self,
        ibm: Watsonx,
        corpos: list[tuple[str, bytes]],
        motivo: str,
        vivo: Callable[[], bool],
    ) -> None:
        self._prazos, self._motivo, self._vivo = ibm.prazos, motivo, vivo
        self._chegada: queue.Queue = queue.Queue()
        self._corredores = [Corredor(ibm, m, c, self._chegada) for m, c in corpos]
        self._largaram = self._falhas = 0
        self._dono: Corredor | None = None
        self._desde = time.time()

    def eventos(self) -> Iterator[Evento]:
        self._largar("")
        try:
            while True:
                try:
                    quem, evento = self._chegada.get(timeout=0.2)
                except queue.Empty:
                    if not self._vivo():
                        return
                    self._conferir_prazos()
                    continue
                if self._dono and quem is not self._dono:
                    continue
                if evento is None and not self._dono:
                    # A IBM às vezes gera a chamada e não entrega nada.
                    evento = Vazia()
                if isinstance(evento, FalhaIBM):
                    if not self._acabou_em_falha(evento):
                        continue
                    if not isinstance(evento, Vazia):
                        raise evento
                    evento = None
                if evento is None:
                    yield self._fim(quem)
                    return
                self._seguir(quem)
                yield evento
        finally:
            for corredor in self._corredores:
                corredor.parar()

    def _largar(self, motivo: str) -> None:
        self._motivo = self._motivo or motivo
        self._corredores[self._largaram].start()
        self._largaram += 1

    def _falta_largar(self) -> bool:
        return self._largaram < len(self._corredores)

    def _conferir_prazos(self) -> None:
        espera = time.time() - self._desde
        if not self._dono and self._falta_largar() and espera > self._prazos.demora:
            self._largar("demora")
        elif espera > (self._prazos.calado if self._dono else self._prazos.desiste):
            raise FalhaIBM("A IA demorou demais. Tente de novo.")

    def _acabou_em_falha(self, falha: FalhaIBM) -> bool:
        """``False`` enquanto o outro modelo ainda pode responder."""
        self._falhas += 1
        if self._dono or self._falhas == len(self._corredores):
            return True
        if self._falta_largar():
            self._largar("vazia" if isinstance(falha, Vazia) else "falha")
        return False

    def _seguir(self, quem: Corredor) -> None:
        self._desde = time.time()
        if self._dono:
            return
        self._dono = quem
        for corredor in self._corredores:
            if corredor is not quem:
                corredor.parar()

    def _fim(self, quem: Corredor) -> Evento:
        return {"t": "fim", "modelo": _apelido(quem.modelo), "reserva": self._motivo}


class Corredor(threading.Thread):
    """Um pedido a um modelo. Põe na fila cada evento, depois ``None`` ou a falha."""

    def __init__(
        self, ibm: Watsonx, modelo: str, corpo: bytes, chegada: queue.Queue
    ) -> None:
        super().__init__(daemon=True)
        self.modelo = modelo
        self._ibm, self._corpo, self._chegada = ibm, corpo, chegada
        self._inicio, self._respondeu, self._parou = 0.0, False, False
        self._con: Conexao | None = None
        # À parte: com "Connection: close" o http.client solta o socket da conexão
        # antes da leitura, e não haveria o que cortar.
        self._sock: socket.socket | None = None

    def parar(self) -> None:
        self._parou = True
        esperou = time.time() - self._inicio if self._inicio else 0.0
        if not self._respondeu and esperou > self._ibm.prazos.demora:
            self._ibm.anotar_tempo(self.modelo, esperou)  # demorou pelo menos isto
        sock = self._sock
        if sock:
            try:
                sock.shutdown(socket.SHUT_RDWR)  # solta a leitura que espera
            except OSError:
                pass  # o outro lado já tinha fechado

    def run(self) -> None:
        self._inicio = time.time()
        try:
            self._correr()
        except FalhaIBM as falha:
            self._chegada.put((self, falha))
        except Exception:  # cortar a conexão no meio da leitura dá erros variados
            if not self._parou:
                self._chegada.put((self, FalhaIBM(_PAROU_NO_MEIO)))
        finally:
            if self._con:
                self._con.close()

    def _correr(self) -> None:
        _, resposta = self._ibm.conexoes.pedir(self._corpo, self._guardar)
        for evento in self._ibm.leitor.ler(resposta):
            if self._parou:
                return
            if not self._respondeu:
                self._respondeu = True
                self._ibm.anotar_tempo(self.modelo, time.time() - self._inicio)
            self._chegada.put((self, evento))
        if not self._parou and not resposta.read(1):
            inteira, self._con, self._sock = self._con, None, None
            self._ibm.conexoes.devolver(inteira)
        self._chegada.put((self, None))

    def _guardar(self, con: Conexao | None) -> bool:
        self._con = con
        self._sock = con.sock if con else None
        return not self._parou
