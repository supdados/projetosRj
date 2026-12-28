"""Texto exibido dos objetivos, resultados e indicadores da EEGD."""

from __future__ import annotations

from typing import TYPE_CHECKING

from catalogs.objectives import (
    GOAL_CATALOG,
    INDICADORES_POR_RESULTADO,
    RESULTADOS_POR_OBJETIVO,
)

if TYPE_CHECKING:
    from models import Indicador, Objetivo, ResultadoEsperado

_DESCRICOES_POR_TABELA: dict[str, dict[int, str]] = {
    "objetivo": {item["id"]: item["descricao"] for item in GOAL_CATALOG},
    "resultado_esperado": {
        item["id"]: item["descricao"]
        for resultados in RESULTADOS_POR_OBJETIVO.values()
        for item in resultados
    },
    "indicador": {
        item["id"]: item["descricao"]
        for indicadores in INDICADORES_POR_RESULTADO.values()
        for item in indicadores
    },
}


def descricao_eegd(registro: Objetivo | ResultadoEsperado | Indicador) -> str:
    """Texto do catálogo para um registro do banco, casado pelo ID.

    Os bancos nasceram com os textos sem acento; ler do catálogo corrige a
    exibição no deploy, sem migrar dado. ID fora do catálogo mantém o texto do banco.

    Exemplo: ``descricao_eegd(projeto.objetivo)`` ->
    ``"5- Utilizar dados para decisões públicas"``.
    """
    descricoes = _DESCRICOES_POR_TABELA[registro.__tablename__]
    return descricoes.get(registro.id, registro.descricao)
