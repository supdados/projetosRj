"""Quando o assistente existe: ``ASSISTENTE_ATIVO`` ligado e a IA com credencial."""

from __future__ import annotations

import json
from collections.abc import Mapping

from services.ai.watsonx_client import ia_habilitada


def assistente_ativo(config: Mapping[str, object]) -> bool:
    """As duas condições juntas; sem uma delas, as rotas respondem 404.

    Ex.: ``assistente_ativo({"ASSISTENTE_ATIVO": True})`` sem credencial → ``False``.
    """
    return bool(config.get("ASSISTENTE_ATIVO")) and ia_habilitada()


def registro_ativo(config: Mapping[str, object]) -> bool:
    """Guardar falas e som é uma segunda escolha, e nunca vale com o assistente desligado."""
    return assistente_ativo(config) and bool(config.get("ASSISTENTE_REGISTRO"))


def meta_do_shell(config: Mapping[str, object]) -> str:
    """Conteúdo de ``<meta name="assistente">``: vazio desliga o assistente na página.

    Ex.: ligado e sem registro → ``'{"registro":false,"som":false}'``.
    """
    if not assistente_ativo(config):
        return ""
    guarda = registro_ativo(config)
    return json.dumps({"registro": guarda, "som": guarda}, separators=(",", ":"))
