"""Credencial, token e conexões com a IBM, divididos por todas as pessoas do processo."""

from __future__ import annotations

import http.client
import json
import os
import select
import threading
import time
import urllib.parse
from collections.abc import Callable
from dataclasses import dataclass, field

from services.ai.watsonx_client import WATSONX_URL_PADRAO

Conexao = http.client.HTTPConnection

CAMINHO = "/ml/v1/text/chat_stream?version=2025-02-11"
_SERVIDOR_DO_TOKEN = "iam.cloud.ibm.com"
_ESPERA_DA_REDE = 20
_TENTATIVAS = 4
_MAX_GUARDADAS = 8
# Um firewall no caminho pode esquecer a conexão parada sem avisar nenhum dos lados.
_MAX_PARADA = 120.0


class FalhaIBM(Exception):
    """Mensagem já pronta para a pessoa ler; nunca leva a chave nem o corpo da resposta."""


@dataclass(frozen=True)
class Credenciais:
    """As mesmas ``WATSONX_*`` do resto do app; fora do ``repr`` para não irem a log."""

    chave: str = field(repr=False)
    projeto: str = field(repr=False)
    url: str = WATSONX_URL_PADRAO

    @classmethod
    def do_ambiente(cls) -> "Credenciais":
        return cls(
            chave=os.environ.get("WATSONX_API_KEY", ""),
            projeto=os.environ.get("WATSONX_PROJECT_ID", ""),
            url=os.environ.get("WATSONX_URL") or WATSONX_URL_PADRAO,
        )


def tem_algo_a_ler(sock: object) -> bool:
    """Sem esperar: chegou dado ou o outro lado fechou?

    ``poll`` e não ``select``: este falha com descritor acima de 1023, comum num
    worker gevent cheio.
    """
    vigia = select.poll()
    vigia.register(sock, select.POLLIN)
    return bool(vigia.poll(0))


class Conexoes:
    """Token renovado antes de vencer e conexões prontas para a próxima fala.

    ``conectar`` e ``pedir_token`` são trocáveis para o teste não sair para a rede.
    """

    def __init__(
        self,
        credenciais: Credenciais,
        *,
        conectar: Callable[[], Conexao] | None = None,
        pedir_token: Callable[[], tuple[str, int]] | None = None,
    ) -> None:
        self._chave = credenciais.chave
        self._host = urllib.parse.urlparse(credenciais.url).netloc
        self._conectar = conectar or self._abrir
        self._pedir_token = pedir_token or self._token_da_ibm
        self._token, self._vence = "", 0.0
        self._trava_do_token = threading.Lock()
        self._guardadas: list[tuple[float, Conexao]] = []
        self._trava = threading.Lock()

    # ---- token ----
    def _token_da_ibm(self) -> tuple[str, int]:
        corpo = urllib.parse.urlencode(
            {
                "grant_type": "urn:ibm:params:oauth:grant-type:apikey",
                "apikey": self._chave,
            }
        )
        con = http.client.HTTPSConnection(_SERVIDOR_DO_TOKEN, timeout=_ESPERA_DA_REDE)
        try:
            con.request(
                "POST",
                "/identity/token",
                corpo,
                {"Content-Type": "application/x-www-form-urlencoded"},
            )
            resposta = con.getresponse()
            texto = resposta.read()
        except (OSError, http.client.HTTPException) as exc:
            raise FalhaIBM("Sem conexão com a IA. Tente de novo.") from exc
        finally:
            con.close()
        if resposta.status != 200:
            raise FalhaIBM(f"A IBM recusou a chave de acesso ({resposta.status}).")
        dados = json.loads(texto)
        return dados["access_token"], int(dados["expires_in"])

    def _token_valido(self) -> str:
        with self._trava_do_token:
            if time.time() > self._vence - 60:
                self._token, dura = self._pedir_token()
                self._vence = time.time() + dura
            return self._token

    # ---- conexões ----
    def _abrir(self) -> Conexao:
        con = http.client.HTTPSConnection(self._host, timeout=_ESPERA_DA_REDE)
        con.connect()
        return con

    def devolver(self, con: Conexao) -> None:
        """Guarda para a próxima fala uma conexão com a resposta lida até o fim."""
        with self._trava:
            if len(self._guardadas) < _MAX_GUARDADAS:
                self._guardadas.append((time.time(), con))
                return
        con.close()

    def _guardada(self) -> Conexao | None:
        while True:
            with self._trava:
                if not self._guardadas:
                    return None
                desde, con = self._guardadas.pop()
            parada = time.time() - desde > _MAX_PARADA
            if not parada and con.sock and not tem_algo_a_ler(con.sock):
                return con
            con.close()

    def pedir(
        self, corpo: bytes, guardar: Callable[[Conexao | None], bool]
    ) -> tuple[Conexao, http.client.HTTPResponse]:
        """Manda o pedido e devolve a conexão com a resposta pronta para ler.

        ``guardar`` recebe a conexão antes da espera, para quem cancela poder
        cortá-la, e devolve ``False`` quando ninguém espera mais.

        Raises:
            FalhaIBM: com o texto que a pessoa vai ler.
        """
        cabecalhos = {
            "Authorization": f"Bearer {self._token_valido()}",
            "Content-Type": "application/json",
            "Accept": "text/event-stream",
        }
        for tentativa in range(_TENTATIVAS):
            ultima = tentativa == _TENTATIVAS - 1
            try:
                # Só a primeira usa conexão guardada: a IBM pode tê-la fechado.
                con = (self._guardada() if not tentativa else None) or self._conectar()
                if not guardar(con):
                    con.close()
                    raise FalhaIBM("Interrompido.")
                con.request("POST", CAMINHO, corpo, cabecalhos)
                resposta = con.getresponse()
            except (OSError, http.client.HTTPException) as exc:
                if ultima or not guardar(None):
                    raise FalhaIBM("Sem conexão com a IA. Tente de novo.") from exc
                continue
            if resposta.status == 200:
                return con, resposta
            resposta.read()
            con.close()
            if resposta.status != 429:
                raise FalhaIBM(f"A IA não respondeu ({resposta.status}).")
            if not ultima:
                time.sleep(0.8 * (tentativa + 1))
        raise FalhaIBM("Muitos pedidos seguidos à IA. Espere um pouco.")
