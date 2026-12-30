"""Registro das sessões do assistente: som, texto, dono, idade, máscara e leitura."""

from __future__ import annotations

import json
import os
import stat
import sys
import time
import wave
from pathlib import Path

import pytest

from services.assistente.mapa import Mapa
from services.assistente.registro import Mascarador, Registro
from services.assistente.sessoes import (
    PedacoDeFala,
    Sessoes,
    fechar_abertas,
    ler_jsonl,
    limpar,
)
from tests.assistente_fakes import MAPA_MINIMO

SCRIPTS = Path(__file__).resolve().parents[1] / "scripts" / "assistente"
ID = time.strftime("%Y%m%d-%H%M%S-") + "abcdef"
DONO = 7
PARTES = [bytes([n, 0]) * 800 for n in (1, 2, 3)]


def _pedaco(fala: int, parte: int, fim: bool = False) -> PedacoDeFala:
    return PedacoDeFala(ID, fala, parte, fim, teste=False)


def _lote(*eventos: dict, sessao: str = ID, **mais: object) -> bytes:
    numerados = [{"i": i, "t": i * 1000, **e} for i, e in enumerate(eventos, 1)]
    return json.dumps({"sessao": sessao, "eventos": numerados, **mais}).encode()


def _ouvido(fala: int) -> dict:
    return {"q": "ouvido", "fala": fala, "versoes": [[1, f"fala {fala}"]]}


def _modo(caminho: Path) -> int:
    return stat.S_IMODE(caminho.stat().st_mode)


def test_pedacos_trocados_e_em_workers_diferentes_viram_um_wav(tmp_path):
    um, outro = Sessoes(tmp_path), Sessoes(tmp_path)  # cada um, um worker

    um.som(_pedaco(1, 2), PARTES[1], DONO)
    outro.som(_pedaco(1, 3, fim=True), PARTES[2], DONO)
    um.anotar(_lote(_ouvido(1)), DONO)
    outro.som(_pedaco(1, 1), PARTES[0], DONO)

    pasta = tmp_path / "sessoes" / ID
    arquivo = pasta / "sons" / "fala-001.wav"
    with wave.open(str(arquivo)) as onda:
        assert onda.getframerate() == 16000
        assert onda.readframes(9999) == b"".join(PARTES)
    assert os.listdir(pasta / "sons") == ["fala-001.wav"]
    assert _modo(arquivo) == 0o600 and _modo(pasta) == 0o700
    treino = ler_jsonl(pasta / "falas.jsonl")
    assert [x["audio"] for x in treino] == ["sons/fala-001.wav"]


def test_fala_interrompida_nao_se_perde(tmp_path):
    sessoes, pasta = Sessoes(tmp_path), tmp_path / "sessoes" / ID
    sessoes.som(_pedaco(2, 1), PARTES[0], DONO)
    sessoes.anotar(_lote(_ouvido(2)), DONO)
    fechar_abertas(pasta)
    assert not (pasta / "falas.jsonl").exists(), "ainda pode estar falando"
    for parte in (pasta / "sons").iterdir():
        os.utime(parte, (time.time() - 90,) * 2)

    fechar_abertas(pasta)
    fechar_abertas(pasta)

    assert (pasta / "sons" / "fala-002.wav").exists()
    assert len(ler_jsonl(pasta / "falas.jsonl")) == 1


@pytest.mark.parametrize(
    "busca",
    [
        {"sessao": "../../etc", "fala": "1", "parte": "1"},
        {"sessao": ID, "fala": "../1", "parte": "1"},
        {"sessao": ID, "fala": "1"},
    ],
)
def test_nome_estranho_nao_vira_caminho(busca):
    assert PedacoDeFala.da_busca(busca) is None


def test_lote_malformado_ou_com_segredo_nao_e_gravado(tmp_path):
    sessoes = Sessoes(tmp_path, segredos=["CHAVE-SECRETA"])

    sessoes.anotar(b"{nada", DONO)
    sessoes.anotar(_lote({"q": "x"}, sessao="x/../y"), DONO)
    assert not (tmp_path / "sessoes").exists()

    sessoes.anotar(_lote({"q": "a", "x": "CHAVE-SECRETA"}, {"q": "b"}), DONO)
    eventos = ler_jsonl(tmp_path / "sessoes" / ID / "eventos.jsonl")
    assert [e["q"] for e in eventos] == ["b"]


def test_ninguem_escreve_na_sessao_de_outra_pessoa(tmp_path):
    sessoes = Sessoes(tmp_path)
    sessoes.anotar(_lote({"q": "meu"}), DONO)

    sessoes.anotar(_lote({"q": "intruso"}), DONO + 1)
    sessoes.som(_pedaco(1, 1, fim=True), PARTES[0], DONO + 1)

    pasta = tmp_path / "sessoes" / ID
    assert [e["q"] for e in ler_jsonl(pasta / "eventos.jsonl")] == ["meu"]
    assert not (pasta / "sons").exists()


def test_pagina_de_teste_vai_para_a_pasta_de_teste(tmp_path):
    Sessoes(tmp_path).anotar(_lote({"q": "x"}, teste=True), DONO)

    assert (tmp_path / "sessoes-teste" / ID / "eventos.jsonl").exists()
    assert not list((tmp_path / "sessoes").glob("*"))


def test_some_em_90_dias(tmp_path):
    velha = tmp_path / "20200101-000000-aaaaaa"
    velha.mkdir()
    nova = tmp_path / ID
    nova.mkdir()

    assert limpar(tmp_path) == [velha.name]
    assert nova.exists() and not velha.exists()


# --- leitura ------------------------------------------------------------------


@pytest.fixture
def ver_sessao(monkeypatch):
    monkeypatch.syspath_prepend(str(SCRIPTS))
    import ver_sessao as modulo

    yield modulo
    for nome in ("ver_sessao", "sessao_lida", "sessao_suspeitas"):
        sys.modules.pop(nome, None)


def test_ver_sessao_mostra_a_mudanca_e_aponta_o_erro(tmp_path, ver_sessao, capsys):
    mudanca = {
        "item": "e2",
        "nome": "Protótipo",
        "campo": "status",
        "antes": "Iniciada",
        "depois": "Concluída",
    }
    Sessoes(tmp_path).anotar(
        _lote(
            {"q": "pedido", "n": 1, "texto": "conclui", "origem": "texto"},
            {"q": "mudou", "n": 1, "mudancas": [mudanca]},
            {"q": "fim", "n": 1, "resultado": "feito", "total": 9},
            {"q": "desfez", "n": 2, "de": 1, "pedido": "conclui", "mudancas": []},
        ),
        DONO,
    )

    ver_sessao.main([], tmp_path)
    ver_sessao.main(["--lista"], tmp_path)

    saida = capsys.readouterr().out
    assert "Iniciada → Concluída" in saida
    assert "a pessoa desfez 3 s depois" in saida
    assert "usuário 7, 1 falas, 1 com provável erro" in saida

    ver_sessao.main(["--apagar", "todas"], tmp_path)
    assert not list((tmp_path / "sessoes").glob("*"))


# --- registro mascarado -------------------------------------------------------

CONHECIDOS = {"PESSOA": ["Carla Dias"], "ETAPA": ["Homologação"]}


@pytest.mark.parametrize(
    ("frase", "esperado"),
    [
        ("bota a Carla na homologação", "bota a [PESSOA] na [ETAPA]"),
        ("passa pro Wellington", "passa pro [PALAVRA]"),
        ("mais um sei 430003 000077 2026", "mais um [NÚMERO]"),
        ("anota que falta assinar o contrato", "anota que [TEXTO]"),
        ("adia a etapa dez dias", "adia a etapa dez dias"),
    ],
)
def test_mascara_o_que_identifica(frase, esperado):
    assert Mascarador(Mapa(MAPA_MINIMO)).mascarar(frase, CONHECIDOS, []) == esperado


def test_registro_guarda_so_nomes_de_campo_e_tira_o_velho(tmp_path):
    arquivo = tmp_path / "registro.jsonl"
    arquivo.write_text('{"quando": "2020-01-01T00:00", "pedido": "velho"}\n')
    registro = Registro(arquivo, Mapa(MAPA_MINIMO))

    registro.anotar(b"{")
    registro.anotar(
        json.dumps(
            {
                "tipo": "nao_entendi",
                "pedido": "bota a Carla",
                "conhecidos": CONHECIDOS,
                "quem": "Carla",
                "acoes": [{"nome": "etapa_atualizar", "campos": ["nome", "Carla"]}],
            }
        ).encode()
    )

    (linha,) = ler_jsonl(arquivo)
    assert linha["pedido"] == "bota a [PESSOA]" and linha["quem"] == "nenhum"
    assert linha["acoes"] == [{"nome": "etapa_atualizar", "campos": ["nome"]}]
