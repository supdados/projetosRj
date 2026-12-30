"""Quem responde, quando a reserva entra, leitura do fluxo e instruções da IA."""

from __future__ import annotations

import json
import threading
import time
from datetime import date
from http.server import BaseHTTPRequestHandler, HTTPServer
from http.client import HTTPConnection

import pytest

from services.assistente.conexoes import Conexoes, Credenciais, FalhaIBM
from services.assistente.fluxo import LeitorDeFluxo
from services.assistente.ibm import PRINCIPAL, RESERVA, Prazos, Watsonx
from services.assistente.instrucoes import PedidoDeAcao, mensagens
from services.assistente.mapa import Mapa, MapaInvalido, carregar_mapa
from tests.assistente_fakes import (
    MAPA_MINIMO,
    ConexoesFalsas,
    chamada,
    linhas_sse,
)

NOMES = ("desfazer", "responder", "etapa_atualizar", "indisponivel")
DESFAZER = linhas_sse(chamada("desfazer", "{}"))
CURTOS = Prazos(demora=0.3, descanso=1.0, desiste=1.0, calado=0.8)


def _watsonx(comportamento) -> tuple[Watsonx, ConexoesFalsas]:
    conexoes = ConexoesFalsas(comportamento)
    return Watsonx(conexoes, "p", LeitorDeFluxo(NOMES), prazos=CURTOS), conexoes


def _apelido(modelo: str) -> str:
    return modelo.split("/")[-1]


@pytest.mark.parametrize(
    ("principal", "motivo"),
    [
        (([], 0.05), "vazia"),
        ((FalhaIBM("x"), 0.01), "falha"),
        ((DESFAZER, 2), "demora"),
    ],
)
def test_reserva_assume(principal, motivo):
    ibm, _ = _watsonx({PRINCIPAL: principal, RESERVA: (DESFAZER, 0.05)})

    *eventos, fim = ibm.agir([], [])

    assert fim == {"t": "fim", "modelo": _apelido(RESERVA), "reserva": motivo}
    assert [e["t"] for e in eventos] == ["comeca", "funcao"]


def test_principal_responde_sem_chamar_a_reserva():
    ibm, conexoes = _watsonx({PRINCIPAL: (DESFAZER, 0.05), RESERVA: (DESFAZER, 0)})

    fim = list(ibm.agir([], []))[-1]

    assert fim == {"t": "fim", "modelo": _apelido(PRINCIPAL), "reserva": ""}
    assert [m for m, _ in conexoes.usados] == [PRINCIPAL]


def test_segunda_leitura_e_do_outro_modelo():
    ibm, _ = _watsonx({PRINCIPAL: (DESFAZER, 0), RESERVA: (DESFAZER, 0)})

    fim = list(ibm.agir([], [], segunda=True))[-1]

    assert fim["modelo"] == _apelido(RESERVA) and fim["reserva"] == "segunda leitura"


def test_cancelado_para_sem_chamar_a_reserva():
    ibm, conexoes = _watsonx({PRINCIPAL: (DESFAZER, 5), RESERVA: (DESFAZER, 5)})
    inicio = time.time()

    assert list(ibm.agir([], [], vivo=lambda: False)) == []

    assert time.time() - inicio < 0.6
    assert [m for m, _ in conexoes.usados] == [PRINCIPAL]


def test_os_dois_calados_desiste_no_prazo():
    ibm, _ = _watsonx({PRINCIPAL: (DESFAZER, 4), RESERVA: (DESFAZER, 4)})
    inicio = time.time()

    with pytest.raises(FalhaIBM, match="demorou demais"):
        list(ibm.agir([], []))

    assert time.time() - inicio < 1.8


def test_acordar_no_maximo_uma_vez_por_minuto():
    ibm, conexoes = _watsonx({PRINCIPAL: ([], 0), RESERVA: ([], 0)})

    ibm.acordar([], [])
    ibm.acordar([], [])
    time.sleep(0.2)

    assert sorted(conexoes.usados) == sorted([(PRINCIPAL, 1), (RESERVA, 1)])


# --- conexões -----------------------------------------------------------------


class _ServidorQueFecha(BaseHTTPRequestHandler):
    """Responde 200 anunciando conexão aberta, e a fecha logo depois."""

    protocol_version = "HTTP/1.1"
    atendidos = 0

    def do_POST(self) -> None:
        type(self).atendidos += 1
        self.rfile.read(int(self.headers["Content-Length"]))
        self.send_response(200)
        self.send_header("Content-Length", "0")
        self.end_headers()
        self.close_connection = True

    def log_message(self, *_args) -> None:
        pass


def test_conexao_guardada_que_a_ibm_fechou_nao_derruba_a_fala():
    servidor = HTTPServer(("127.0.0.1", 0), _ServidorQueFecha)
    threading.Thread(target=servidor.serve_forever, daemon=True).start()

    def conectar() -> HTTPConnection:
        con = HTTPConnection("127.0.0.1", servidor.server_port, timeout=5)
        con.connect()
        return con

    conexoes = Conexoes(
        Credenciais("c", "p"), conectar=conectar, pedir_token=lambda: ("t", 3600)
    )
    try:
        for _ in range(3):
            con, resposta = conexoes.pedir(b"{}", lambda _con: True)
            resposta.read()
            conexoes.devolver(con)
            time.sleep(0.05)
    finally:
        servidor.shutdown()
        servidor.server_close()

    assert _ServidorQueFecha.atendidos == 3


def test_credencial_nao_aparece_no_repr():
    assert "segredo" not in repr(Credenciais("segredo-1", "segredo-2"))


# --- leitura do fluxo ---------------------------------------------------------


def _ler(*deltas) -> list[dict]:
    return list(LeitorDeFluxo(NOMES).ler(linhas_sse(*deltas)))


def test_funcao_sai_quando_os_argumentos_fecham():
    assert _ler(
        chamada("etapa_atualizar", '{"etapa": "e4", "no'), chamada("", 'me": "X"}')
    ) == [
        {"t": "comeca", "nome": "etapa_atualizar"},
        {
            "t": "funcao",
            "nome": "etapa_atualizar",
            "args": {"etapa": "e4", "nome": "X"},
        },
    ]


def test_pedacos_embaralhados_valem_pelo_objeto_do_fim():
    eventos = _ler(
        chamada("etapa_atualizar", '{"nome": "A, "etapa": [""]B'),
        chamada("", '{"nome": "A"}'),
    )

    assert eventos[-1]["args"] == {"nome": "A"}


@pytest.mark.parametrize(
    ("texto", "eventos"),
    [
        (
            'Indisponivel{"o_que": "mudar cor"}',
            [{"t": "funcao", "nome": "indisponivel", "args": {"o_que": "mudar cor"}}],
        ),
        (
            '```json\n{"etapa_atualizar": {"etapa": "e2"}}\n```',
            [{"t": "funcao", "nome": "etapa_atualizar", "args": {"etapa": "e2"}}],
        ),
        ("Vou chamar etapa_atualizar(e4)", []),
        ("Mudou o status: era A", [{"t": "falhou", "nome": "responder"}]),
        ("A etapa termina em março.", None),
    ],
)
def test_chamada_escrita_como_texto(texto, eventos):
    esperado = [{"t": "texto", "texto": texto}] if eventos is None else eventos

    assert _ler({"content": texto}) == esperado


# --- mapa e instruções --------------------------------------------------------


def test_funcoes_so_as_que_cabem_no_estado():
    mapa = Mapa(MAPA_MINIMO)

    def nomes(estados: set[str]) -> list[str]:
        return [f["function"]["name"] for f in mapa.funcoes(estados)]

    assert nomes(set()) == ["desfazer", "responder"]
    assert nomes({"etapas"}) == ["desfazer", "responder", "etapa_atualizar"]


def test_mapa_do_app_monta_funcoes_e_instrucoes():
    mapa = carregar_mapa()

    assert mapa.funcoes(set())
    assert mapa.instrucoes(com_aberto=True, conversa=True)
    json.dumps(mapa.funcoes({"etapas", "tarefas"}, conversa=True))


def test_botao_de_dentro_do_documento_so_vai_com_ele_aberto():
    def botoes(estados: set[str]) -> list[str]:
        funcoes = {f["function"]["name"]: f for f in carregar_mapa().funcoes(estados)}
        parametros = funcoes["tela_acionar"]["function"]["parameters"]
        return parametros["properties"]["botao"]["enum"]

    assert "documento_aproximar" not in botoes({"documentos"})
    assert "expandir_observacao" in botoes({"documentos"})
    assert "documento_aproximar" in botoes({"documentos", "documento_aberto"})


def test_mapa_quebrado_diz_qual_arquivo(tmp_path):
    arquivo = tmp_path / "acoes.json"
    arquivo.write_text("{")

    with pytest.raises(MapaInvalido, match="acoes.json"):
        carregar_mapa(arquivo)


def test_mensagens_levam_dia_tela_assunto_e_o_que_ja_aconteceu():
    pedido = PedidoDeAcao(
        "adia",
        "e1 Testes",
        "1. falou\n\nASSUNTO: e1",
        tentativa=[{"nome": "desfazer", "ok": False, "texto": "nada a desfazer"}],
    )

    sistema, usuario = mensagens(Mapa(MAPA_MINIMO), pedido, date(2026, 12, 30))

    assert "Hoje é quarta, 2026-12-30" in sistema["content"]
    assert "Mudar cor: assunto cor" in sistema["content"]
    assert usuario["content"].startswith("<TELA>\ne1 Testes\n</TELA>")
    assert "ASSUNTO: e1\nPEDIDO: adia" in usuario["content"]
    assert "- NÃO FEITO: desfazer {} → nada a desfazer" in usuario["content"]
