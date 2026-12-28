"""Relatório de vínculos gov.br antigos a conferir (só leitura, CPF mascarado)."""

from __future__ import annotations

import pytest
from sqlalchemy import event

from models import db
from scripts.admin import listar_cpf_sem_primeiro_login as relatorio
from tests.govbr_link_fakes import CPF, CPF_FORMATADO, OUTRO_CPF, criar_conta


@pytest.fixture
def contas(app) -> dict[str, int]:
    with app.app_context():
        return {
            "pendente": criar_conta("maria.silva", cpf=CPF),
            "dona": criar_conta(CPF_FORMATADO),
            "vinculada_em_conflito": criar_conta("joao", cpf=OUTRO_CPF, sub="s1"),
            "dona_sem_ponto": criar_conta(OUTRO_CPF),
            "removida": criar_conta("saiu", cpf="39053344705", sub="s2", removida=True),
            "pendente_username_cpf": criar_conta("15350946056", cpf="15350946056"),
            "normal": criar_conta("ana", cpf="86288366757", sub="s3"),
            "sem_cpf": criar_conta("pedro"),
        }


def test_lista_so_as_contas_a_conferir(app, contas):
    with app.app_context():
        achadas = {a.user_id: a for a in relatorio.list_suspect_accounts()}

    esperadas = (
        "pendente",
        "vinculada_em_conflito",
        "removida",
        "pendente_username_cpf",
    )
    assert set(achadas) == {contas[nome] for nome in esperadas}
    pendente = achadas[contas["pendente"]]
    assert pendente.same_cpf_username_ids == (contas["dona"],)
    assert not pendente.first_login_done
    conflito = achadas[contas["vinculada_em_conflito"]]
    assert conflito.same_cpf_username_ids == (contas["dona_sem_ponto"],)
    assert achadas[contas["removida"]].removed


def test_saida_nao_mostra_cpf_completo(app, contas, capsys, monkeypatch):
    monkeypatch.setattr(relatorio, "_standalone_app", lambda: app)

    assert relatorio.main() == 0

    saida = capsys.readouterr().out
    assert "529********" in saida and "153********" in saida
    for cpf in (CPF, CPF_FORMATADO, OUTRO_CPF, "15350946056", "39053344705"):
        assert cpf not in saida
    assert "4 conta(s) a conferir: 2 sem primeiro login" in saida


def test_so_faz_select(app, contas):
    comandos: list[str] = []

    def anotar(_conn, _cursor, statement, *_args) -> None:
        comandos.append(statement)

    with app.app_context():
        event.listen(db.engine, "before_cursor_execute", anotar)
        relatorio.list_suspect_accounts()
        event.remove(db.engine, "before_cursor_execute", anotar)

    assert comandos
    assert all(comando.startswith("SELECT") for comando in comandos)
