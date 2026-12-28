"""Regras do vínculo gov.br que não dependem de sessão nem do provedor."""

from __future__ import annotations

import time

import pytest

import services.govbr_link as govbr_link
from models import User, db
from services.govbr_link import (
    GovBrIdentityError,
    LinkOutcome,
    VerifiedTokens,
    cpf_from_username,
    link_govbr_identity,
    mask_if_cpf,
    parse_strict_cpf,
    require_recent_login,
)
from tests.govbr_link_fakes import CPF, CPF_FORMATADO, OUTRO_CPF, SUB, criar_conta


@pytest.mark.parametrize("valor", [CPF, CPF_FORMATADO])
def test_cpf_da_claim_aceita_os_dois_formatos(valor):
    assert parse_strict_cpf(valor) == CPF


@pytest.mark.parametrize(
    "valor",
    [
        None,
        int(CPF),
        "",
        f"x{CPF}",
        f"{CPF}\n",
        "529.98224725",
        "52998224724",
        "52998224735",
        "11111111111",
        "٥٢٩٩٨٢٢٤٧٢٥",
    ],
)
def test_cpf_da_claim_recusa_o_que_nao_e_exatamente_um_cpf(valor):
    assert parse_strict_cpf(valor) is None


@pytest.mark.parametrize(
    "username, cpf",
    [
        (CPF, CPF),
        (CPF_FORMATADO, CPF),
        (f" {CPF} ", CPF),
        ("1234567890", "01234567890"),
        ("maria.silva", None),
        ("12345678", None),
        (f"x{CPF}", None),
        (f"{CPF}0", None),
    ],
)
def test_cpf_guardado_no_username(username, cpf):
    assert cpf_from_username(username) == cpf


@pytest.mark.parametrize(
    "username, visivel",
    [
        (CPF, "529********"),
        (CPF_FORMATADO, "529********"),
        (f"x{CPF}", "529********"),
        ("maria.silva2", "maria.silva2"),
    ],
)
def test_username_que_e_cpf_sai_mascarado(username, visivel):
    assert mask_if_cpf(username) == visivel


def _tokens(auth_time: object) -> VerifiedTokens:
    return VerifiedTokens(SUB, {"auth_time": auth_time}, "id-token", "acesso")


@pytest.mark.parametrize("deslocamento", [-29, 0, 5])
def test_autenticacao_feita_para_o_vinculo_passa(deslocamento):
    agora = time.time()
    require_recent_login(_tokens(agora + deslocamento), requested_at=agora)


@pytest.mark.parametrize("auth_time", [None, True, "1", float("nan"), 0, 9e12])
def test_autenticacao_sem_prova_de_que_e_nova_e_recusada(auth_time):
    with pytest.raises(GovBrIdentityError):
        require_recent_login(_tokens(auth_time), requested_at=time.time())


def test_token_nao_aparece_no_repr():
    assert "id-token" not in repr(_tokens(0))


def test_corrida_no_indice_unico_vira_conta_em_uso(app, monkeypatch):
    """O rival grava depois da conferência: quem segura é o índice do banco."""
    with app.app_context():
        conta = criar_conta("primeira")
        criar_conta("rival", sub=SUB)
        monkeypatch.setattr(govbr_link, "_identity_in_use", lambda *_args: False)

        desfecho = link_govbr_identity(conta, sub=SUB, cpf=CPF)

        assert desfecho is LinkOutcome.IN_USE
        assert db.session.get(User, conta).govbr_sub is None


@pytest.mark.parametrize(
    "gravado, esperado",
    [
        ({"govbr_sub": "outra-aba"}, LinkOutcome.OTHER_GOVBR),
        ({"govbr_sub": SUB, "cpf_govbr": CPF}, LinkOutcome.UNCHANGED),
        ({"cpf_govbr": OUTRO_CPF}, LinkOutcome.CPF_MISMATCH),
    ],
)
def test_corrida_na_mesma_conta_nao_sobrescreve(app, monkeypatch, gravado, esperado):
    """A outra aba grava entre a conferência e o UPDATE."""
    with app.app_context():
        conta = criar_conta("duas.abas")

        def outra_aba(*_args: object) -> bool:
            db.session.rollback()
            with db.engine.begin() as conexao:
                conexao.execute(
                    User.__table__.update().where(User.id == conta).values(**gravado)
                )
            return False

        monkeypatch.setattr(govbr_link, "_identity_in_use", outra_aba)

        assert link_govbr_identity(conta, sub=SUB, cpf=CPF) is esperado
        user = db.session.get(User, conta)
        assert user.govbr_sub == gravado.get("govbr_sub")
        assert user.cpf_govbr == gravado.get("cpf_govbr")
