"""Unitários do PRG do formulário de login (``routes/login_form_feedback.py``)."""

from __future__ import annotations

from urllib.parse import parse_qs, urlparse

import pytest
from flask import session

from routes.login_form_feedback import is_login_form_post, redirect_to_login_form


def _login_location_query(response) -> dict[str, list[str]]:
    location = urlparse(response.headers["Location"])
    assert location.path == "/login"
    return parse_qs(location.query)


@pytest.mark.parametrize(
    ("path", "method", "expected"),
    [
        ("/login", "POST", True),
        ("/login", "GET", False),
        ("/login/govbr", "GET", False),
        ("/api/conta/senha", "POST", False),
        # /logout só aceita GET: sem endpoint casado, nunca é o formulário.
        ("/logout", "POST", False),
    ],
)
def test_is_login_form_post_so_vale_para_post_em_login(app, path, method, expected):
    with app.test_request_context(path, method=method):
        assert is_login_form_post() is expected


def test_redirect_to_login_form_devolve_303_com_local_e_next_seguro(app):
    with app.test_request_context(
        "/login", method="POST", data={"next": "/projetos/1"}
    ):
        response = redirect_to_login_form("Aviso", "warning")

    assert response.status_code == 303
    assert _login_location_query(response) == {
        "local": ["1"],
        "next": ["/projetos/1"],
    }


def test_redirect_to_login_form_prefere_next_do_form_ao_da_query(app):
    with app.test_request_context(
        "/login?next=/tarefas", method="POST", data={"next": "/projetos/1"}
    ):
        do_form = redirect_to_login_form("Aviso", "warning")
    with app.test_request_context("/login?next=/tarefas", method="POST", data={}):
        da_query = redirect_to_login_form("Aviso", "warning")

    assert _login_location_query(do_form)["next"] == ["/projetos/1"]
    assert _login_location_query(da_query)["next"] == ["/tarefas"]


@pytest.mark.parametrize(
    "hostile_next", ["//evil.com", "/\\evil.com", "https://evil.com/x"]
)
def test_redirect_to_login_form_descarta_next_externo(app, hostile_next):
    with app.test_request_context("/login", method="POST", data={"next": hostile_next}):
        response = redirect_to_login_form("Aviso", "warning")

    assert _login_location_query(response) == {"local": ["1"]}


def test_redirect_to_login_form_grava_o_flash_na_sessao(app):
    with app.test_request_context("/login", method="POST", data={}):
        redirect_to_login_form("Credenciais inválidas. Tente novamente.", "danger")
        assert session["_flashes"] == [
            ("danger", "Credenciais inválidas. Tente novamente.")
        ]
