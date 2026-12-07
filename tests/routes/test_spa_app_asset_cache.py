"""Cache dos assets da SPA em ``/_app/<path>`` (``routes/spa.py::spa_app_asset``).

Os arquivos de ``_app/immutable/`` têm o hash do conteúdo no nome: saem com
``public, max-age=31536000, immutable`` e o navegador não revalida a cada
carga (pelo túnel cada revalidação era uma ida e volta). ``version.json`` e
qualquer outro arquivo sem hash continuam ``no-cache``. O bundle é falso
(``tmp_path``), para não depender do ``npm run build``.
"""

from __future__ import annotations

from pathlib import Path

import pytest
from werkzeug.test import TestResponse

import routes.spa as spa_module

CHUNK_IMUTAVEL = "immutable/chunks/8HhuRFtL.js"
CACHE_LONGO = {"public", "max-age=31536000", "immutable"}


@pytest.fixture
def fake_app_bundle(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """Aponta ``spa_app_asset`` para um ``_app/`` falso com 1 chunk e o version.json."""
    app_dir = tmp_path / "_app"
    (app_dir / "immutable" / "chunks").mkdir(parents=True)
    (app_dir / CHUNK_IMUTAVEL).write_text("export const x = 1;\n", encoding="utf-8")
    (app_dir / "version.json").write_text('{"version":"1"}', encoding="utf-8")
    monkeypatch.setattr(spa_module, "_BUNDLE_APP_DIR", str(app_dir))
    return app_dir


def _diretivas(header: str | None) -> set[str]:
    """``"public, max-age=1"`` → ``{"public", "max-age=1"}`` (a ordem não importa)."""
    return {parte.strip() for parte in (header or "").split(",") if parte.strip()}


def test_asset_imutavel_sai_com_cache_de_um_ano(client, fake_app_bundle):
    resposta = client.get(f"/_app/{CHUNK_IMUTAVEL}")

    assert resposta.status_code == 200
    assert resposta.get_data(as_text=True) == "export const x = 1;\n"
    assert _diretivas(resposta.headers.get("Cache-Control")) == CACHE_LONGO


def test_head_do_asset_imutavel_tambem_traz_o_cache_longo(client, fake_app_bundle):
    """É o que o ``curl -sI`` da validação vê."""
    resposta = client.head(f"/_app/{CHUNK_IMUTAVEL}")

    assert resposta.status_code == 200
    assert _diretivas(resposta.headers.get("Cache-Control")) == CACHE_LONGO


def test_revalidacao_condicional_304_mantem_o_cache_longo(client, fake_app_bundle):
    etag = client.get(f"/_app/{CHUNK_IMUTAVEL}").headers["ETag"]

    resposta = client.get(f"/_app/{CHUNK_IMUTAVEL}", headers={"If-None-Match": etag})

    assert resposta.status_code == 304
    assert _diretivas(resposta.headers.get("Cache-Control")) == CACHE_LONGO


def test_version_json_continua_sem_cache(client, fake_app_bundle):
    resposta = client.get("/_app/version.json")

    assert resposta.status_code == 200
    assert _diretivas(resposta.headers.get("Cache-Control")) == {"no-cache"}


@pytest.mark.parametrize(
    "caminho", ["/_app/immutable/chunks/naoExiste.js", "/_app/naoExiste.json"]
)
def test_asset_inexistente_continua_404_sem_cache_longo(
    client, fake_app_bundle, caminho
):
    resposta = client.get(caminho)

    assert resposta.status_code == 404
    assert "immutable" not in (resposta.headers.get("Cache-Control") or "")


@pytest.mark.parametrize(
    ("caminho", "imutavel"),
    [
        (CHUNK_IMUTAVEL, True),
        ("immutable/assets/0.BiWKjMXI.css", True),
        ("version.json", False),
        ("immutable", False),
        ("immutablex/chunks/a.js", False),
        # O send_from_directory resolve para version.json: nada de cache longo.
        ("immutable/../version.json", False),
    ],
)
def test_so_o_que_resolve_dentro_de_immutable_e_imutavel(caminho, imutavel):
    assert spa_module._is_immutable_bundle_asset(caminho) is imutavel


# ── Sessão: o asset imutável não grava cookie nem varia por cookie ───────────
# O refresh deslizante reassina o cookie a cada resposta; com ``Vary: Cookie``
# o WebKit (Safari/iPhone) compararia o cookie novo com o do cache e baixaria
# o chunk de novo apesar do ``immutable``.


def _varia_por_cookie(resposta: TestResponse) -> bool:
    return "cookie" in {valor.lower() for valor in resposta.vary}


def test_asset_imutavel_sai_sem_set_cookie_nem_vary_cookie(client, fake_app_bundle):
    resposta = client.get(f"/_app/{CHUNK_IMUTAVEL}")

    assert "Set-Cookie" not in resposta.headers
    assert not _varia_por_cookie(resposta)


def test_fora_de_immutable_a_sessao_segue_como_antes(client, fake_app_bundle):
    """Regressão: só o imutável pula a gravação; o resto mantém o refresh."""
    resposta = client.get("/_app/version.json")

    assert "Set-Cookie" in resposta.headers
    assert _varia_por_cookie(resposta)


def test_baixar_asset_imutavel_nao_derruba_a_sessao_logada(
    client_user, fake_app_bundle
):
    assert client_user.get(f"/_app/{CHUNK_IMUTAVEL}").status_code == 200

    assert client_user.get("/api/me").status_code == 200
