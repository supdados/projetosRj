"""O fim que o servidor grava quando o início da etapa muda (dias úteis).

Os casos de ``tests/fixtures/etapa_fim_acompanha_inicio.json`` são os MESMOS que
``frontend/src/lib/utils/edicaoEtapaMobile.test.ts`` confere na conta do celular:
a folha "Editar etapa" mostra o fim antes de gravar, e os dois têm de concordar.
"""

import datetime
import json
from pathlib import Path

import pytest

from models import Etapa, db

CASOS = json.loads(
    (
        Path(__file__).parents[1] / "fixtures" / "etapa_fim_acompanha_inicio.json"
    ).read_text(encoding="utf-8")
)


def _data(iso: str | None) -> datetime.date | None:
    return datetime.date.fromisoformat(iso) if iso else None


def _definir_datas(app, etapa_id: int, inicio: str | None, fim: str | None) -> None:
    with app.app_context():
        etapa = db.session.get(Etapa, etapa_id)
        etapa.data_inicio, etapa.data_fim = _data(inicio), _data(fim)
        db.session.commit()


def _gravar(client, etapa_id: int, campo: str, valor: str) -> dict:
    resposta = client.post(
        f"/api/etapas/{etapa_id}/update-field", json={"field": campo, "value": valor}
    )
    assert resposta.status_code == 200, resposta.get_json()
    return resposta.get_json()["data"]["etapa"]


@pytest.mark.parametrize("caso", CASOS, ids=[caso["caso"] for caso in CASOS])
def test_fim_gravado_ao_mudar_o_inicio(app, client_user, seed_data, caso) -> None:
    etapa_id = seed_data["etapa_id"]
    _definir_datas(app, etapa_id, caso["inicio"], caso["fim"])

    etapa = _gravar(client_user, etapa_id, "data_inicio", caso["novo_inicio"])

    assert etapa["data_fim"] == caso["fim_gravado"]


def test_fim_ajustado_depois_do_inicio_prevalece(app, client_user, seed_data) -> None:
    etapa_id = seed_data["etapa_id"]
    _definir_datas(app, etapa_id, "2026-12-01", "2026-12-04")

    empurrada = _gravar(client_user, etapa_id, "data_inicio", "2026-12-08")
    ajustada = _gravar(client_user, etapa_id, "data_fim", "2026-12-09")

    assert empurrada["data_fim"] == "2026-12-11"
    assert (ajustada["data_inicio"], ajustada["data_fim"]) == (
        "2026-12-08",
        "2026-12-09",
    )
