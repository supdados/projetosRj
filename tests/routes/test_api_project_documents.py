"""Documentos do projeto: envio, leitura, exclusão com Desfazer e limpeza do disco."""

import datetime
import io
from pathlib import Path

import pytest

from models import (
    Project,
    ProjectDocument,
    ProjectHistory,
    ProjectMember,
    Task,
    UserNotification,
    db,
)
from services import project_documents
from time_utils import utc_now

PDF = b"%PDF-1.4 conteudo"
PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 16


def _jpeg(largura: int = 300, altura: int = 424, sobra: int = 32) -> bytes:
    """Cabeçalho JPEG com as medidas; o servidor não lê além dele."""
    medidas = altura.to_bytes(2, "big") + largura.to_bytes(2, "big")
    app0 = b"\xff\xe0\x00\x10" + b"0" * 14
    return b"\xff\xd8" + app0 + b"\xff\xc0\x00\x11\x08" + medidas + b"0" * sobra


JPEG = _jpeg()
DOCX = b"PK\x03\x04" + b"0" * 32


class PastaTemporaria:
    def __init__(self, caminho: Path) -> None:
        self.caminho = caminho

    def __call__(self) -> str:
        return str(self.caminho)


class CommitQueFalha:
    def __call__(self) -> None:
        db.session.flush()
        raise RuntimeError("Falha simulada no commit")


@pytest.fixture(autouse=True)
def pasta(tmp_path, monkeypatch) -> Path:
    destino = tmp_path / "documentos"
    destino.mkdir()
    monkeypatch.setattr(
        project_documents, "pasta_dos_documentos", PastaTemporaria(destino)
    )
    return destino


@pytest.fixture
def project_id(seed_data) -> int:
    return seed_data["project_id"]


def _enviar(client, project_id, conteudo=PDF, nome="ata.pdf", miniatura=None):
    dados = {"file": (io.BytesIO(conteudo), nome)}
    if miniatura is not None:
        dados["miniatura"] = (io.BytesIO(miniatura), "miniatura.jpg")
    return client.post(
        f"/api/projetos/{project_id}/documentos",
        data=dados,
        content_type="multipart/form-data",
    )


def _enviado(client, project_id, **opcoes) -> dict:
    resposta = _enviar(client, project_id, **opcoes)
    assert resposta.status_code == 200, resposta.get_json()
    return resposta.get_json()["data"]["documento"]


def _documentos(client, project_id) -> list[dict]:
    detalhe = client.get(f"/api/projetos/{project_id}/detalhe").get_json()
    return detalhe["data"]["documentos"]


def _arquivos(pasta: Path) -> set[str]:
    return {arquivo.name for arquivo in pasta.iterdir()}


def _tornar_membro(app, project_id, user_id, dono, papel) -> None:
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


# ── Envio ────────────────────────────────────────────────────────────────────


def test_envio_guarda_com_nome_aleatorio_e_tamanho(app, client_user, project_id, pasta):
    documento = _enviado(client_user, project_id, nome="Ata da reunião.pdf")
    assert documento["nome"] == "Ata da reunião.pdf"
    assert documento["tamanho"] == len(PDF)
    assert documento["enviado_por"] == "Usuario Auditoria"
    assert documento["enviado_por_mim"] and documento["pode_excluir"]
    assert documento["enviado_em"].endswith("Z")
    assert documento["url"] == f"/api/documentos/{documento['id']}"
    assert documento["url_miniatura"] is None
    with app.app_context():
        guardado = db.session.get(ProjectDocument, documento["id"]).stored_filename
    assert _arquivos(pasta) == {guardado}
    assert "Ata" not in guardado and guardado.endswith(".pdf")
    assert guardado not in str(documento)


def test_lista_vem_do_mais_novo_para_o_mais_antigo(client_user, project_id):
    primeiro = _enviado(client_user, project_id, nome="1.pdf")
    segundo = _enviado(client_user, project_id, nome="2.pdf")
    ids = [d["id"] for d in _documentos(client_user, project_id)]
    assert ids == [segundo["id"], primeiro["id"]]


@pytest.mark.parametrize(
    ("conteudo", "nome", "mensagem"),
    [
        (b"MZ", "virus.exe", "Tipo de arquivo não permitido."),
        (
            PNG,
            "falso.pdf",
            "Conteúdo do arquivo não corresponde à extensão informada.",
        ),
    ],
)
def test_arquivo_recusado_nao_fica_no_disco(
    client_user, project_id, pasta, conteudo, nome, mensagem
):
    resposta = _enviar(client_user, project_id, conteudo, nome)
    assert resposta.status_code == 422
    assert resposta.get_json()["error"]["message"] == mensagem
    assert _arquivos(pasta) == set()


def test_nome_comprido_mantem_a_extensao_e_perde_controle(client_user, project_id):
    documento = _enviado(client_user, project_id, nome="a\x01" + "b" * 300 + ".pdf")
    assert len(documento["nome"]) == 255
    assert documento["nome"].startswith("ab") and documento["nome"].endswith(".pdf")


def test_miniatura_boa_e_servida(client_user, project_id):
    documento = _enviado(
        client_user, project_id, conteudo=PNG, nome="foto.png", miniatura=JPEG
    )
    resposta = client_user.get(documento["url_miniatura"])
    assert (resposta.status_code, resposta.mimetype) == (200, "image/jpeg")
    assert resposta.data == JPEG
    assert documento["medidas_da_miniatura"] == [300, 424]


@pytest.mark.parametrize(
    "miniatura",
    [PNG, _jpeg(sobra=61_440), _jpeg(largura=1025), _jpeg(altura=0), b"\xff\xd8\xff"],
)
def test_miniatura_ruim_e_ignorada(client_user, project_id, pasta, miniatura):
    documento = _enviado(
        client_user, project_id, conteudo=PNG, nome="foto.png", miniatura=miniatura
    )
    assert documento["url_miniatura"] is None
    assert len(_arquivos(pasta)) == 1
    url = f"/api/documentos/{documento['id']}/miniatura"
    assert client_user.get(url).status_code == 404


def _por_miniatura(client, documento_id: int, miniatura: bytes = JPEG):
    return client.post(
        f"/api/documentos/{documento_id}/miniatura",
        data={"miniatura": (io.BytesIO(miniatura), "miniatura.jpg")},
        content_type="multipart/form-data",
    )


def test_miniatura_que_falta_entra_uma_vez_e_nunca_e_trocada(
    client_user, project_id, pasta
):
    documento = _enviado(client_user, project_id)
    assert documento["medidas_da_miniatura"] is None
    assert _por_miniatura(client_user, documento["id"], PNG).status_code == 422
    for enviada in (JPEG, _jpeg(100, 50)):
        resposta = _por_miniatura(client_user, documento["id"], enviada)
        assert resposta.status_code == 200
        posta = resposta.get_json()["data"]["documento"]
        assert posta["medidas_da_miniatura"] == [300, 424]
    assert client_user.get(posta["url_miniatura"]).data == JPEG
    assert len(_arquivos(pasta)) == 2


def test_de_duas_miniaturas_ao_mesmo_tempo_vale_a_primeira(
    app, client_user, project_id
):
    documento = _enviado(client_user, project_id)
    with app.app_context():
        assert project_documents.por_miniatura_que_falta(documento["id"], "a-1x1.jpg")
        assert not project_documents.por_miniatura_que_falta(
            documento["id"], "b-1x1.jpg"
        )


def test_so_quem_pode_excluir_poe_a_miniatura(
    client_user, client_editable, client_admin_comum, project_id
):
    documento = _enviado(client_user, project_id)
    assert _por_miniatura(client_editable, documento["id"]).status_code == 403
    assert _por_miniatura(client_admin_comum, documento["id"]).status_code == 200


def test_commit_que_falha_no_envio_nao_deixa_arquivo(
    client_user, project_id, pasta, monkeypatch
):
    monkeypatch.setattr(db.session, "commit", CommitQueFalha())
    resposta = _enviar(client_user, project_id, miniatura=JPEG)
    assert resposta.status_code == 500
    assert _arquivos(pasta) == set()


# ── Abrir e baixar ───────────────────────────────────────────────────────────


def test_pdf_abre_em_moldura_do_proprio_sistema_e_o_resto_nao(client_user, project_id):
    pdf = _enviado(client_user, project_id)
    foto = _enviado(client_user, project_id, conteudo=PNG, nome="foto.png")

    aberto = client_user.get(pdf["url"])
    assert aberto.data == PDF and aberto.mimetype == "application/pdf"
    assert aberto.headers["X-Frame-Options"] == "SAMEORIGIN"
    assert "frame-ancestors 'self'" in aberto.headers["Content-Security-Policy"]

    for url in (
        pdf["url"] + "?baixar=1",
        foto["url"],
        f"/api/projetos/{project_id}/detalhe",
    ):
        resposta = client_user.get(url)
        assert resposta.headers["X-Frame-Options"] == "DENY"
        assert "frame-ancestors 'none'" in resposta.headers["Content-Security-Policy"]


def test_tipo_servido_sai_da_extensao(client_user, project_id):
    texto = _enviado(client_user, project_id, conteudo="ação".encode(), nome="a.txt")
    word = _enviado(client_user, project_id, conteudo=DOCX, nome="minuta.docx")

    aberto = client_user.get(texto["url"])
    assert aberto.headers["Content-Type"] == "text/plain; charset=utf-8"
    assert "attachment" not in aberto.headers["Content-Disposition"]
    baixado = client_user.get(texto["url"] + "?baixar=1")
    assert baixado.headers["Content-Disposition"].startswith("attachment")
    assert (
        client_user.get(word["url"])
        .headers["Content-Disposition"]
        .startswith("attachment")
    )


def test_txt_do_windows_declara_a_codificacao_certa(client_user, project_id):
    antigo = _enviado(
        client_user, project_id, conteudo="Observação".encode("cp1252"), nome="a.txt"
    )
    aberto = client_user.get(antigo["url"])
    assert aberto.headers["Content-Type"] == "text/plain; charset=windows-1252"
    assert aberto.data.decode("cp1252") == "Observação"


# ── Permissões ───────────────────────────────────────────────────────────────


def _chamar(client, metodo: str, documento_id: int, sufixo: str):
    return getattr(client, metodo)(f"/api/documentos/{documento_id}{sufixo}")


ROTAS_DO_DOCUMENTO = [
    ("get", ""),
    ("get", "/miniatura"),
    ("post", "/miniatura"),
    ("post", "/delete"),
    ("post", "/restaurar"),
]


def test_quem_nao_ve_o_projeto_nao_alcanca_o_documento_pelo_id(
    app, client_user, client_outsider, project_id
):
    documento = _enviado(client_user, project_id, miniatura=JPEG)
    assert _enviar(app.test_client(), project_id).status_code == 401
    assert _enviar(client_outsider, project_id).status_code == 404
    for metodo, sufixo in ROTAS_DO_DOCUMENTO:
        anonimo = _chamar(app.test_client(), metodo, documento["id"], sufixo)
        assert anonimo.status_code == 401
        invisivel = _chamar(client_outsider, metodo, documento["id"], sufixo)
        inexistente = _chamar(client_outsider, metodo, 999999, sufixo)
        assert invisivel.status_code == 404
        assert invisivel.get_json() == inexistente.get_json()


def test_leitor_abre_mas_nao_escreve(
    app, client_user, client_outsider, seed_data, project_id
):
    documento = _enviado(client_user, project_id)
    _tornar_membro(
        app, project_id, seed_data["outsider_id"], seed_data["user_id"], "leitor"
    )
    assert client_outsider.get(documento["url"]).status_code == 200
    assert not _documentos(client_outsider, project_id)[0]["pode_excluir"]
    assert _enviar(client_outsider, project_id).status_code == 403
    for sufixo in ("/delete", "/restaurar"):
        resposta = _chamar(client_outsider, "post", documento["id"], sufixo)
        assert resposta.status_code == 403


def test_so_quem_enviou_ou_administrador_exclui(
    client_user, client_editable, client_admin_comum, project_id
):
    documento = _enviado(client_user, project_id)
    visto_por_outro = _documentos(client_editable, project_id)[0]
    assert not visto_por_outro["pode_excluir"]
    assert not visto_por_outro["enviado_por_mim"]
    negado = _chamar(client_editable, "post", documento["id"], "/delete")
    assert negado.status_code == 403
    assert "quem enviou" in negado.get_json()["error"]["message"]

    assert _documentos(client_admin_comum, project_id)[0]["pode_excluir"]
    excluido = _chamar(client_admin_comum, "post", documento["id"], "/delete")
    assert excluido.status_code == 200


def test_projeto_finalizado_so_deixa_abrir(app, client_user, project_id):
    documento = _enviado(client_user, project_id)
    with app.app_context():
        db.session.get(Project, project_id).status = "Finalizado"
        db.session.commit()
    assert _enviar(client_user, project_id).status_code == 422
    for sufixo in ("/delete", "/restaurar"):
        resposta = _chamar(client_user, "post", documento["id"], sufixo)
        assert resposta.status_code == 422
    assert client_user.get(documento["url"]).status_code == 200
    assert not _documentos(client_user, project_id)[0]["pode_excluir"]


# ── Exclusão, Desfazer e limpeza ─────────────────────────────────────────────


def test_excluir_some_de_tudo_e_desfazer_volta_com_o_mesmo_id(
    app, client_user, project_id, pasta
):
    documento = _enviado(client_user, project_id, miniatura=JPEG)
    excluido = _chamar(client_user, "post", documento["id"], "/delete")
    assert excluido.get_json()["data"] == {
        "documento_id": documento["id"],
        "documentos": [],
    }
    assert _documentos(client_user, project_id) == []
    for metodo, sufixo in ROTAS_DO_DOCUMENTO[:4]:
        resposta = _chamar(client_user, metodo, documento["id"], sufixo)
        assert resposta.status_code == 404
    assert len(_arquivos(pasta)) == 2

    for _ in range(2):  # a segunda vez não muda nada
        volta = _chamar(client_user, "post", documento["id"], "/restaurar")
        assert volta.get_json()["data"]["documento"] == documento
    assert client_user.get(documento["url"]).data == PDF
    with app.app_context():
        acoes = [
            linha.action_type
            for linha in ProjectHistory.query.filter(
                ProjectHistory.action_type.like("%_documento")
            ).order_by(ProjectHistory.id)
        ]
        avisos = UserNotification.query.filter(
            UserNotification.event_type.like("%documento%")
        ).count()
    assert acoes == ["add_documento", "delete_documento", "restore_documento"]
    assert avisos == 0


def test_excluido_ha_mais_de_uma_hora_some_de_vez(app, client_user, project_id, pasta):
    velho = _enviado(client_user, project_id, miniatura=JPEG)
    recente = _enviado(client_user, project_id, nome="recente.pdf")
    for documento in (velho, recente):
        _chamar(client_user, "post", documento["id"], "/delete")
    with app.app_context():
        linha = db.session.get(ProjectDocument, velho["id"])
        linha.deleted_at = utc_now() - datetime.timedelta(minutes=61)
        db.session.commit()

    _enviado(client_user, project_id, nome="novo.pdf")

    assert len(_arquivos(pasta)) == 2
    restaurar = _chamar(client_user, "post", velho["id"], "/restaurar")
    assert restaurar.status_code == 404
    assert _chamar(client_user, "post", recente["id"], "/restaurar").status_code == 200


def test_id_apagado_nao_volta_num_documento_novo(app, client_user, project_id):
    documento = _enviado(client_user, project_id)
    with app.app_context():
        db.session.delete(db.session.get(ProjectDocument, documento["id"]))
        db.session.commit()
    assert _enviado(client_user, project_id)["id"] > documento["id"]


def test_excluir_o_projeto_apaga_os_arquivos_dele(app, client_user, seed_data, pasta):
    project_id = seed_data["project_id"]
    _enviado(client_user, project_id, miniatura=JPEG)
    excluido = _enviado(client_user, project_id)
    _chamar(client_user, "post", excluido["id"], "/delete")
    _enviado(client_user, seed_data["project_complete_id"], nome="de-outro.pdf")
    assert len(_arquivos(pasta)) == 4

    assert client_user.delete(f"/api/projetos/{project_id}").status_code == 200
    assert len(_arquivos(pasta)) == 1
    with app.app_context():
        assert [d.filename for d in ProjectDocument.query] == ["de-outro.pdf"]


def test_exclusao_do_projeto_que_falha_nao_apaga_arquivo(
    client_user, project_id, pasta, monkeypatch
):
    _enviado(client_user, project_id)
    monkeypatch.setattr(db.session, "commit", CommitQueFalha())
    assert client_user.delete(f"/api/projetos/{project_id}").status_code == 500
    assert len(_arquivos(pasta)) == 1


def test_script_da_vpt_tambem_apaga_os_arquivos(
    app, client_user, project_id, pasta, tmp_path
):
    from scripts.admin.excluir_projetos_vpt import excluir_projetos

    _enviado(client_user, project_id)
    lista = tmp_path / "lista.csv"
    lista.write_text(f"id,titulo\n{project_id},Projeto Auditoria\n", encoding="utf-8")
    with app.app_context():
        excluir_projetos(apply=False, caminho_csv=lista)
        assert len(_arquivos(pasta)) == 1
        excluir_projetos(apply=True, caminho_csv=lista)
    assert _arquivos(pasta) == set()


# ── Tarefas para mencionar ───────────────────────────────────────────────────


def test_tarefas_para_mencao_so_do_projeto_e_com_arquivadas(
    app, client_user, seed_data, project_id
):
    with app.app_context():
        arquivada = Task(
            descricao="Arquivada",
            ordem=2,
            project_id=project_id,
            etapa_id=seed_data["etapa_id"],
            created_by_id=seed_data["user_id"],
            is_archived=True,
        )
        db.session.add(arquivada)
        db.session.commit()
        arquivada_id = arquivada.id
    detalhe = client_user.get(f"/api/projetos/{project_id}/detalhe").get_json()
    assert detalhe["data"]["tarefas_para_mencao"] == [
        {
            "id": seed_data["task_id"],
            "nome": "Item Auditoria",
            "etapa_id": None,
            "arquivada": False,
        },
        {
            "id": arquivada_id,
            "nome": "Arquivada",
            "etapa_id": seed_data["etapa_id"],
            "arquivada": True,
        },
    ]
