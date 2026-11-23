"""Contrato de FONTE entre o formulário de login da SPA e o ``POST /login``.

O formulário é POST nativo (sem fetch): nem o pytest nem o vitest exercitam o
componente renderizado. Se alguém renomear ``name="username"`` ou
``name="csrf_token"``, ou mudar o ``action``, as duas suítes seguiriam verdes e,
em produção, todo login local cairia em "Usuário e senha são obrigatórios." ou
em "A página de login expirou". Este teste lê os ``.svelte`` e confere cada
atributo contra as constantes que o backend usa de fato.

Substitui ``test_auth_login_template_contract.py``, que fazia o mesmo com o
``templates/auth/login.html`` (apagado na migração do /login para a SPA).
"""

from __future__ import annotations

from pathlib import Path

import pytest
from flask import url_for

from routes.login_form_feedback import (
    LOGIN_NEXT_FIELD,
    LOGIN_PASSWORD_FIELD,
    LOGIN_USERNAME_FIELD,
)

_FRONTEND_SRC = Path(__file__).resolve().parents[2] / "frontend" / "src"
_LOGIN_COMPONENTS = _FRONTEND_SRC / "lib" / "components" / "login"
_LOCAL_LOGIN_FORM = _LOGIN_COMPONENTS / "LocalLoginForm.svelte"
_GOVBR_LOGIN_BUTTON = _LOGIN_COMPONENTS / "GovBrLoginButton.svelte"
_LOGIN_PARAMS = _FRONTEND_SRC / "lib" / "utils" / "loginParams.ts"

# Default do Flask-WTF (CSRFProtect valida o campo com este nome).
_DEFAULT_CSRF_FIELD = "csrf_token"


def _read_source(path: Path) -> str:
    return path.read_text(encoding="utf-8")


@pytest.fixture
def login_form_source() -> str:
    return _read_source(_LOCAL_LOGIN_FORM)


def test_formulario_posta_nativo_no_endpoint_de_login(app, login_form_source):
    with app.test_request_context():
        login_path = url_for("main.login_page")

    assert 'id="lpLocalForm"' in login_form_source
    assert 'method="POST"' in login_form_source
    assert f'action="{login_path}"' in login_form_source
    # O `enhance` de $app/forms trocaria o POST nativo por fetch: o 303/302 do
    # Flask (PRG) deixaria de navegar a página. (O comentário do componente cita
    # `use:enhance`; por isso a checagem é pelo import.)
    assert "$app/forms" not in login_form_source


def test_campos_tem_os_nomes_que_o_backend_le(app, login_form_source):
    csrf_field = app.config.get("WTF_CSRF_FIELD_NAME", _DEFAULT_CSRF_FIELD)

    for field in (
        csrf_field,
        LOGIN_NEXT_FIELD,
        LOGIN_USERNAME_FIELD,
        LOGIN_PASSWORD_FIELD,
    ):
        assert f'name="{field}"' in login_form_source, field


def test_link_govbr_recarrega_a_pagina_e_aponta_para_o_endpoint(app):
    button_source = _read_source(_GOVBR_LOGIN_BUTTON)
    params_source = _read_source(_LOGIN_PARAMS)
    with app.test_request_context():
        govbr_path = url_for("main.login_govbr")
        login_path = url_for("main.login_page")

    # Sem data-sveltekit-reload o router do Kit intercepta o clique (mesma
    # origem) e o fluxo OIDC nunca sai para o IdP.
    assert "data-sveltekit-reload" in button_source
    assert "buildGovbrLoginHref(next)" in button_source
    assert f"const GOVBR_LOGIN_PATH = '{govbr_path}';" in params_source
    assert f"const LOGIN_PATH = '{login_path}';" in params_source
