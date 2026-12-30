"""Palpites sobre o que deu errado numa sessão. É ajuda para quem lê, não sentença."""

from __future__ import annotations

import re
from datetime import datetime

from sessao_lida import CAMPO, simples, valor

LENTO = 3000


SEM_IA = {
    "controle ou resposta": "controle ou resposta",
    "resposta pronta": "resposta pronta, sem IA",
    "conta da tela": "conta da tela",
    "resposta à pergunta": "resposta à pergunta",
    "dito antes da pergunta": "dito antes da pergunta",
    "comando": "comando",
    "de novo": "de novo",
    "frase incompleta": "frase incompleta",
}


ENFEITE = {"ah", "eh", "e", "ou", "ai", "hum", "a", "o"}  # não mudam o que foi pedido


def parecidas(a: str, b: str) -> bool:
    x, y = set(simples(a).split()), set(simples(b).split())
    x, y = {w for w in x if len(w) > 2}, {w for w in y if len(w) > 2}
    return bool(x and y) and len(x & y) / min(len(x), len(y)) >= 0.6


DESDIZ = re.compile(
    r"^(?:(?:ah|ih|opa|ops|hum|mas|e) )*(?:nao|errei|errado|na verdade|alias|quer dizer|melhor|era)\b|\b(?:pedi|falei|melhor|errou|muito pouco|demais)\b"
)


def desmentida(x: dict, seguintes: list[dict]) -> list[str]:
    """O pedido foi refeito com outras palavras? Olha o que mudou, e não só o que foi dito."""
    pedidos = [y for y in seguintes if y["tipo"] == "pedido"]
    meus = {(m["item"], m.get("campo")): m for m in x["mudou"]}
    for y in pedidos[:3]:
        for m in y["mudou"]:
            eu = meus.get((m["item"], m.get("campo")))
            if not eu or not m.get("campo") or m["campo"] in ("tarefas", "etapas"):
                continue
            if m.get("depois") == eu.get("antes"):
                return [
                    f"o pedido seguinte (“{y['texto']}”) pôs de volta {CAMPO.get(m['campo'], m['campo'])} de “{m['nome']}”"
                ]
            if m["campo"] != "observacao" and DESDIZ.search(
                simples(y["texto"])
            ):  # duas mudanças seguidas no mesmo dado são normais; o que denuncia é a pessoa se corrigir
                return [f"a pessoa refez logo depois: “{y['texto']}”"]
    prox = pedidos[0] if pedidos else None
    if (
        prox
        and not x["mudou"]
        and prox["mudou"]
        and (x.get("fim") or {}).get("resultado") in ("nao_entendi", "nao_sei")
        and pedidos[0]["t"] - x["t"] < 20000
    ):
        return [f"só aconteceu no pedido seguinte: “{prox['texto']}”"]
    return []


DUVIDA = re.compile(
    r"\b(?:nao tenho certeza|nao entendi|qual delas|qual deles|qual destas|e esta mudanca|e em qual|de qual item)\b"
)


MANDA = re.compile(
    r"^(?:(?:e|ah|hum|entao|ta|agora|nao|opa|mas|ai|a|o) )*(?:volta|desfaz|tira|poe|bota|coloca|muda|troca|passa|adia|empurra|antecipa|puxa|conclui|exclui|apaga|cria|reabre|suspende|renomeia|some|deixa|joga|estica|encurta|chama|marca|comenta|avisa|anota|escreve|abre|fecha|inverte)\b"
)


CODIGO = re.compile(r"</?\w+>|\b[etd]\d+\b|\{\s*\"|\b\w+_\w+\b|\b\d{4}-\d\d-\d\d\b")


def por_dentro(x: dict, prox: dict | None) -> list[str]:
    """O que o próprio pedido já conta, sem depender de a pessoa reclamar depois."""
    s, fim, frase = [], x.get("fim", {}), simples(x["texto"])
    dito = [d["texto"] for d in x["disse"]]
    r = fim.get("resultado")
    if r != "nao_entendi" and any(DUVIDA.search(simples(d)) for d in dito):
        s.append("ficou em dúvida e perguntou")
    elif (
        any(d.get("pergunta") for d in x["disse"])
        and prox
        and prox["tipo"] == "pedido"
        and simples(prox["texto"]) in ("sim", "pode", "isso", "claro", "isso mesmo")
        and not any(f["nome"].endswith("_excluir") for f in x["funcoes"])
    ):
        s.append("pediu um sim para o que a pessoa já tinha dito")
    elif any(d.get("pergunta") for d in x["disse"]) and not any(
        re.search(
            r"\b(?:excluir|apagar|tarefas? abertas?|quem (?:e|sao)|quais as datas|quando (?:comeca|termina)|qual e (?:o|a))\b",
            simples(d["texto"]),
        )
        for d in x["disse"]
    ):
        s.append("perguntou em vez de fazer")
    if (
        x["mudou"] == []
        and MANDA.search(frase)
        and "?" not in x["texto"]
        and r in ("feito", "recusado")
        and not x.get("tela")
        and not any(
            f["ok"] and not f["nome"].startswith(("responder", "indisponivel"))
            for f in x["funcoes"]
        )
    ):
        s.append("era uma ordem, e nada mudou")
    if (
        x["mudou"] == []
        and x.get("tela")
        and set(x["tela"]["depois"]) == {"y"}
        and re.search(r"\b(?:comeco|inicio|fim|prazo|data)\b", frase)
        and re.search(r"\b(?:volta|muda|passa|poe)\b", frase)
    ):
        s.append("falou de uma data, e só a página andou")
    recusadas = [
        f.get("texto") or f["nome"]
        for f in x["funcoes"]
        if not f["ok"] and not f["nome"].startswith("tela_")
    ]
    if recusadas and not x["mudou"]:
        s.append(f"a chamada da IA foi recusada: {recusadas[0][:120]}")
    if any(CODIGO.search(d) for d in dito):
        s.append("apareceu código na resposta")
    if (
        not dito
        and not x["mudou"]
        and not x.get("tela")
        and not fim.get("feito")
        and r in ("feito", "recusado", "perguntou")
    ):
        s.append("ficou calado")
    if (g := x.get("segunda")) and g.get("vale") == "perguntar":
        s.append(
            "dois modelos leram e nenhum convenceu: "
            + "; ".join(g.get("porque") or [])[:120]
        )
    for m in x["mudou"]:
        a, d = (str(m.get(k) or "") for k in ("antes", "depois"))
        if (
            m.get("campo") in ("inicio", "fim")
            and re.fullmatch(r"\d{4}-\d\d-\d\d", a)
            and re.fullmatch(r"\d{4}-\d\d-\d\d", d)
            and abs((datetime.fromisoformat(d) - datetime.fromisoformat(a)).days) > 60
            and not re.search(
                r"\b(?:mes|meses|ano|20\d\d|janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b|\d/\d",
                frase + " " + x["texto"],
            )
        ):
            s.append(f"a data andou mais de dois meses: {valor(a)} → {valor(d)}")
            break
    return s


def suspeitas(entradas: list[dict]) -> None:
    """Marca em cada entrada o que parece erro, e por quê. É palpite para quem lê, não sentença."""
    falas = [x for x in entradas if x["tipo"] in ("fala", "pedido", "mouse")]
    for i, x in enumerate(falas):
        s: list[str] = []
        seguintes = [y for y in falas[i + 1 :] if y["t"] - x["t"] < 30000]
        prox = next((y for y in seguintes if y["tipo"] != "mouse"), None)
        if x["tipo"] == "fala":
            if x["como"] == "ignorada":
                if any(parecidas(x["texto"], y.get("texto", "")) for y in seguintes):
                    s.append("ignorou, e a pessoa repetiu logo depois: era com ele")
                elif x.get("vizinha") and len(simples(x["texto"]).split()) <= 5:
                    s.append("ignorou logo depois de um pedido: pode ter sido com ele")
            elif (
                x["como"] == "nada"
                and x.get("ouvido", {}).get("voz")
                and x["ouvido"]["voz"][1] - x["ouvido"]["voz"][0] > 500
            ):
                s.append("havia voz e nenhuma palavra foi reconhecida")
        elif x["tipo"] == "pedido":
            fim = x.get("fim", {})
            r = fim.get("resultado")
            s += {
                "nao_entendi": ["não entendeu"],
                "nao_sei": ["disse que não sabe fazer"],
                "recusado": (
                    []
                    if x["funcoes"]
                    and all(f["nome"].startswith("tela_") for f in x["funcoes"])
                    else ["não fez nada"]
                ),
            }.get(r, [])
            s += por_dentro(x, prox)
            for q, t, _ in x["depois"]:
                if q == "desfez" and t - x["t"] < 60000:
                    s.append(f"a pessoa desfez {round((t - x['t']) / 1000)} s depois")
            corrige = next(
                (
                    y
                    for y in seguintes
                    if y["tipo"] == "pedido"
                    and y.get("continua") == x["n"]
                    and (y.get("destino") or {}).get("tipo") == "corrige"
                ),
                None,
            )
            if corrige:
                s.append(f"a pessoa corrigiu em seguida: “{corrige['texto']}”")
            elif (
                prox
                and prox["tipo"] == "pedido"
                and re.match(
                    r"(?:nao|errei|na verdade|quer dizer)\b", simples(prox["texto"])
                )
                and not any("?" in d["texto"] for d in x["disse"])
            ):
                s.append(f"a pessoa disse logo depois: “{prox['texto']}”")
            elif (
                prox
                and prox.get("texto")
                and r != "feito"
                and parecidas(x["texto"], prox["texto"])
                and prox.get("continua") != x["n"]
            ):
                s.append("a pessoa pediu de novo, de outro jeito")
            s += desmentida(x, seguintes)
            itens = {m["item"] for m in x["mudou"]}
            if any(
                m["item"] in itens
                for y in seguintes
                if y["tipo"] == "mouse"
                for m in y["mudou"]
            ):
                s.append("a pessoa mexeu no mesmo item com o mouse logo depois")
            if x.get("duvidosa"):
                s.append(
                    f"a resposta traz números que não estão na tela: {', '.join(map(str, x['duvidosa']))}"
                )
            if (
                r == "feito"
                and not x["disse"]
                and not x["mudou"]
                and not x.get("tela")
                and not any(f["ok"] for f in x["funcoes"])
            ):
                s.append("a fala não teve efeito nenhum")
            if (
                not fim
                and not x["disse"]
                and not x["mudou"]
                and not any(d.get("quem") in SEM_IA for d in x["quem"])
            ):
                s.append("ficou sem resposta nenhuma")
            if (fim.get("primeira") or 0) > LENTO:
                s.append(f"demorou {fim['primeira'] / 1000:.1f} s".replace(".", ","))
        if x.get("conferido"):
            dito, ouvido = x["conferido"], x["ouvido_texto"]
            deu_certo = not s and (
                x.get("fim", {}).get("resultado") == "feito" or x.get("como") == "sobra"
            )
            diferenca = min(
                distancia(dito, ouvido), distancia(dito, x.get("texto") or ouvido)
            )
            if diferenca > 0.15 and not deu_certo:
                s.append(f"ERRO DE OUVIR: foi dito “{dito}”")
            elif s:
                s.append("ouviu certo: se há erro, é de entender")
        x["suspeitas"] = s


def distancia(a: str, b: str) -> float:
    x, y = ([w for w in simples(t).split() if w not in ENFEITE] for t in (a, b))
    linha = list(range(len(y) + 1))
    for i, w in enumerate(x, 1):
        ant, linha[0] = linha[0], i
        for j, v in enumerate(y, 1):
            ant, linha[j] = linha[j], min(
                linha[j] + 1, linha[j - 1] + 1, ant + (w != v)
            )
    return linha[-1] / max(1, len(x), len(y))
