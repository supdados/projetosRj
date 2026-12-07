"""Contrato do número do atalho "Pendentes" do Início no celular.

O Início NÃO chama ``/api/projetos-pendentes`` (consulta cara): numera o atalho
com ``counts.projects.em_atraso`` de ``/api/dashboard``, que ele já recebe.
Isso só vale enquanto esse número for IGUAL à quantidade de projetos que a tela
Pendentes lista na janela padrão (``summary_counts.total_projects`` com
``periodo=atrasados``; no desktop é o "N projetos no foco", no celular os
grupos da lista até o fim da rolagem), na mesma área e para a mesma pessoa. Os
dois saem do
critério único de ``services/atraso.py``; este teste trava a igualdade pelas
duas APIs, com os casos que poderiam separá-las.
"""

from __future__ import annotations

import datetime

import pytest
from flask.testing import FlaskClient

from models import Etapa, OrgaoUnidade, Project, db
from services.atraso import hoje_utc
from tests._orgao_helpers import ensure_orgao

# Mais de 15 (uma página de Pendentes): o total não pode ser o da página.
PROJETOS_ATRASADOS_NA_AUDITORIA = 16


def _novo_projeto(titulo: str, orgao: OrgaoUnidade, status: str = "Vigente") -> int:
    projeto = Project(
        titulo=titulo,
        orgao_id=orgao.id,
        orgao=orgao.sigla,
        prioridade="media",
        status=status,
        objetivo_id=1,
        resultado_esperado_id=1,
    )
    db.session.add(projeto)
    db.session.flush()
    return projeto.id


def _nova_etapa(
    project_id: int,
    *,
    dias_ate_o_fim: int,
    done: bool = False,
    entry_type: str = "manual",
) -> None:
    hoje = hoje_utc()
    db.session.add(
        Etapa(
            descricao="Etapa do contrato",
            data_inicio=hoje - datetime.timedelta(days=30),
            data_fim=hoje + datetime.timedelta(days=dias_ate_o_fim),
            iniciada=done,
            done=done,
            project_id=project_id,
            ordem=0,
            entry_type=entry_type,
        )
    )


def _subarea_da_auditoria() -> OrgaoUnidade:
    auditoria = ensure_orgao("Auditoria")
    subarea = OrgaoUnidade(
        sigla="AUDSUB",
        nome="Subárea da Auditoria",
        tipo="Coordenadoria",
        pai_id=auditoria.id,
        ordem=0,
        ativo=True,
    )
    db.session.add(subarea)
    db.session.flush()
    return subarea


def _semeia_casos_de_fronteira() -> dict[str, int]:
    """Projetos que contam e que NÃO contam como "atrasado" (os dois lados)."""
    auditoria = ensure_orgao("Auditoria")
    subarea = _subarea_da_auditoria()
    vpd = ensure_orgao("VPD")
    for indice in range(PROJETOS_ATRASADOS_NA_AUDITORIA):
        _nova_etapa(
            _novo_projeto(f"Atrasado {indice}", auditoria), dias_ate_o_fim=-indice - 1
        )
    varias_vencidas = _novo_projeto("Três etapas vencidas", auditoria)
    for dias in (-1, -5, -40):
        _nova_etapa(varias_vencidas, dias_ate_o_fim=dias)
    _nova_etapa(_novo_projeto("Atrasado na subárea", subarea), dias_ate_o_fim=-3)
    _nova_etapa(_novo_projeto("Atrasado no VPD", vpd), dias_ate_o_fim=-3)
    # Não contam: finalizado, fronteira (fim hoje), vencida concluída, reunião
    # e etapa só em andamento.
    _nova_etapa(
        _novo_projeto("Finalizado", auditoria, status="Finalizado"), dias_ate_o_fim=-9
    )
    _nova_etapa(_novo_projeto("Fim hoje", auditoria), dias_ate_o_fim=0)
    _nova_etapa(_novo_projeto("Concluída", auditoria), dias_ate_o_fim=-9, done=True)
    _nova_etapa(
        _novo_projeto("Só reunião", auditoria),
        dias_ate_o_fim=-9,
        entry_type="google_meeting",
    )
    _nova_etapa(_novo_projeto("Em andamento", auditoria), dias_ate_o_fim=10)
    db.session.commit()
    return {"auditoria_id": auditoria.id, "subarea_id": subarea.id}


def _dados(client: FlaskClient, url: str) -> dict:
    resposta = client.get(url)
    assert resposta.status_code == 200, (url, resposta.get_json())
    return resposta.get_json()["data"]


def _atrasados_do_painel(client: FlaskClient, orgao: int | None) -> int:
    query = f"?orgao={orgao}" if orgao is not None else ""
    return _dados(client, f"/api/dashboard{query}")["counts"]["projects"]["em_atraso"]


def _projetos_no_foco(client: FlaskClient, orgao: int | None) -> int:
    query = f"&orgao={orgao}" if orgao is not None else ""
    dados = _dados(client, f"/api/projetos-pendentes?periodo=atrasados{query}")
    return dados["summary_counts"]["total_projects"]


@pytest.fixture
def casos(app, seed_data) -> dict[str, int]:
    with app.app_context():
        return _semeia_casos_de_fronteira()


@pytest.mark.parametrize("cliente", ["client_user", "client_admin"])
@pytest.mark.parametrize("area", [None, "auditoria_id", "subarea_id"])
def test_atrasados_do_painel_batem_com_os_projetos_no_foco_de_pendentes(
    request, casos, cliente, area
):
    client: FlaskClient = request.getfixturevalue(cliente)
    orgao = casos[area] if area else None

    assert _atrasados_do_painel(client, orgao) == _projetos_no_foco(client, orgao)


def test_o_contrato_nao_e_vazio_e_respeita_area_e_visibilidade(
    client_user, client_admin, casos
):
    """Os números comparados acima são de verdade (não 0 == 0)."""
    da_pessoa = _projetos_no_foco(client_user, None)
    # 16 + "Três etapas vencidas" (conta 1 vez) + o da subárea; o VPD não é dela.
    assert da_pessoa >= PROJETOS_ATRASADOS_NA_AUDITORIA + 2
    assert _projetos_no_foco(client_user, casos["subarea_id"]) == 1
    # O admin vê também o atrasado do VPD.
    assert _projetos_no_foco(client_admin, None) >= da_pessoa + 1
