"""Rotas do assistente que age na tela do projeto.

    POST /api/assistente/agir      fala + tela → o que fazer, em NDJSON aos poucos
    POST /api/assistente/acordar   adianta token e conexão com a IBM
    POST /api/assistente/sessao    lote de acontecimentos da sessão
    POST /api/assistente/som       meio segundo de fala
    POST /api/assistente/registro  frase que não funcionou, mascarada
    GET  /api/assistente/voz/<arquivo>  reconhecimento de voz do navegador

Desligado (``services/assistente/ativacao.py``), todas respondem o 404 de rota que não
existe. Nada aqui grava no projeto: quem grava é a página, pelas rotas de sempre.
Fora do NDJSON e dos 202/204 sem corpo, as respostas usam o envelope canônico.
"""

from __future__ import annotations

import json
import socket
from collections.abc import Callable, Mapping
from functools import wraps
from pathlib import Path

from flask import Response, current_app, g, request, send_from_directory

from extensions import limiter
from models import Project, db
from services.assistente.ativacao import assistente_ativo, registro_ativo
from services.assistente.conexoes import tem_algo_a_ler
from services.assistente.instrucoes import PedidoDeAcao
from services.assistente.mapa import MapaInvalido
from services.assistente.servico import Assistente, assistente_do
from services.assistente.sessoes import PedacoDeFala
from services.assistente.voz import ARQUIVOS_DE_VOZ, CSP_DA_VOZ
from services.authorization import PAPEL_LEITOR, require_project_rank

from ..blueprint import main_bp
from .envelope import fail, fail_not_found
from .negotiation import api_login_required

ApiResponse = Response | tuple[Response, int]
View = Callable[..., ApiResponse]

_MAX_PEDIDO = 200_000
_MAX_SOM = 400_000
# Por pessoa. Falando sem parar são umas 20 idas à IA por minuto; a página manda a
# sessão a cada 0,4 s e o som a cada 0,5 s.
_LIMITE_AGIR = "60 per minute"
_LIMITE_ACORDAR = "30 per minute"
_LIMITE_SESSAO = "240 per minute"
_LIMITE_SOM = "300 per minute"


def _chave_da_pessoa() -> str:
    """Por pessoa e não por IP: um órgão inteiro sai pelo mesmo endereço."""
    return f"assistente:{g.user.id}"


def _so_ligado(view: View) -> View:
    """404 antes de tudo, inclusive do login: desligado, a rota não existe."""

    @wraps(view)
    def conferida(*args: object, **kwargs: object) -> ApiResponse:
        if not assistente_ativo(current_app.config):
            return fail_not_found()
        return view(*args, **kwargs)

    return conferida


def _com_assistente(view: Callable[[Assistente], ApiResponse]) -> View:
    """Entrega o assistente do processo; mapa quebrado vira 503 com o motivo no log."""

    @wraps(view)
    def montada() -> ApiResponse:
        try:
            assistente = assistente_do(current_app)
        except MapaInvalido as exc:
            current_app.logger.error(
                json.dumps(
                    {"event": "assistente_sem_mapa", "erro": str(exc)},
                    ensure_ascii=False,
                )
            )
            return fail(
                "O assistente não está pronto neste servidor.",
                status=503,
                code="server",
            )
        assistente.sessoes.limpar_de_vez_em_quando()
        return view(assistente)

    return montada


def _corpo(tipo: str, limite: int) -> bytes | ApiResponse:
    """O corpo cru, ou a recusa: 415 tipo errado, 413 grande demais ou sem tamanho."""
    if request.mimetype != tipo:
        return fail(f"Tipo de conteúdo inválido: esperado {tipo}.", status=415)
    tamanho = request.content_length
    if tamanho is None or tamanho > limite:
        return fail("Pedido grande demais.", status=413)
    return request.get_data(cache=False)


def _numero_do_projeto(valor: object) -> int | None:
    """Aceita o id do app e o do espelho da página: ``12``, ``"12"`` e ``"p12"``."""
    texto = str(valor).removeprefix("p")
    return int(texto) if texto.isascii() and texto.isdigit() else None


def _ler_pedido(corpo: Mapping[str, object]) -> PedidoDeAcao:
    """Corta cada parte no teto dela.

    Raises:
        KeyError, TypeError, ValueError: falta parte ou alguma tem outra forma.
    """
    tentativa, estados = corpo.get("tentativa") or [], corpo.get("estados") or []
    if not isinstance(tentativa, list) or not isinstance(estados, list):
        raise TypeError("tentativa e estados devem ser listas")
    return PedidoDeAcao(
        pedido=str(corpo["pedido"])[:4000],
        tela=str(corpo["tela"])[:60000],
        conversa=str(corpo["conversa"])[:12000],
        aberto=str(corpo.get("aberto") or "")[:4000],
        estados=frozenset(map(str, estados)),
        tentativa=tentativa,
        segunda=corpo.get("segunda") is True,
    )


def _alguem_espera() -> Callable[[], bool]:
    """Diz se a página ainda está na linha: Esc, ou fala que continuou, fecha a conexão.

    O WSGI não avisa isso; gunicorn e servidor de dev entregam o socket no environ. Sem
    ele, a leitura da IBM só para quando a próxima linha não tiver para onde ir.
    """
    ligacao = request.environ.get("gunicorn.socket")
    ligacao = ligacao or request.environ.get("werkzeug.socket")

    def espera() -> bool:
        if ligacao is None:
            return True
        try:
            if not tem_algo_a_ler(ligacao):
                return True
            return ligacao.recv(1, socket.MSG_PEEK) != b""
        except (OSError, ValueError):
            return False

    return espera


@main_bp.route("/api/assistente/agir", methods=["POST"])
@_so_ligado
@api_login_required
@limiter.limit(_LIMITE_AGIR, key_func=_chave_da_pessoa)
@_com_assistente
def api_assistente_agir(assistente: Assistente) -> ApiResponse:
    """O que fazer com uma fala, linha por linha, assim que a IA decide.

    Body: ``{projeto, pedido, tela, conversa, aberto?, estados?, tentativa?, segunda?}``.

    Returns:
        200 ``application/x-ndjson``: ``comeca``, ``funcao``, ``texto``, ``falhou``,
        ``fim`` ou ``erro`` (com ``mensagem`` para a pessoa); 400 corpo inválido; 404
        projeto inexistente ou invisível; 413; 429; 503 mapa ausente.
    """
    bruto = _corpo("application/json", _MAX_PEDIDO)
    if not isinstance(bruto, bytes):
        return bruto
    try:
        corpo = json.loads(bruto)
        pedido, projeto_id = _ler_pedido(corpo), _numero_do_projeto(corpo["projeto"])
    except (ValueError, KeyError, TypeError, AttributeError, RecursionError):
        return fail("Pedido inválido: esperado projeto, pedido, tela e conversa.")
    projeto = db.session.get(Project, projeto_id) if projeto_id else None
    if negado := require_project_rank(projeto, PAPEL_LEITOR):
        return negado
    # Sem stream_with_context de propósito: a sessão do banco volta ao pool agora, e
    # não fica presa enquanto a IA responde.
    resposta = Response(
        assistente.agir(pedido, _alguem_espera()),
        content_type="application/x-ndjson; charset=utf-8",
    )
    resposta.headers["Cache-Control"] = "no-store"
    resposta.headers["X-Accel-Buffering"] = "no"  # o nginx seguraria até encher 4 KB
    return resposta


@main_bp.route("/api/assistente/acordar", methods=["POST"])
@_so_ligado
@api_login_required
@limiter.limit(_LIMITE_ACORDAR, key_func=_chave_da_pessoa)
@_com_assistente
def api_assistente_acordar(assistente: Assistente) -> ApiResponse:
    """A pessoa ligou o assistente: a primeira fala não paga a partida fria. 202."""
    assistente.acordar()
    return Response(status=202)


@main_bp.route("/api/assistente/sessao", methods=["POST"])
@_so_ligado
@api_login_required
@limiter.limit(_LIMITE_SESSAO, key_func=_chave_da_pessoa)
@_com_assistente
def api_assistente_sessao(assistente: Assistente) -> ApiResponse:
    """Lote de acontecimentos: ``{sessao, eventos, teste?}``. 204, guardando ou não."""
    bruto = _corpo("application/json", _MAX_PEDIDO)
    if not isinstance(bruto, bytes):
        return bruto
    if registro_ativo(current_app.config):
        assistente.sessoes.anotar(bruto, g.user.id)
    return Response(status=204)


@main_bp.route("/api/assistente/som", methods=["POST"])
@_so_ligado
@api_login_required
@limiter.limit(_LIMITE_SOM, key_func=_chave_da_pessoa)
@_com_assistente
def api_assistente_som(assistente: Assistente) -> ApiResponse:
    """Um pedaço de fala em PCM: ``?sessao=…&fala=3&parte=1&fim=0``. 204."""
    dados = _corpo("application/octet-stream", _MAX_SOM)
    if not isinstance(dados, bytes):
        return dados
    pedaco = PedacoDeFala.da_busca(request.args.to_dict())
    if pedaco and registro_ativo(current_app.config):
        assistente.sessoes.som(pedaco, dados, g.user.id)
    return Response(status=204)


@main_bp.route("/api/assistente/registro", methods=["POST"])
@_so_ligado
@api_login_required
@limiter.limit(_LIMITE_AGIR, key_func=_chave_da_pessoa)
@_com_assistente
def api_assistente_registro(assistente: Assistente) -> ApiResponse:
    """Frase que não funcionou; é mascarada antes de ir ao arquivo. 204."""
    bruto = _corpo("application/json", _MAX_PEDIDO)
    if not isinstance(bruto, bytes):
        return bruto
    if registro_ativo(current_app.config):
        assistente.registro.anotar(bruto)
    return Response(status=204)


@main_bp.route("/api/assistente/voz/<string:arquivo>", methods=["GET"])
@_so_ligado
@api_login_required
def api_assistente_voz(arquivo: str) -> ApiResponse:
    """Arquivo da lista fechada, de ``instance/assistente/voz/``; outro nome é 404."""
    conhecido = ARQUIVOS_DE_VOZ.get(arquivo)
    pasta = Path(current_app.instance_path) / "assistente" / "voz"
    if not conhecido or not (pasta / arquivo).is_file():
        return fail_not_found()
    g.csp_da_resposta = CSP_DA_VOZ
    # Tipo explícito: por conta própria o Flask marcaria o .gz com Content-Encoding, o
    # navegador o abriria e a assinatura conferida pela página não bateria.
    resposta = send_from_directory(
        pasta, arquivo, mimetype=conhecido.tipo, max_age=conhecido.guarda
    )
    if conhecido.guarda:
        # "private": a resposta leva o cookie da sessão, que proxy nenhum pode guardar.
        resposta.cache_control.public = None
        resposta.cache_control.private = True
        resposta.cache_control.immutable = True
    return resposta
