"""Gravação parcial do "Editar projeto" do celular (``/inline?parcial=1``).

Fixa a resposta do usuário de 28/12/2026 (r03-10a): o que está certo é gravado e
o campo recusado volta identificado. Sem o parâmetro (o computador), um campo
inválido continua recusando o pedido inteiro, com o mesmo corpo de resposta.
"""

from __future__ import annotations

from typing import Any

import pytest

from models import (
    IndicadorProjeto,
    OrgaoUnidade,
    Project,
    ProjectCustomLink,
    ProjectHistory,
    db,
)

LINK_RUIM = "ftp://arquivos.rj.gov.br"
# Resultado 1 é do objetivo 1: com o objetivo 2 a combinação é inválida.
EEGD_INVALIDA = {
    "objetivo_id": 2,
    "resultado_esperado_id": 1,
    "indicadores_ids": [],
}


class CommitRecusado:
    """Banco que aceita o flush e falha no commit."""

    def __call__(self) -> None:
        db.session.flush()
        raise RuntimeError("falha do banco")


def _salvar(client, project_id: int, corpo: dict[str, Any], *, parcial: bool = True):
    sufixo = "?parcial=1" if parcial else ""
    return client.post(f"/api/projetos/{project_id}/inline{sufixo}", json=corpo)


def _dados(resposta) -> dict[str, Any]:
    assert resposta.status_code == 200, resposta.get_json()
    return resposta.get_json()["data"]


def _campos(dados: dict[str, Any]) -> list[str]:
    return [recusado["campo"] for recusado in dados["recusados"]]


def _estado(app, project_id: int) -> dict[str, Any]:
    """O que está gravado, lido do banco numa sessão nova."""
    with app.app_context():
        projeto = db.session.get(Project, project_id)
        return {
            "titulo": projeto.titulo,
            "orgao_id": projeto.orgao_id,
            "observacao": projeto.observacao,
            "github": projeto.github_link,
            "eegd": (
                projeto.objetivo_id,
                projeto.resultado_esperado_id,
                [
                    item.indicador_id
                    for item in IndicadorProjeto.query.filter_by(project_id=project_id)
                ],
            ),
            "sei": [item.numero for item in projeto.sei_processes],
            "links": [
                (link.label, link.url, link.ordem)
                for link in ProjectCustomLink.query.filter_by(project_id=project_id)
            ],
        }


def _historico(app, project_id: int) -> list[str]:
    with app.app_context():
        return [
            item.action_description
            for item in ProjectHistory.query.filter_by(project_id=project_id)
        ]


def test_grava_o_que_esta_certo_e_diz_o_campo_recusado(app, client_user, seed_data):
    project_id = seed_data["project_id"]

    dados = _dados(
        _salvar(
            client_user,
            project_id,
            {"titulo": "Título novo", "github_link": LINK_RUIM, "observacao": "Nova"},
        )
    )

    assert _campos(dados) == ["github_link"]
    assert LINK_RUIM in dados["recusados"][0]["mensagem"]
    assert dados["project"]["titulo"] == "Título novo"
    estado = _estado(app, project_id)
    assert estado["titulo"] == "Título novo"
    assert estado["observacao"] == "Nova"
    assert estado["github"] is None


@pytest.mark.parametrize(
    ("corpo", "campo"),
    [
        ({"documentation_link": LINK_RUIM}, "documentation_link"),
        ({"product_link": LINK_RUIM}, "product_link"),
        ({"sei_processes": ["9" * 60]}, "sei_processes"),
        ({"orgao_id": 999999}, "orgao_id"),
        (EEGD_INVALIDA, "eegd"),
    ],
)
def test_cada_campo_recusado_vem_com_o_proprio_nome(
    app, client_user, seed_data, corpo, campo
):
    project_id = seed_data["project_id"]

    dados = _dados(_salvar(client_user, project_id, {**corpo, "titulo": "Título novo"}))

    assert _campos(dados) == [campo]
    assert _estado(app, project_id)["titulo"] == "Título novo"


def test_link_personalizado_recusado_traz_a_posicao_e_nao_mexe_na_lista(
    app, client_user, seed_data
):
    project_id = seed_data["project_id"]
    _salvar(
        client_user,
        project_id,
        {"custom_links": [{"label": "BI", "url": "https://bi.rj.gov.br"}]},
    )

    dados = _dados(
        _salvar(
            client_user,
            project_id,
            {
                "custom_links": [
                    {"label": "BI", "url": "https://bi.rj.gov.br/novo"},
                    {"label": "Arquivos", "url": LINK_RUIM},
                ]
            },
        )
    )

    assert _campos(dados) == ["custom_links"]
    assert dados["recusados"][0]["indice"] == 1
    assert _estado(app, project_id)["links"] == [("BI", "https://bi.rj.gov.br", 0)]


def test_eegd_grava_inteira_ou_nada_dela(app, client_user, seed_data):
    project_id = seed_data["project_id"]
    antes = _estado(app, project_id)["eegd"]

    dados = _dados(
        _salvar(client_user, project_id, {**EEGD_INVALIDA, "observacao": "Nova"})
    )

    assert _campos(dados) == ["eegd"]
    estado = _estado(app, project_id)
    assert estado["eegd"] == antes == (1, 1, [1])
    assert estado["observacao"] == "Nova"


def test_area_sem_permissao_nao_segura_os_outros_campos(app, client_user, seed_data):
    project_id = seed_data["project_id"]
    antes = _estado(app, project_id)["orgao_id"]
    with app.app_context():
        alheia = OrgaoUnidade.query.filter_by(sigla="VPD").one().id

    dados = _dados(
        _salvar(client_user, project_id, {"orgao_id": alheia, "titulo": "Título novo"})
    )

    assert _campos(dados) == ["orgao_id"]
    assert "permissão" in dados["recusados"][0]["mensagem"]
    estado = _estado(app, project_id)
    assert estado["orgao_id"] == antes != alheia
    assert estado["titulo"] == "Título novo"


def test_historico_registra_so_o_que_foi_gravado(app, client_user, seed_data):
    project_id = seed_data["project_id"]
    antes = len(_historico(app, project_id))

    _salvar(
        client_user,
        project_id,
        {
            "titulo": "Título novo",
            "sei_processes": ["9" * 60],
            "custom_links": [{"label": "Arquivos", "url": LINK_RUIM}],
        },
    )

    novos = _historico(app, project_id)[antes:]
    assert len(novos) == 1
    assert "Título novo" in novos[0]
    assert "SEI" not in novos[0]
    assert "links personalizados" not in novos[0]


def test_tudo_recusado_nao_grava_nem_registra(app, client_user, seed_data):
    project_id = seed_data["project_id"]
    antes = (_estado(app, project_id), _historico(app, project_id))

    dados = _dados(
        _salvar(
            client_user,
            project_id,
            {"github_link": LINK_RUIM, "sei_processes": ["9" * 60]},
        )
    )

    assert _campos(dados) == ["sei_processes", "github_link"]
    assert dados["changed"] == []
    assert (_estado(app, project_id), _historico(app, project_id)) == antes


def test_salvar_de_novo_nao_duplica_historico_nem_links(app, client_user, seed_data):
    """Inclui o reenvio do que já entrou: a resposta da 1ª vez pode ter se perdido."""
    project_id = seed_data["project_id"]
    links = [{"label": "BI", "url": "https://bi.rj.gov.br"}]
    primeiro = {"titulo": "Título novo", "custom_links": links}
    _salvar(client_user, project_id, {**primeiro, "github_link": LINK_RUIM})
    historico = _historico(app, project_id)

    dados = _dados(
        _salvar(
            client_user,
            project_id,
            {**primeiro, "github_link": "https://github.com/rj"},
        )
    )

    assert dados["recusados"] == []
    estado = _estado(app, project_id)
    assert estado["github"] == "https://github.com/rj"
    assert estado["links"] == [("BI", "https://bi.rj.gov.br", 0)]
    assert _historico(app, project_id) == historico


def test_falha_do_banco_nao_deixa_gravacao_pela_metade(
    app, client_user, seed_data, monkeypatch
):
    project_id = seed_data["project_id"]
    antes = (_estado(app, project_id), _historico(app, project_id))
    monkeypatch.setattr(db.session, "commit", CommitRecusado())

    resposta = _salvar(
        client_user,
        project_id,
        {
            "titulo": "Título novo",
            "custom_links": [{"label": "BI", "url": "https://bi.rj.gov.br"}],
            "objetivo_id": None,
            "resultado_esperado_id": None,
            "indicadores_ids": [],
            "github_link": LINK_RUIM,
        },
    )
    monkeypatch.undo()

    assert resposta.status_code == 500
    assert (_estado(app, project_id), _historico(app, project_id)) == antes


def test_projeto_finalizado_continua_recusado_por_inteiro(app, client_user, seed_data):
    project_id = seed_data["project_id"]
    with app.app_context():
        db.session.get(Project, project_id).status = "Finalizado"
        db.session.commit()

    resposta = _salvar(client_user, project_id, {"titulo": "Título novo"})

    assert resposta.status_code == 422
    assert _estado(app, project_id)["titulo"] == "Projeto Auditoria"


def test_computador_continua_tudo_ou_nada(app, client_user, seed_data):
    project_id = seed_data["project_id"]
    antes = (_estado(app, project_id), _historico(app, project_id))

    resposta = _salvar(
        client_user,
        project_id,
        {"titulo": "Título novo", "github_link": LINK_RUIM},
        parcial=False,
    )

    assert resposta.status_code == 422
    erro = resposta.get_json()["error"]
    assert erro["code"] == "validation"
    assert set(erro) == {"code", "message"}
    assert (_estado(app, project_id), _historico(app, project_id)) == antes


def test_resposta_do_computador_nao_ganha_campo(client_user, seed_data):
    dados = _dados(
        _salvar(
            client_user,
            seed_data["project_id"],
            {"titulo": "Título novo"},
            parcial=False,
        )
    )

    assert set(dados) == {"project", "changed"}
