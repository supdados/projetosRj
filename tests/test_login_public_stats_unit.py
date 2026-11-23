"""Estatísticas públicas da tela de login: contagens e cache por TTL.

Migrado de ``test_auth_login_template_contract.py`` (tela Jinja apagada): o
cache saiu de ``routes/auth.py`` para ``services/login_public_stats.py``.
"""

from __future__ import annotations

from models import OrgaoUnidade, Project, db
from services import login_public_stats as stats_module

_FAKE_STATS = {
    "areas": 3,
    "projetos_vigentes": 10,
    "projetos_finalizados": 5,
    "tarefas": 42,
}


class FakeStatsQuery:
    """Substitui a consulta ao banco contando quantas vezes foi chamada."""

    def __init__(self) -> None:
        self.calls = 0

    def __call__(self) -> dict[str, int]:
        self.calls += 1
        return dict(_FAKE_STATS)


class FakeMonotonicClock:
    """Relógio monotônico controlado pelo teste (avança só quando mandado)."""

    def __init__(self, start: float = 1000.0) -> None:
        self.now = start

    def __call__(self) -> float:
        return self.now


def _install_fake_query(app, monkeypatch, *, ttl_seconds: int) -> FakeStatsQuery:
    fake_query = FakeStatsQuery()
    monkeypatch.setattr(stats_module, "query_login_public_stats", fake_query)
    app.config["LOGIN_PUBLIC_STATS_CACHE_SECONDS"] = ttl_seconds
    app.extensions.pop(stats_module.LOGIN_STATS_CACHE_KEY, None)
    return fake_query


def test_cache_evita_a_segunda_consulta(app, monkeypatch):
    fake_query = _install_fake_query(app, monkeypatch, ttl_seconds=300)

    with app.app_context():
        assert stats_module.cached_login_public_stats() == _FAKE_STATS
        assert stats_module.cached_login_public_stats() == _FAKE_STATS

    assert fake_query.calls == 1


def test_ttl_zero_ou_negativo_desliga_o_cache(app, monkeypatch):
    for ttl_seconds in (0, -5):
        fake_query = _install_fake_query(app, monkeypatch, ttl_seconds=ttl_seconds)
        with app.app_context():
            stats_module.cached_login_public_stats()
            stats_module.cached_login_public_stats()
        assert fake_query.calls == 2, ttl_seconds
        assert stats_module.LOGIN_STATS_CACHE_KEY not in app.extensions


def test_cache_expira_depois_do_ttl(app, monkeypatch):
    fake_query = _install_fake_query(app, monkeypatch, ttl_seconds=60)
    clock = FakeMonotonicClock()
    monkeypatch.setattr(stats_module.time, "monotonic", clock)

    with app.app_context():
        stats_module.cached_login_public_stats()
        clock.now += 59
        stats_module.cached_login_public_stats()
        assert fake_query.calls == 1

        clock.now += 2
        stats_module.cached_login_public_stats()

    assert fake_query.calls == 2


def test_contagens_reais_do_banco(app, seed_data):
    """Seed: 3 projetos Vigente, 0 Finalizado, 3 tarefas; órgão inativo não conta."""
    with app.app_context():
        antes = stats_module.query_login_public_stats()
        assert set(antes) == {
            "areas",
            "projetos_vigentes",
            "projetos_finalizados",
            "tarefas",
        }
        assert antes["projetos_vigentes"] == 3
        assert antes["projetos_finalizados"] == 0
        assert antes["tarefas"] == 3
        assert antes["areas"] == OrgaoUnidade.query.count()

        db.session.add(
            Project(
                titulo="Projeto Finalizado",
                orgao_id=seed_data["auditoria_orgao_id"],
                orgao="Orgao A",
                prioridade="baixa",
                status="Finalizado",
                objetivo_id=1,
                resultado_esperado_id=1,
            )
        )
        db.session.add(
            OrgaoUnidade(
                sigla="INATIVO", nome="Inativo", tipo="Secretaria", ativo=False
            )
        )
        db.session.commit()

        depois = stats_module.query_login_public_stats()

    assert depois["projetos_finalizados"] == 1
    assert depois["projetos_vigentes"] == 3
    assert depois["areas"] == antes["areas"]
