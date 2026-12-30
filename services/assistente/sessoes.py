"""Registro completo de cada sessão da página: o que foi dito, o que se entendeu, o som.

    <raiz>/sessoes/<sessão>/eventos.jsonl      uma linha por acontecimento, na ordem
    <raiz>/sessoes/<sessão>/sons/fala-003.wav  mono, 16 kHz, 16 bits; bate com "fala": 3
    <raiz>/sessoes/<sessão>/falas.jsonl        {"audio", "text", "id"}, o formato que o
                                               treino do reconhecedor lê
    <raiz>/sessoes/<sessão>/dono               id do usuário; ninguém mais escreve nela

Só existe com ``ASSISTENTE_REGISTRO`` ligado. Só o dono do serviço lê (0700 e 0600),
nada disto tem endereço no servidor, e some em 90 dias. Nada fica na memória: cada
pedaço pode cair num worker diferente. A leitura é de ``scripts/assistente/ver_sessao.py``.
"""

from __future__ import annotations

import json
import re
import shutil
import time
import wave
from collections.abc import Sequence
from dataclasses import dataclass
from io import BytesIO
from pathlib import Path

from services.assistente.arquivos import (
    acrescentar,
    pasta_privada,
    substituir,
    trava,
)

NOME_DA_SESSAO = re.compile(r"\d{8}-\d{6}-[0-9a-f]{6}")
DIAS, UM_DIA = 90, 86400
_TETO_DE_EVENTOS = 30_000_000
_MAX_EVENTOS_POR_LOTE = 2000
_TAXA = 16000
_MAIOR_FALA = _TAXA * 2 * 180  # três minutos numa fala só é microfone esquecido
_ABANDONADA = 60
_PARTE = re.compile(r"fala-(\d+)\.parte-(\d+)(\.fim)?")


@dataclass(frozen=True)
class PedacoDeFala:
    """Meio segundo de som; os pedaços de uma fala podem chegar trocados."""

    sessao: str
    fala: int
    parte: int
    fim: bool
    teste: bool

    @classmethod
    def da_busca(cls, busca: dict[str, str]) -> "PedacoDeFala | None":
        """``None`` quando a busca não tem a forma ``sessao=…&fala=3&parte=1&fim=0``."""
        numeros = [busca.get(k, "") for k in ("fala", "parte")]
        if not NOME_DA_SESSAO.fullmatch(busca.get("sessao", "")):
            return None
        if not all(re.fullmatch(r"[0-9]{1,5}", n) for n in numeros):
            return None
        fala, parte = map(int, numeros)
        return cls(
            busca["sessao"],
            fala,
            parte,
            busca.get("fim") == "1",
            busca.get("teste") == "1",
        )


# ---- som ----
def _partes(sons: Path, fala: int) -> list[tuple[int, bool, Path]]:
    achadas = []
    for arquivo in sons.glob(f"fala-{fala:03d}.parte-*"):
        if m := _PARTE.fullmatch(arquivo.name):
            achadas.append((int(m[2]), bool(m[3]), arquivo))
    return sorted(achadas)


def _montar_wav(sons: Path, fala: int) -> bool:
    """Junta os pedaços que há num WAV. ``False`` se não havia som nenhum."""
    partes = _partes(sons, fala)
    dados = b"".join(arquivo.read_bytes() for _, _, arquivo in partes)
    dados = dados[: len(dados) // 2 * 2]
    if dados:
        saida = BytesIO()
        with wave.open(saida, "wb") as onda:
            onda.setnchannels(1)
            onda.setsampwidth(2)
            onda.setframerate(_TAXA)
            onda.writeframes(dados)
        substituir(sons / f"fala-{fala:03d}.wav", saida.getvalue())
    for _, _, arquivo in partes:
        arquivo.unlink()
    return bool(dados)


def _guardar_parte(sons: Path, pedaco: PedacoDeFala, dados: bytes) -> bool:
    """``True`` quando este era o pedaço que faltava e o WAV foi fechado."""
    if (sons / f"fala-{pedaco.fala:03d}.wav").exists():
        return False
    ja = sum(arquivo.stat().st_size for _, _, arquivo in _partes(sons, pedaco.fala))
    nome = f"fala-{pedaco.fala:03d}.parte-{pedaco.parte:05d}"
    destino = sons / (nome + (".fim" if pedaco.fim else ""))
    # Além do teto o pedaço entra vazio: a contagem precisa dele para fechar.
    substituir(destino, dados if ja + len(dados) <= _MAIOR_FALA else b"")
    partes = _partes(sons, pedaco.fala)
    ultima, tem_fim, _ = partes[-1]
    return tem_fim and len(partes) == ultima and _montar_wav(sons, pedaco.fala)


# ---- texto ----
def ler_jsonl(arquivo: Path) -> list[dict]:
    """As linhas inteiras do arquivo; a que uma queda cortou no meio é pulada."""
    if not arquivo.exists():
        return []
    linhas = []
    for linha in arquivo.read_text(encoding="utf-8").splitlines():
        try:
            lida = json.loads(linha)
        except ValueError:
            continue
        if isinstance(lida, dict):
            linhas.append(lida)
    return linhas


def _em_linhas(objetos: Sequence[dict]) -> bytes:
    return "".join(json.dumps(o, ensure_ascii=False) + "\n" for o in objetos).encode()


def _linha_de_treino(sessao: str, evento: dict) -> dict:
    fala = int(evento["fala"])
    texto = evento.get("final") or evento["versoes"][-1][1]
    return {
        "audio": f"sons/fala-{fala:03d}.wav",
        "text": texto,
        "id": f"{sessao}-{fala:03d}",
        "fonte": "ouvido",
    }


def _atualizar_treino(pasta: Path) -> None:
    """Acrescenta a ``falas.jsonl`` cada fala que já tem texto e som e ainda não está lá."""
    citadas = {linha.get("id") for linha in ler_jsonl(pasta / "falas.jsonl")}
    novas: dict[str, dict] = {}
    for evento in ler_jsonl(pasta / "eventos.jsonl"):
        if evento.get("q") != "ouvido" or not evento.get("versoes"):
            continue
        try:
            linha = _linha_de_treino(pasta.name, evento)
        except (KeyError, TypeError, ValueError, IndexError):
            continue  # evento malformado não pode impedir os outros
        if linha["id"] not in citadas and (pasta / linha["audio"]).exists():
            novas[linha["id"]] = linha
    if novas:
        acrescentar(pasta / "falas.jsonl", _em_linhas(list(novas.values())))


class Sessoes:
    """Escrita das sessões. Ex.: ``Sessoes(raiz, segredos).anotar(corpo, dono=7)``."""

    def __init__(self, raiz: Path, segredos: Sequence[str] = ()) -> None:
        self._raiz = raiz
        self._segredos = [s for s in segredos if s]
        self._limpou = 0.0

    def limpar_de_vez_em_quando(self) -> None:
        """Quatro vezes por dia, no embalo de um pedido: não há processo só para isto."""
        if time.time() - self._limpou < UM_DIA / 4:
            return
        self._limpou = time.time()
        for nome in ("sessoes", "sessoes-teste"):
            limpar(self._raiz / nome)

    def _pasta(self, sessao: str, teste: bool, dono: int) -> Path | None:
        """A pasta da sessão, ou ``None`` se ela é de outra pessoa.

        Página aberta por teste automático nunca entra na pasta das pessoas.
        """
        grupo = pasta_privada(self._raiz) / ("sessoes-teste" if teste else "sessoes")
        pasta = pasta_privada(pasta_privada(grupo) / sessao)
        with trava(pasta):
            marca = pasta / "dono"
            if not marca.exists():
                substituir(marca, str(dono).encode())
            return pasta if marca.read_text() == str(dono) else None

    def anotar(self, bruto: bytes, dono: int) -> None:
        """Um lote de acontecimentos; o que vier malformado é descartado em silêncio."""
        try:
            corpo = json.loads(bruto)
            sessao, eventos = str(corpo["sessao"]), corpo["eventos"]
        except (ValueError, KeyError, TypeError, RecursionError):
            return
        if not NOME_DA_SESSAO.fullmatch(sessao) or not isinstance(eventos, list):
            return
        validos = [
            e
            for e in eventos[:_MAX_EVENTOS_POR_LOTE]
            if isinstance(e, dict) and isinstance(e.get("q"), str)
        ]
        linhas = [_em_linhas([e]) for e in validos]
        limpas = [x for x in linhas if not any(s.encode() in x for s in self._segredos)]
        if pasta := self._pasta(sessao, corpo.get("teste") is True, dono):
            self._gravar(
                pasta, limpas, tem_fala=any(e["q"] == "ouvido" for e in validos)
            )

    @staticmethod
    def _gravar(pasta: Path, linhas: list[bytes], tem_fala: bool) -> None:
        arquivo = pasta / "eventos.jsonl"
        with trava(pasta):
            if arquivo.exists() and arquivo.stat().st_size > _TETO_DE_EVENTOS:
                return
            acrescentar(arquivo, b"".join(linhas))
            if tem_fala:
                _atualizar_treino(pasta)

    def som(self, pedaco: PedacoDeFala, dados: bytes, dono: int) -> None:
        """Guarda um pedaço; com todos aqui, fecha o WAV e o casa com o texto."""
        pasta = self._pasta(pedaco.sessao, pedaco.teste, dono)
        if not pasta:
            return
        with trava(pasta):
            sons = pasta_privada(pasta / "sons")
            if _guardar_parte(sons, pedaco, dados):
                _atualizar_treino(pasta)


# ---- leitura e limpeza ----
def fechar_abertas(pasta: Path) -> None:
    """Fala que ficou no meio, porque a página fechou, vira WAV com o que chegou.

    Só mexe no que está parado há mais de um minuto.
    """
    sons = pasta / "sons"
    paradas: dict[int, float] = {}
    for arquivo in sons.glob("*.parte-*"):
        if m := _PARTE.fullmatch(arquivo.name):
            fala = int(m[1])
            paradas[fala] = max(paradas.get(fala, 0.0), arquivo.stat().st_mtime)
    prontas = [f for f, quando in paradas.items() if time.time() - quando > _ABANDONADA]
    if not prontas:
        return
    with trava(pasta):
        for fala in prontas:
            _montar_wav(sons, fala)
        _atualizar_treino(pasta)


def listar(pasta: Path) -> list[Path]:
    """As sessões de uma pasta, da mais nova para a mais velha."""
    if not pasta.exists():
        return []
    sessoes = [p for p in pasta.iterdir() if NOME_DA_SESSAO.fullmatch(p.name)]
    return sorted((p for p in sessoes if p.is_dir()), reverse=True)


def limpar(pasta: Path, agora: float | None = None) -> list[str]:
    """Apaga as sessões com mais de 90 dias, texto e som juntos.

    A idade vem do nome, não da data do arquivo.
    """
    limite = time.strftime(
        "%Y%m%d-%H%M%S", time.localtime((agora or time.time()) - DIAS * UM_DIA)
    )
    velhas = [p for p in listar(pasta) if p.name[:15] < limite]
    for velha in velhas:
        shutil.rmtree(velha, ignore_errors=True)
    return [p.name for p in velhas]
