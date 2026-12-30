"""Rotas do assistente: desligado não existe; ligado, só para quem vê o projeto."""

from __future__ import annotations

import html
import json
import re

import pytest

from extensions import limiter
from services.assistente.conexoes import FalhaIBM
from services.assistente.mapa import Mapa
from services.assistente.servico import Assistente
from tests.assistente_fakes import FIM, FUNCAO, MAPA_MINIMO, IBMFalsa
from tests.conftest import _login

SESSAO = "20261230-100000-abcdef"
SOM = f"/api/assistente/som?sessao={SESSAO}&fala=1&parte=1&fim=1"
ROTAS_JSON = ("agir", "acordar", "sessao", "registro")
CSP_DE_HOJE = (
    "default-src 'self'; script-src 'self' 'nonce-X'; "
    "style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; "
    "frame-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'self'; "
    "object-src 'none'; frame-ancestors 'none'"
)


@pytest.fixture(autouse=True)
def limites_zerados():
    limiter.reset()
    yield
    limiter.reset()


@pytest.fixture
def raiz(app, tmp_path):
    """A pasta do assistente, longe da ``instance/`` de verdade."""
    app.instance_path = str(tmp_path / "instance")
    voz = tmp_path / "instance" / "assistente" / "voz"
    voz.mkdir(parents=True)
    for nome in ("trabalhador.js", "faixa.js", "en-es-it-pt.tzf.gz", "LICENCAS.txt"):
        (voz / nome).write_bytes(b"conteudo")
    return voz.parent


@pytest.fixture
def ibm(app, raiz, monkeypatch) -> IBMFalsa:
    """Assistente ligado e com credencial, falando com a IBM de mentira."""
    monkeypatch.setenv("WATSONX_API_KEY", "chave")
    monkeypatch.setenv("WATSONX_PROJECT_ID", "projeto")
    app.config["ASSISTENTE_ATIVO"] = True
    falsa = IBMFalsa()
    app.extensions["assistente"] = Assistente(falsa, Mapa(MAPA_MINIMO), raiz, vagas=1)
    return falsa


@pytest.fixture
def pessoa(client, seed_data):
    _login(client, seed_data["user_id"])
    return client


@pytest.fixture
def corpo(seed_data) -> dict:
    projeto = f"p{seed_data['project_id']}"
    return {
        "projeto": projeto,
        "pedido": "desfaz",
        "tela": "e1 Testes",
        "conversa": "",
        "estados": ["etapas"],
    }


def _todas(client) -> list:
    respostas = [client.post(f"/api/assistente/{r}", json={}) for r in ROTAS_JSON]
    respostas.append(
        client.post(SOM, data=b"", content_type="application/octet-stream")
    )
    respostas.append(client.get("/api/assistente/voz/faixa.js"))
    return respostas


def _eventos(resposta) -> list[dict]:
    return [json.loads(x) for x in resposta.get_data(as_text=True).splitlines()]


def _meta(client) -> str:
    pagina = client.get("/login").get_data(as_text=True)
    return html.unescape(re.search(r'name="assistente" content="([^"]*)"', pagina)[1])


# --- ligar e desligar ---------------------------------------------------------


def test_desligado_e_igual_a_rota_que_nao_existe(pessoa, raiz, monkeypatch):
    monkeypatch.setenv("WATSONX_API_KEY", "chave")
    monkeypatch.setenv("WATSONX_PROJECT_ID", "projeto")
    inexistente = pessoa.get("/api/nao-existe")

    for resposta in _todas(pessoa):
        assert resposta.status_code == 404
        assert resposta.get_json() == inexistente.get_json()


def test_ligado_sem_credencial_continua_desligado(app, pessoa, raiz, fake_spa_shell):
    app.config["ASSISTENTE_ATIVO"] = True

    assert {r.status_code for r in _todas(pessoa)} == {404}
    assert _meta(app.test_client()) == ""


def test_ligado_sem_login_responde_401(ibm, client):
    assert {r.status_code for r in _todas(client)} == {401}


@pytest.mark.parametrize("ligado", [False, True])
def test_a_csp_da_pagina_e_a_de_hoje(app, client, ibm, fake_spa_shell, ligado):
    app.config["ASSISTENTE_ATIVO"] = ligado

    csp = client.get("/login").headers["Content-Security-Policy"]

    assert re.sub(r"nonce-[^']+", "nonce-X", csp) == CSP_DE_HOJE


def test_meta_do_shell(app, client, ibm, fake_spa_shell):
    assert json.loads(_meta(client)) == {"registro": False, "som": False}
    app.config["ASSISTENTE_REGISTRO"] = True
    assert json.loads(_meta(client)) == {"registro": True, "som": True}
    app.config["ASSISTENTE_ATIVO"] = False
    assert _meta(client) == ""


# --- agir ---------------------------------------------------------------------


def test_agir_responde_em_ndjson(pessoa, ibm, corpo):
    resposta = pessoa.post("/api/assistente/agir", json=corpo)

    assert resposta.status_code == 200
    assert resposta.mimetype == "application/x-ndjson"
    assert resposta.headers["Cache-Control"] == "no-store"
    assert resposta.headers["X-Accel-Buffering"] == "no"
    assert _eventos(resposta) == [FUNCAO, FIM]
    mensagens, funcoes, segunda = ibm.pedidos[0]
    assert "PEDIDO\ndesfaz" in mensagens[1]["content"] and not segunda
    assert "etapa_atualizar" in [f["function"]["name"] for f in funcoes]


def test_agir_so_para_quem_ve_o_projeto(app, seed_data, ibm, corpo):
    de_fora = app.test_client()
    _login(de_fora, seed_data["outsider_id"])

    invisivel = de_fora.post("/api/assistente/agir", json=corpo)
    inexistente = de_fora.post(
        "/api/assistente/agir", json={**corpo, "projeto": 999999}
    )

    assert invisivel.status_code == inexistente.status_code == 404
    assert invisivel.get_json() == inexistente.get_json()
    assert not ibm.pedidos


@pytest.mark.parametrize(
    "troca", [{"projeto": None}, {"tentativa": "x"}, {"estados": 3}]
)
def test_agir_recusa_corpo_invalido(pessoa, ibm, corpo, troca):
    resposta = pessoa.post("/api/assistente/agir", json={**corpo, **troca})

    assert resposta.status_code in (400, 404) and not ibm.pedidos


def test_agir_sem_uma_parte_ou_grande_demais(pessoa, ibm, corpo):
    sem_tela = {k: v for k, v in corpo.items() if k != "tela"}
    grande = {**corpo, "tela": "x" * 200_001}

    assert pessoa.post("/api/assistente/agir", json=sem_tela).status_code == 400
    assert pessoa.post("/api/assistente/agir", json=grande).status_code == 413


@pytest.mark.parametrize(
    ("falha", "mensagem"),
    [
        (FalhaIBM("A IA demorou demais."), "A IA demorou demais."),
        (ValueError("a senha é 123"), "A IA parou no meio. Tente de novo."),
    ],
)
def test_erro_da_ibm_chega_em_texto(pessoa, ibm, corpo, caplog, falha, mensagem):
    ibm.eventos = [FUNCAO, falha]

    eventos = _eventos(pessoa.post("/api/assistente/agir", json=corpo))

    assert eventos == [FUNCAO, {"t": "erro", "mensagem": mensagem}]
    assert "senha" not in caplog.text


def test_cancelar_para_a_ibm_e_devolve_a_vaga(pessoa, ibm, corpo):
    cancelada = pessoa.post("/api/assistente/agir", json=corpo, buffered=False)
    assert json.loads(next(cancelada.response)) == FUNCAO
    assert ibm.fechou == 0

    lotado = pessoa.post("/api/assistente/agir", json=corpo)  # só há uma vaga
    cancelada.close()
    depois = pessoa.post("/api/assistente/agir", json=corpo)

    (aviso,) = _eventos(lotado)
    assert aviso["t"] == "erro" and "Muita gente" in aviso["mensagem"]
    assert _eventos(depois) == [FUNCAO, FIM]
    assert ibm.fechou == 2


def test_limite_por_pessoa(app, pessoa, seed_data, ibm):
    for _ in range(30):
        assert pessoa.post("/api/assistente/acordar", json={}).status_code == 202
    assert pessoa.post("/api/assistente/acordar", json={}).status_code == 429

    outra = app.test_client()
    _login(outra, seed_data["outsider_id"])
    assert outra.post("/api/assistente/acordar", json={}).status_code == 202


def test_escrita_exige_csrf(app, pessoa, ibm, corpo):
    app.config["WTF_CSRF_ENABLED"] = True

    sem = pessoa.post("/api/assistente/agir", json=corpo)
    token = pessoa.get("/api/csrf-token").get_json()["data"]["token"]
    com = pessoa.post(
        "/api/assistente/agir", json=corpo, headers={"X-CSRFToken": token}
    )

    assert (sem.status_code, com.status_code) == (400, 200)


# --- voz ----------------------------------------------------------------------


def test_voz_permite_webassembly_so_na_resposta_dela(pessoa, ibm):
    resposta = pessoa.get("/api/assistente/voz/trabalhador.js")

    assert resposta.data == b"conteudo"
    assert resposta.mimetype == "text/javascript"
    assert "'wasm-unsafe-eval'" in resposta.headers["Content-Security-Policy"]
    assert resposta.headers["Cache-Control"] == "no-cache"


def test_modelo_de_voz_vai_comprimido_e_fica_guardado(pessoa, ibm):
    resposta = pessoa.get("/api/assistente/voz/en-es-it-pt.tzf.gz")

    assert "Content-Encoding" not in resposta.headers
    assert resposta.mimetype == "application/octet-stream"
    assert resposta.cache_control.immutable and resposta.cache_control.private
    assert resposta.cache_control.max_age == 31536000


@pytest.mark.parametrize(
    "nome", ["LICENCAS.txt", "tinyasr.wasm", "..%2Fvoz%2Ffaixa.js"]
)
def test_voz_fora_da_lista_ou_ausente(pessoa, ibm, nome):
    assert pessoa.get(f"/api/assistente/voz/{nome}").status_code == 404


# --- registro -----------------------------------------------------------------


@pytest.mark.parametrize("ligado", [False, True])
def test_so_guarda_com_o_registro_ligado(app, pessoa, ibm, raiz, ligado):
    app.config["ASSISTENTE_REGISTRO"] = ligado
    lote = {"sessao": SESSAO, "eventos": [{"q": "pedido", "texto": "adia"}]}
    aviso = {"tipo": "nao_entendi", "pedido": "adia"}

    respostas = [
        pessoa.post("/api/assistente/sessao", json=lote),
        pessoa.post("/api/assistente/registro", json=aviso),
        pessoa.post(SOM, data=b"\1\0" * 80, content_type="application/octet-stream"),
    ]

    assert {r.status_code for r in respostas} == {204}
    gravados = {p.name for p in raiz.rglob("*") if p.is_file()}
    esperados = {"eventos.jsonl", "fala-001.wav", "registro.jsonl"}
    assert (gravados & esperados) == (esperados if ligado else set())


def test_som_grande_demais(pessoa, ibm):
    resposta = pessoa.post(
        SOM, data=b"x" * 400_001, content_type="application/octet-stream"
    )

    assert resposta.status_code == 413
