"""Mostra uma sessão do assistente: o que foi dito, ouvido e feito, e os prováveis erros.

    python scripts/assistente/ver_sessao.py             a última sessão
    python scripts/assistente/ver_sessao.py 2           a penúltima, ou o começo do nome dela
    python scripts/assistente/ver_sessao.py --lista     as sessões que há
    python scripts/assistente/ver_sessao.py --erros     só os trechos com provável erro
    python scripts/assistente/ver_sessao.py --json      um objeto por fala, para um agente ler
    python scripts/assistente/ver_sessao.py --apagar <nome|todas>   texto e som
    python scripts/assistente/ver_sessao.py --testes …  o mesmo, nas dos testes automáticos

Lê instance/assistente/, onde só o usuário do serviço entra: na VM, rode como ele.
"""

from __future__ import annotations

import json
import shutil
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from sessao_lida import ler, montar, mudancas, ouvido_de, simples, som_de  # noqa: E402
from sessao_suspeitas import SEM_IA, suspeitas  # noqa: E402

from services.assistente.sessoes import (  # noqa: E402
    fechar_abertas,
    ler_jsonl,
    limpar,
    listar,
)

RAIZ = PROJECT_ROOT / "instance" / "assistente"
COR = sys.stdout.isatty()


DESTINO = {
    "ignorada": "tratou como conversa e ignorou",
    "nada": "não virou palavra nenhuma, ou ficou sem destino",
    "parou": "parou o que fazia",
    "sobra": "era o fim da fala anterior; descartou",
}


TIPO = {
    "novo": "pedido novo",
    "continua": "juntou com a fala anterior",
    "corrige": "correção da fala anterior",
    "revisto": "o reconhecedor mudou o texto depois; refez",
}


MOTOR = {
    "tiny": " (TinyASR, no próprio computador)",
    "local": " (Chrome, no próprio computador)",
    "nuvem": " (Chrome, pela internet)",
}


def cor(t: str, c: str) -> str:
    return f"\033[{c}m{t}\033[0m" if COR else t


def preparar(sessao: Path) -> list[dict]:
    fechar_abertas(sessao)
    entradas = montar(ler(sessao))
    conferido = {c["id"]: c["text"] for c in ler_jsonl(sessao / "conferido.jsonl")}
    ultimo = None
    for x in entradas:
        x["ouvido_texto"] = ouvido_de(x)
        x["vizinha"] = ultimo is not None and x["t"] - ultimo < 15000
        if x["tipo"] == "pedido":
            ultimo = x["t"]
        if x.get("fala"):
            x["conferido"] = conferido.get(f"{sessao.name}-{x['fala']:03d}")
        som = som_de(sessao, x)
        x["som"] = str(som) if som else None
    suspeitas(entradas)
    return entradas


def quem_decidiu(x: dict) -> str:
    r = []
    for d in x["quem"]:
        if d["quem"] == "frase pronta":
            r.append("frase pronta: " + " + ".join(d.get("frases") or []))
        elif d["quem"] == "memória":
            r.append(f"memória: {d.get('porque', '')}")
        else:
            r.append(
                (SEM_IA.get(d["quem"]) or f"IA ({d['quem']})")
                + (f" ({d['porque']})" if d.get("porque") else "")
            )
    return "; ".join(dict.fromkeys(r))


def relato(sessao: Path, entradas: list[dict], so_erros: bool = False) -> str:
    inicio = next((x for x in entradas if x["tipo"] == "inicio"), None)
    zero = (
        datetime.fromisoformat(inicio["quando"].replace("Z", "+00:00")).astimezone(
            timezone(-timedelta(minutes=inicio["fuso"]))
        )
        - timedelta(milliseconds=inicio["t"])
        if inicio
        else None
    )
    hora = lambda t: (
        (zero + timedelta(milliseconds=t)).strftime("%H:%M:%S")
        if zero
        else f"{t / 1000:.1f}s"
    )  # noqa: E731
    falas = [x for x in entradas if x["tipo"] in ("fala", "pedido")]
    ruins = [x for x in falas if x["suspeitas"]]
    l = [
        cor(f"Sessão {sessao.name}", "1")
        + f" · {len(falas)} falas ou textos, {len(ruins)} com provável erro"
        + (f" · janela {inicio['janela'][0]}×{inicio['janela'][1]}" if inicio else ""),
        "",
    ]
    k = 0
    for x in entradas:
        if x["tipo"] in ("fala", "pedido"):
            k += 1
        if so_erros and not x.get("suspeitas"):
            continue
        t = hora(x["t"])
        if x["tipo"] == "escuta":
            l.append(
                cor(
                    f"{t}  — {'trocou de reconhecedor' if x.get('trocou') else 'escuta ligada' if x['ligada'] else 'escuta desligada'}{MOTOR.get(x.get('motor'), '') or (' (reconhecimento no próprio computador)' if x.get('local') else '')}{': ' + x['motivo'] if x.get('motivo') else ''}",
                    "2",
                )
                + "\n"
            )
        elif x["tipo"] == "som":
            if not x["gravando"]:
                l.append(
                    cor(f"{t}  — o som não está sendo gravado: {x['motivo']}", "31")
                    + "\n"
                )
        elif x["tipo"] == "saiu":
            l.append(cor(f"{t}  — página fechada", "2"))
        elif x["tipo"] == "erro":
            l.append(cor(f"{t}  — erro da página: {x['texto']}", "31") + "\n")
        elif x["tipo"] == "mouse":
            l.append(
                f"{t}  {x.get('como', 'à mão')}  "
                + "; ".join(mudancas(x["mudou"]))
                + "\n"
            )
        elif x["tipo"] in ("fala", "pedido"):
            l += [linha_da_fala(x, k, t, sessao), ""]
    return "\n".join(l)


def linha_da_fala(x: dict, k: int, t: str, sessao: Path) -> str:
    marca = cor(" ◀ PROVÁVEL ERRO", "1;31") if x["suspeitas"] else ""
    l = [
        cor(
            f"{t}  {k}. {'“' + (x['ouvido_texto'] if x.get('ouvido') else x['texto']) + '”'}",
            "1",
        )
        + (" (escrito)" if x.get("origem") == "texto" else "")
        + marca
    ]
    por = lambda nome, v: (
        l.append(f"            {nome:<10} {v}") if v else None
    )  # noqa: E731
    o = x.get("ouvido") or {}
    por("foi dito", x.get("conferido") and f"“{x['conferido']}” (Whisper)")
    v = [w for _, w in o.get("versoes", [])]
    mudou = [
        a
        for a, b in zip(v, v[1:])
        if not simples(b).startswith(simples(a)[: max(1, len(simples(a)) - 3)])
    ]
    por(
        "mudou",
        mudou
        and "o reconhecedor escreveu antes: "
        + ", ".join(f"“{m}”" for m in dict.fromkeys(mudou)),
    )
    por(
        "ou então",
        o.get("alternativas") and ", ".join(f"“{a}”" for a in o["alternativas"][:4]),
    )
    por(
        "ouvido",
        o.get("motor") and o["motor"] != "tiny" and "pela reserva" + MOTOR[o["motor"]],
    )
    por(
        "ouviu",
        o.get("reouviu") and f"de novo {o['reouviu']}x, porque o reconhecedor emudeceu",
    )
    if x["tipo"] == "fala":
        por(
            "destino",
            DESTINO.get(x["como"], x["como"])
            + (
                f": “{x['texto']}”"
                if x["texto"] and simples(x["texto"]) != simples(x["ouvido_texto"])
                else ""
            ),
        )
    else:
        d = x["destino"] or {}
        if d.get("tipo") and d["tipo"] != "novo" or d.get("partiu"):
            por(
                "juntou",
                (TIPO.get(d["tipo"], d["tipo"]) if d["tipo"] != "novo" else "")
                + (" partiu a fala em dois pedidos" if d.get("partiu") else ""),
            )
        if simples(x["texto"]) != simples(x["ouvido_texto"]):
            por("pedido", f"“{x['texto']}”")
        por(
            "emendou",
            x.get("emendou") and f"“{x['emendou']}”, com o que tinha ficado faltando",
        )
        por("incerto", x["incerta"] and "não teve certeza de que era pedido")
        a = x["assunto"]
        por(
            "lembrava",
            a
            and any(
                q.get("quem") == "memória"
                or str(q.get("quem", "")).startswith(("mistral", "llama"))
                for q in x["quem"]
            )
            and f"{', '.join(a['assunto']) if isinstance(a['assunto'], list) else a['assunto']}, de {round(a['ha_ms'] / 1000)} s antes",
        )
        por("decidiu", quem_decidiu(x))
        for f in x["funcoes"]:
            por(
                "chamou",
                f"{f['nome']} {json.dumps(f['args'], ensure_ascii=False)}"
                + ("" if f["ok"] else f"  NÃO DEU: {f.get('texto', '')}"),
            )
        for m in mudancas(x["mudou"])[:12]:
            por("mudou", m)
        if x.get("tela"):
            a, d2 = x["tela"]["antes"], x["tela"]["depois"]
            por(
                "tela",
                "; ".join(
                    {
                        "y": f"página {'desceu' if d2.get('y', 0) > a.get('y', 0) else 'subiu'} {abs(d2.get('y', 0) - a.get('y', 0))} px",
                        "documento": f"documento: {d2.get('documento') or 'fechou'}",
                        "tarefas": f"tarefas à mostra: {d2.get('tarefas') or 'nenhuma'}",
                        "observacao": f"observação {d2.get('observacao') or 'recolhida'}",
                    }[c]
                    for c in d2
                ),
            )
        for d3 in x["disse"]:
            por(
                "respondeu" if not d3.get("pergunta") else "perguntou",
                f"“{d3['texto']}”"
                + (f" [{' | '.join(d3['opcoes'])}]" if d3.get("opcoes") else ""),
            )
        por("não mudou", x.get("segurou"))
        por(
            "resultado",
            {
                "cancelado": "a pessoa disse não; nada mudou",
                "parado": "a pessoa mandou parar",
                "nao_entendi": "não entendeu",
            }.get((x.get("fim") or {}).get("resultado")),
        )
        por("escolheu", x.get("escolheu") and f"“{x['escolheu']}”")
        if x.get("desfez"):
            por("desfez", f"o pedido “{x['desfez']['pedido']}”")
        if x.get("refez"):
            por("refez", f"o pedido “{x['refez']['pedido']}”")
        f = x.get("fim") or {}
        partes = [
            (
                f"calou → fechou {d['silencio']} ms"
                if (x["destino"] or {}).get("silencio") is not None
                and (d := x["destino"])
                else ""
            ),
            (
                f"→ primeira mudança {f['primeira']} ms"
                if f.get("primeira") is not None
                else ""
            ),
            f"→ fim {f['total']} ms" if f.get("total") else "",
            f"{f['idas'] + 1} idas à IA" if f.get("idas") else "",
        ]
        por("tempo", " ".join(p for p in partes if p))
    por("som", x["som"] and str(Path(x["som"]).relative_to(sessao.parent)))
    for s in x["suspeitas"]:
        por("suspeita", cor(s, "31"))
    return "\n".join(l)


def escolher(pasta: Path, qual: str | None) -> Path:
    todas = listar(pasta)
    if not todas:
        sys.exit(f"Nenhuma sessão em {pasta}")
    if qual is None:
        return todas[0]
    if qual.isdigit() and len(qual) < 4:
        if not 1 <= int(qual) <= len(todas):
            sys.exit(f"Há {len(todas)} sessões; você pediu a {qual}.")
        return todas[int(qual) - 1]
    achadas = [p for p in todas if p.name.startswith(qual)]
    if len(achadas) != 1:
        sys.exit(
            f"{'Nenhuma sessão começa' if not achadas else f'{len(achadas)} sessões começam'} com {qual}. Veja a lista com --lista"
        )
    return achadas[0]


def apagar(pasta: Path, qual: str) -> str:
    alvos = listar(pasta) if qual == "todas" else [escolher(pasta, qual)]
    for p in alvos:
        shutil.rmtree(p)
    return (
        f"Apagadas {len(alvos)} sessões."
        if len(alvos) != 1
        else f"Apagada a sessão {alvos[0].name}."
    )


def main(args: list[str], raiz: Path = RAIZ) -> None:
    pasta = raiz / ("sessoes-teste" if "--testes" in args else "sessoes")
    opcoes, livres = {a for a in args if a.startswith("--")}, [
        a for a in args if not a.startswith("--")
    ]
    if desconhecida := opcoes - {
        "--lista",
        "--json",
        "--apagar",
        "--testes",
        "--erros",
        "--ajuda",
    }:
        sys.exit(f"Não conheço {', '.join(desconhecida)}.\n{__doc__}")
    if "--ajuda" in opcoes:
        return print(__doc__)
    limpar(pasta)
    if "--apagar" in opcoes:
        if not livres:
            sys.exit("Diga qual: --apagar <nome> ou --apagar todas")
        return print(apagar(pasta, livres[0]))
    if "--lista" in opcoes:
        for i, p in enumerate(listar(pasta), 1):
            e = preparar(p)
            falas = [x for x in e if x["tipo"] in ("fala", "pedido")]
            marca = p / "dono"
            quem = f"usuário {marca.read_text()}, " if marca.exists() else ""
            print(
                f"{i:>3}  {p.name}  {quem}{len(falas)} falas, {sum(1 for x in falas if x['suspeitas'])} com provável erro, {len(list((p / 'sons').glob('*.wav')))} sons"
            )
        return None
    sessao = escolher(pasta, livres[0] if livres else None)
    entradas = preparar(sessao)
    if "--json" in opcoes:
        for x in entradas:
            x.pop("vizinha", None)
            print(json.dumps(x, ensure_ascii=False))
        return None
    print(relato(sessao, entradas, "--erros" in opcoes))


if __name__ == "__main__":
    main(sys.argv[1:])
