"""Lê os eventos de uma sessão do assistente e os junta por fala."""

from __future__ import annotations

import re
import unicodedata
from pathlib import Path

from services.assistente.sessoes import ler_jsonl

CAMPO = {
    "inicio": "início",
    "titulo": "título",
    "comentario": "comentário",
    "responsaveis": "responsável",
    "orgao": "órgão",
    "descricao": "descrição",
    "area": "área",
}


def simples(t: str) -> str:
    t = "".join(
        c
        for c in unicodedata.normalize("NFD", t.lower())
        if not unicodedata.combining(c)
    )
    return re.sub(r"[^a-z0-9]+", " ", t).strip()


def ler(sessao: Path) -> list[dict]:
    """Os eventos na ordem em que aconteceram."""
    return sorted(ler_jsonl(sessao / "eventos.jsonl"), key=lambda e: e.get("i", 0))


def valor(v: object) -> str:
    if v is None or v == "" or v == []:
        return "vazio"
    if isinstance(v, list):
        return ", ".join(str(x) for x in v)
    if isinstance(v, dict):
        return str(v.get("nome") or v.get("titulo") or "(registro)")
    return re.sub(r"^(\d{4})-(\d\d)-(\d\d)$", r"\3/\2/\1", str(v))


def texto_mudou(antes: object, depois: object) -> list[str]:
    """As linhas que saíram e as que entraram na observação."""
    a, d = (
        [x.strip() for x in str(t or "").split("\n") if x.strip()]
        for t in (antes, depois)
    )
    sai, entra = [x for x in a if x not in d], [x for x in d if x not in a]
    return [f"observação, saiu: “{x}”" for x in sai] + [
        f"observação, entrou: “{x}”" for x in entra
    ] or ["observação: só a aparência mudou"]


def mudancas(l: list[dict]) -> list[str]:
    r = []
    for m in l:
        campo = m.get("campo")
        if campo in ("tarefas", "etapas") and isinstance(m.get("depois"), list):
            continue  # a lista muda junto com o item, que já aparece
        if campo == "observacao":
            r += texto_mudou(m.get("antes"), m.get("depois"))
        elif not campo:
            r.append(
                f"{'criou' if m.get('antes') is None else 'excluiu'} “{m['nome']}”"
            )
        else:
            r.append(
                f"“{m['nome']}”, {CAMPO.get(campo, campo)}: {valor(m.get('antes'))} → {valor(m.get('depois'))}"
            )
    return r


def montar(eventos: list[dict]) -> list[dict]:
    """Junta os eventos em entradas, uma por fala ou texto, na ordem em que aconteceram."""
    entradas: list[dict] = []
    por_n: dict[int, dict] = {}
    por_fala: dict[int, dict] = {}
    destinos: dict[int, list[dict]] = {}
    for e in eventos:
        q, n = e["q"], e.get("n")
        if q == "destino":
            if e["como"] == "pedido":
                destinos.setdefault(e["fala"], []).append(e)
            else:
                x = {
                    "tipo": "fala",
                    "t": e["t"],
                    "fala": e["fala"],
                    "como": e["como"],
                    "texto": e.get("texto", ""),
                }
                entradas.append(x)
                por_fala.setdefault(e["fala"], x)
        elif q == "pedido":
            f = e.get("fala")
            d = destinos.get(f, [None])[-1] if f else None
            x = {
                "tipo": "pedido",
                "t": e["t"],
                "n": n,
                "origem": e["origem"],
                "texto": e["texto"],
                "fala": f,
                "destino": d,
                "continua": e.get("continua"),
                "incerta": e.get("incerta", False),
                "assunto": e.get("assunto"),
                "quem": [],
                "funcoes": [],
                "mudou": [],
                "disse": [],
                "depois": [],
            }
            entradas.append(x)
            por_n[n] = x
            if f:
                por_fala[f] = x
        elif q == "ouvido":
            for x in entradas:
                if x.get("fala") == e["fala"]:
                    x["ouvido"] = e
        elif q in ("escuta", "erro", "inicio", "saiu", "som"):
            entradas.append({"tipo": q, **{k: v for k, v in e.items() if k != "q"}})
        elif q == "mouse":
            entradas.append({"tipo": "mouse", "t": e["t"], "mudou": e["mudancas"]})
        elif q in ("desfez", "refez"):
            if x := por_n.get(e.get("de")):
                x["depois"].append((q, e["t"], n))
            if (x := por_n.get(n)) and n != e.get("de"):
                x[q] = e
                x["mudou"] += e["mudancas"]
            else:
                entradas.append(
                    {
                        "tipo": "mouse",
                        "t": e["t"],
                        "mudou": e["mudancas"],
                        "como": f"{q} pelo botão",
                    }
                )
        elif n in por_n:
            x = por_n[n]
            if q == "decidiu":
                x["quem"].append(e)
            elif q == "funcao":
                x["funcoes"].append(e)
            elif q == "mudou":
                x["mudou"] += e["mudancas"]
            elif q == "disse":
                x["disse"].append(e)
            elif q == "segunda":
                x["segunda"] = e
            elif q == "emendou":
                x["emendou"] = e["texto"]
            elif q == "segurou":
                x["segurou"] = e["texto"]
            elif q == "duvidosa":
                x["duvidosa"] = e["numeros"]
            elif q == "fim":
                x["fim"] = e
            elif q == "tela":
                x["tela"] = e
            elif q == "escolheu":
                x["escolheu"] = e["texto"]
    return entradas


def ouvido_de(x: dict) -> str:
    o = x.get("ouvido") or {}
    return o.get("final") or (
        o["versoes"][-1][1] if o.get("versoes") else x.get("texto", "")
    )


def som_de(sessao: Path, x: dict) -> Path | None:
    if not x.get("fala"):
        return None
    p = sessao / "sons" / f"fala-{x['fala']:03d}.wav"
    return p if p.exists() else None
