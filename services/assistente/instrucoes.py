"""Junta as instruções do mapa, o dia de hoje e a tela, que vai à parte, marcada como dado."""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta, timezone

from services.assistente.mapa import Mapa

BRASILIA = timezone(timedelta(hours=-3))
_DIAS = ("segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo")
_MAX_TENTATIVAS = 30
_VOLTA = """O QUE JÁ ACONTECEU COM ESTE PEDIDO
{linhas}
A TELA acima já está atualizada. Chame agora só o que falta do PEDIDO. Não repita nada que está em FEITO nem faça algo que a pessoa não pediu.
Em NÃO FEITO, corrija a chamada pelo motivo. Item não encontrado: use o id de um item da TELA só se for claramente o mesmo, dito de outro jeito. Escrever que mudou não muda nada: só a chamada da função muda. Se nenhum item for, ou se não faltar nada, chame indisponivel."""


@dataclass(frozen=True)
class PedidoDeAcao:
    """O que a página manda em ``/api/assistente/agir``, já conferido e cortado."""

    pedido: str
    tela: str
    conversa: str
    aberto: str = ""
    estados: frozenset[str] = frozenset()
    tentativa: list[object] = field(default_factory=list)
    segunda: bool = False


def hoje_em_brasilia() -> date:
    """O dia que a pessoa vê: "amanhã" às 22h não pode virar depois de amanhã."""
    return datetime.now(BRASILIA).date()


def _calendario(hoje: date) -> str:
    dias = [hoje + timedelta(n) for n in range(15)]
    return ", ".join(f"{_DIAS[d.weekday()]} {d.isoformat()}" for d in dias)


def _linha_da_tentativa(chamada: dict) -> str:
    feito = "FEITO" if chamada.get("ok") else "NÃO FEITO"
    args = json.dumps(chamada.get("args") or {}, ensure_ascii=False)[:600]
    texto = str(chamada.get("texto") or "nada mudou")[:300]
    return f"- {feito}: {chamada.get('nome')} {args} → {texto}"


def _ja_aconteceu(tentativa: list[object]) -> str:
    """As linhas FEITO e NÃO FEITO; vazio quando é a primeira ida."""
    linhas = [
        _linha_da_tentativa(chamada)
        for chamada in tentativa[:_MAX_TENTATIVAS]
        if isinstance(chamada, dict)
    ]
    return _VOLTA.format(linhas="\n".join(linhas)) if linhas else ""


def _partes_do_pedido(p: PedidoDeAcao) -> list[str]:
    """Primeiro o que a tela mostra, depois o que se conversou, por último a fala."""
    aberto = f"ABERTO NA TELA\n{p.aberto}" if p.aberto else ""
    tela, volta = f"<TELA>\n{p.tela}\n</TELA>", _ja_aconteceu(p.tentativa)
    if not p.conversa:
        inicio = "CONVERSA ATÉ AGORA\nesta é a primeira fala"
        return [tela, inicio, aberto, f"PEDIDO\n{p.pedido}", volta]
    # O ASSUNTO é a última parte da conversa e vai encostado no pedido.
    antes, _, assunto = p.conversa.rpartition("\n\n")
    return [tela, antes, aberto, f"{assunto}\nPEDIDO: {p.pedido}", volta]


def mensagens(mapa: Mapa, p: PedidoDeAcao, hoje: date) -> list[dict[str, str]]:
    """As duas mensagens que vão à IA: instruções e pedido.

    Ex.: ``mensagens(mapa, PedidoDeAcao("adia a etapa", tela, ""), hoje)``.
    """
    regras = mapa.instrucoes(com_aberto=bool(p.aberto), conversa=bool(p.conversa))
    sistema = (
        f"{regras}\n\nHoje é {_DIAS[hoje.weekday()]}, {hoje.isoformat()}. "
        f"Próximos dias: {_calendario(hoje)}. "
        "Datas sem ano são as próximas a partir de hoje."
    )
    usuario = "\n\n".join(parte for parte in _partes_do_pedido(p) if parte)
    return [
        {"role": "system", "content": sistema},
        {"role": "user", "content": usuario},
    ]
