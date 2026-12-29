"""PUT /api/projetos/<id>/observacao: versão, conflito, histórico e texto puro."""

import datetime

import pytest
from sqlalchemy import text

from models import (
    Project,
    ProjectHistory,
    ProjectMember,
    UserNotification,
    db,
)
from services.observacao_documento import LIMITE_BYTES
from services.project_observacao import salvar_observacao
from time_utils import utc_now

TEXTO_DO_SEED = "Projeto principal para testes"


def _doc(*linhas: str, marcas: list[dict] | None = None) -> dict:
    extra = {"marks": marcas} if marcas else {}
    return {
        "type": "doc",
        "content": [
            {
                "type": "paragraph",
                "content": [{"type": "text", "text": linha, **extra}],
            }
            for linha in linhas
        ],
    }


NEGRITO = [{"type": "bold"}]


@pytest.fixture
def project_id(seed_data) -> int:
    return seed_data["project_id"]


def _salvar(client, project_id: int, doc: object, versao: object):
    return client.put(
        f"/api/projetos/{project_id}/observacao", json={"doc": doc, "versao": versao}
    )


def _projeto(client, project_id: int) -> dict:
    resposta = client.get(f"/api/projetos/{project_id}/detalhe")
    assert resposta.status_code == 200
    return resposta.get_json()["data"]["project"]


def _linhas_do_historico(app, project_id: int) -> list[tuple]:
    with app.app_context():
        return [
            (linha.user_id, linha.old_value, linha.new_value)
            for linha in ProjectHistory.query.filter_by(
                project_id=project_id, action_type="edit_observacao"
            ).order_by(ProjectHistory.id)
        ]


def _tornar_membro(app, project_id: int, user_id: int, dono: int, papel: str) -> None:
    with app.app_context():
        db.session.add(
            ProjectMember(
                project_id=project_id,
                user_id=user_id,
                granted_by_id=dono,
                papel=papel,
            )
        )
        db.session.commit()


# ── Leitura e gravação ───────────────────────────────────────────────────────


def test_observacao_antiga_sai_como_documento_sem_gravar(app, client_user, project_id):
    projeto = _projeto(client_user, project_id)
    assert projeto["observacao"] == TEXTO_DO_SEED
    assert projeto["observacao_doc"] == _doc(TEXTO_DO_SEED)
    assert projeto["observacao_versao"] == 0
    with app.app_context():
        assert db.session.get(Project, project_id).observacao_doc is None


def test_gravar_sobe_a_versao_e_deriva_o_texto(client_user, project_id):
    doc = _doc("Ação", "fim", marcas=NEGRITO)
    resposta = _salvar(client_user, project_id, doc, 0)
    assert resposta.status_code == 200
    esperado = {
        "observacao": "Ação\nfim",
        "observacao_doc": doc,
        "observacao_versao": 1,
    }
    assert resposta.get_json()["data"] == esperado
    projeto = _projeto(client_user, project_id)
    assert {chave: projeto[chave] for chave in esperado} == esperado


def test_versao_velha_e_recusada_sem_mudar_nada(client_user, project_id):
    assert _salvar(client_user, project_id, _doc("primeira"), 0).status_code == 200
    resposta = _salvar(client_user, project_id, _doc("segunda"), 0)
    assert resposta.status_code == 409
    assert resposta.get_json()["error"] == {
        "code": "conflito",
        "message": "Outra pessoa alterou esta observação enquanto você escrevia.",
    }
    projeto = _projeto(client_user, project_id)
    assert (projeto["observacao"], projeto["observacao_versao"]) == ("primeira", 1)


def test_reenvio_identico_com_versao_velha_vale(client_user, project_id):
    assert _salvar(client_user, project_id, _doc("texto"), 0).status_code == 200
    resposta = _salvar(client_user, project_id, _doc("texto"), 0)
    assert resposta.status_code == 200
    assert resposta.get_json()["data"]["observacao_versao"] == 1


def test_gravacao_que_entra_entre_a_leitura_e_o_update_da_conflito(
    app, seed_data, project_id
):
    """A sessão leu a versão 0; outra conexão gravou antes do UPDATE condicional."""
    from services.project_observacao import ConflitoDeObservacao

    with app.app_context():
        projeto = db.session.get(Project, project_id)
        assert projeto.observacao_versao == 0
        db.session.commit()
        db.session.refresh(projeto)
        db.session.expunge(projeto)
        with db.engine.begin() as outra:
            outra.execute(
                text(
                    "UPDATE project SET observacao = 'da outra', "
                    "observacao_versao = 1 WHERE id = :id"
                ),
                {"id": project_id},
            )
        with pytest.raises(ConflitoDeObservacao):
            salvar_observacao(projeto, _doc("minha"), 0, user_id=seed_data["user_id"])
        db.session.rollback()
        assert db.session.get(Project, project_id).observacao == "da outra"


def test_esvaziar_grava_nulo(app, client_user, project_id):
    assert _salvar(client_user, project_id, None, 0).status_code == 200
    with app.app_context():
        projeto = db.session.get(Project, project_id)
        assert (projeto.observacao, projeto.observacao_doc) == (None, None)
        assert projeto.observacao_versao == 1


@pytest.mark.parametrize(
    ("doc", "trecho"),
    [
        ({"type": "doc", "content": [{"type": "iframe"}]}, "não reconhece"),
        (_doc("a" * LIMITE_BYTES), "tamanho máximo"),
    ],
)
def test_documento_ruim_e_recusado_com_mensagem(client_user, project_id, doc, trecho):
    resposta = _salvar(client_user, project_id, doc, 0)
    assert resposta.status_code == 422
    assert trecho in resposta.get_json()["error"]["message"]
    assert _projeto(client_user, project_id)["observacao"] == TEXTO_DO_SEED


@pytest.mark.parametrize(
    "corpo", [None, [], {"versao": 0}, {"doc": None}, {"doc": None, "versao": True}]
)
def test_corpo_invalido_nao_apaga_a_observacao(client_user, project_id, corpo):
    resposta = client_user.put(f"/api/projetos/{project_id}/observacao", json=corpo)
    assert resposta.status_code == 422
    assert _projeto(client_user, project_id)["observacao"] == TEXTO_DO_SEED


def test_json_fundo_demais_e_422(client_user, project_id):
    fundo = "[" * 200_000 + "]" * 200_000
    resposta = client_user.put(
        f"/api/projetos/{project_id}/observacao",
        data='{"versao": 0, "doc": ' + fundo + "}",
        content_type="application/json",
    )
    assert resposta.status_code == 422


# ── Outros caminhos que mudam o texto ────────────────────────────────────────


def test_inline_com_outro_texto_derruba_a_formatacao(client_user, project_id):
    _salvar(client_user, project_id, _doc("rico", marcas=NEGRITO), 0)
    url = f"/api/projetos/{project_id}/inline"
    igual = client_user.post(url, json={"observacao": "rico"}).get_json()["data"]
    assert igual["project"]["observacao_doc"] == _doc("rico", marcas=NEGRITO)
    assert igual["project"]["observacao_versao"] == 1

    outro = client_user.post(url, json={"observacao": "puro"}).get_json()["data"]
    assert outro["project"]["observacao_doc"] == _doc("puro")
    assert outro["project"]["observacao_versao"] == 2
    # Quem estava com a versão 1 aberta não sobrescreve o texto novo.
    assert _salvar(client_user, project_id, _doc("velho"), 1).status_code == 409


def test_sql_direto_derruba_a_formatacao(app, client_user, project_id):
    _salvar(client_user, project_id, _doc("rico", marcas=NEGRITO), 0)
    with app.app_context():
        db.session.execute(
            text("UPDATE project SET observacao = 'por fora' WHERE id = :id"),
            {"id": project_id},
        )
        db.session.commit()
    assert _projeto(client_user, project_id)["observacao_doc"] == _doc("por fora")


def test_busca_e_csv_acham_o_texto_do_documento(client_user, project_id):
    _salvar(client_user, project_id, _doc("jabuticaba", marcas=NEGRITO), 0)
    busca = client_user.get("/api/busca?q=jabuticaba")
    assert "Projeto Auditoria" in busca.get_data(as_text=True)
    csv = client_user.get("/api/projetos/exportar?colunas=titulo,observacao")
    assert "jabuticaba" in csv.get_data(as_text=True)


# ── Permissões ───────────────────────────────────────────────────────────────


def test_permissoes(app, client, client_outsider, seed_data, project_id):
    assert _salvar(app.test_client(), project_id, None, 0).status_code == 401
    invisivel = _salvar(client_outsider, project_id, None, 0)
    inexistente = _salvar(client_outsider, 999999, None, 0)
    assert invisivel.status_code == inexistente.status_code == 404
    assert invisivel.get_json() == inexistente.get_json()

    _tornar_membro(
        app, project_id, seed_data["outsider_id"], seed_data["user_id"], "leitor"
    )
    assert _salvar(client_outsider, project_id, None, 0).status_code == 403
    assert _projeto(client_outsider, project_id)["observacao"] == TEXTO_DO_SEED


def test_projeto_finalizado_e_somente_leitura(app, client_admin, project_id):
    with app.app_context():
        db.session.get(Project, project_id).status = "Finalizado"
        db.session.commit()
    resposta = _salvar(client_admin, project_id, _doc("x"), 0)
    assert resposta.status_code == 422
    assert "somente leitura" in resposta.get_json()["error"]["message"]


# ── Histórico ────────────────────────────────────────────────────────────────


def test_gravacoes_seguidas_sao_uma_linha_e_nao_avisam_ninguem(
    app, client_user, client_admin, seed_data, project_id
):
    with app.app_context():
        avisos = UserNotification.query.count()
    for versao, palavra in enumerate(["um", "dois", "tres"]):
        assert (
            _salvar(client_user, project_id, _doc(palavra), versao).status_code == 200
        )
    pessoa, admin = seed_data["user_id"], seed_data["admin_id"]
    sessao = (pessoa, TEXTO_DO_SEED, "tres")
    assert _linhas_do_historico(app, project_id) == [sessao]

    _salvar(client_admin, project_id, _doc("do admin"), 3)
    _salvar(client_user, project_id, _doc("de volta"), 4)
    assert _linhas_do_historico(app, project_id) == [
        sessao,
        (admin, "tres", "do admin"),
        (pessoa, "do admin", "de volta"),
    ]
    with app.app_context():
        assert UserNotification.query.count() == avisos


def test_depois_de_meia_hora_abre_linha_nova(app, client_user, project_id):
    _salvar(client_user, project_id, _doc("manha"), 0)
    with app.app_context():
        linha = ProjectHistory.query.filter_by(action_type="edit_observacao").one()
        linha.timestamp = utc_now() - datetime.timedelta(minutes=31)
        db.session.commit()
    _salvar(client_user, project_id, _doc("tarde"), 1)
    assert len(_linhas_do_historico(app, project_id)) == 2


def test_so_formatacao_nao_vai_para_o_historico(app, client_user, project_id):
    resposta = _salvar(client_user, project_id, _doc(TEXTO_DO_SEED, marcas=NEGRITO), 0)
    assert resposta.get_json()["data"]["observacao_versao"] == 1
    assert _linhas_do_historico(app, project_id) == []
