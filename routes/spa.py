"""Serve a SPA SvelteKit (CSR) nos PATHS NATIVOS, com deep-link e F5 robustos.

ABORDAGEM
---------
1) ``frontend/svelte.config.js`` usa ``paths.base = ''`` (RAIZ). O roteador
   client-side casa com os PATHS NATIVOS das telas migradas (``/dashboard``,
   ``/projetos``, ``/tarefas``, ``/admin/*``, ``/busca``, ``/calendarios``...).
   Com ``base=''`` o bootstrap referencia os assets em ``/_app/...`` (raiz).
2) Os ASSETS ficam fisicamente em ``static/spa/_app/`` (adapter-static); a rota
   ``/_app/<path>`` faz a ponte. Os de ``_app/immutable/`` (versionados por
   hash) saem com cache de 1 ano ``immutable``; ``version.json``, sem cache.
3) O SHELL e FONTE UNICA: ``frontend/src/app.html``. O ``npm run build`` emite
   ``static/spa/index.html`` (ja com o placeholder ``%CSP_NONCE%`` nas tags
   inline via ``scripts/inject-csp-nonce.js``) e ``_render_spa()`` serve esse
   arquivo substituindo os placeholders em runtime — ``%CSP_NONCE%`` (nonce da
   CSP), ``%CSRF_TOKEN%`` (token da sessão p/ ``X-CSRFToken`` do client.ts e
   para o hidden ``csrf_token`` do formulário de login), ``%CHATBOT_BASE_URL%``
   (vazio = chatbot desligado), ``%ASSISTENTE%`` (vazio = assistente
   desligado) e ``%SERVER_FLASHES%`` (flashes da sessão, em
   JSON escapado para atributo; o layout raiz da SPA os mostra como toast).
   NADA de template Jinja nem parsing de HTML por regex: o HTML do bundle vai
   integro para o cliente.
4) O MATCHER vem do BUILD: ``scripts/emit-routes-manifest.js`` varre
   ``frontend/src/routes/(app)/**`` e emite ``static/spa/routes.json``
   (``exact`` + ``dynamic``, com ``[param]`` -> ``\\d+``). O catch-all
   ``/<path:spa_path>`` (rank MENOR que rotas estaticas — Werkzeug prioriza
   estaticas — entao so casa o que nenhuma rota Flask atendeu) serve a shell
   apenas nos paths do manifesto; qualquer outro path -> 404 limpo do Flask.
   Ex.: ``/admin`` NAO tem ``+page.svelte`` — fica fora do manifesto e responde
   404 (antes servia a shell com o 404 do SvelteKit em HTTP 200).

CLONE LIMPO (sem ``npm run build``)
-----------------------------------
``static/spa/`` e gitignored: sem build nao existem ``index.html`` nem
``routes.json``. O catch-all responde 404 (manifesto ausente = nenhum path
migrado) e as rotas KEEP-ENDPOINT (``/login``, ``/dashboard``, ``/tarefas``,
``/calendarios``) respondem 503 com instrucao explicita de rodar o build.

ESTADO ATUAL
------------
Migracao Jinja->SPA COMPLETA. Deep-links legados ``/projects`` e
``/project/<id>`` sao redirect 302 -> ``/projetos`` e ``/projetos/<id>``
(KEEP-ENDPOINT). ``/dashboard``, ``/tarefas`` e ``/calendarios`` seguem como
rotas estaticas KEEP-ENDPOINT servindo ``_render_spa()`` (prioridade sobre o
catch-all); tambem constam no manifesto como defesa em profundidade.
``/login`` também é KEEP-ENDPOINT: o GET anônimo serve a shell (a página mora
em ``frontend/src/routes/(public)/login``, fora do ``(app)`` e portanto fora
do manifesto) e o POST segue autenticando o formulário nativo
(``routes/auth.py``).

EXCLUSOES do catch-all: ``/api/*``, ``/webhook``, ``/calendar/oauth/*``,
``/auth/*``, ``/login``, ``/logout``, ``/static/*``, ``/favicon.ico``,
``/setup_db``, ``/_app/*`` e ``/spa`` — reserva casa por SEGMENTO completo
(``api`` bloqueia ``/api`` e ``/api/...``, nao ``/apiario``). ``/login`` fica
reservado porque só a própria view (rota estática) o serve: ``/login/...``
nunca vira shell.

A funcao e anexada ao ``main_bp`` UNICO; NAO criamos blueprint novo, para
preservar os ``url_for("main.xxx")`` existentes.
"""

from __future__ import annotations

import json
import os
import posixpath
import re
from typing import NamedTuple, TypedDict

from flask import (
    Flask,
    Response,
    abort,
    current_app,
    g,
    get_flashed_messages,
    has_app_context,
    request,
    send_from_directory,
)
from flask.sessions import SecureCookieSessionInterface, SessionMixin
from flask_wtf.csrf import generate_csrf
from markupsafe import escape

from services.assistente.ativacao import meta_do_shell

from .blueprint import main_bp

# Diretorio do bundle buildado (adapter-static -> static/spa/).
_BUNDLE_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "static",
    "spa",
)
_BUNDLE_INDEX_PATH = os.path.join(_BUNDLE_DIR, "index.html")
_ROUTE_MANIFEST_PATH = os.path.join(_BUNDLE_DIR, "routes.json")
# Assets imutaveis do SvelteKit; com base='' o cliente os pede em /_app/...
_BUNDLE_APP_DIR = os.path.join(_BUNDLE_DIR, "_app")
# Só ``_app/immutable/`` tem nome com hash do conteúdo: um build novo gera
# nomes novos, então o navegador pode guardar o arquivo por 1 ano sem
# revalidar (cada revalidação custa uma ida e volta pelo túnel/proxy). O resto
# de ``_app/`` (``version.json``, que o SvelteKit consulta para detectar
# deploy novo) muda sem trocar de nome e segue ``no-cache``.
_IMMUTABLE_ASSET_DIR = "immutable"
_IMMUTABLE_ASSET_MAX_AGE = 31536000

_MISSING_BUNDLE_HINT = (
    "Bundle da SPA ausente (static/spa/index.html): rode 'npm run build' em frontend/."
)

# Flashes da sessão entregues ao shell (meta server-flashes de app.html). O
# limite evita que um cookie inchado por flashes antigos vire uma pilha de
# toasts: só os mais recentes interessam a quem acabou de chegar na tela.
_SERVER_FLASHES_PLACEHOLDER = "%SERVER_FLASHES%"
_MAX_SERVER_FLASHES = 5
_FLASH_CATEGORY_ALIASES = {"error": "danger", "message": "info"}
_SERVER_FLASH_CATEGORIES = frozenset({"success", "info", "warning", "danger"})
# REMOVER APÓS UM CICLO DE SESSÃO (8 h, teto de login_at) depois do deploy do
# /login na SPA. Antes dele o login gravava "Login bem-sucedido, <nome>!" e o
# shell nunca drenava flashes: toda sessão viva carrega esse aviso no cookie e,
# sem o descarte, ele surgiria como toast no 1º carregamento pós-deploy.
_LEGACY_LOGIN_SUCCESS_PREFIXES = ("Login bem-sucedido", "Login gov.br bem-sucedido")

# Segmentos que NUNCA sao servidos como SPA, mesmo via catch-all. Defesa em
# profundidade alem das rotas estaticas dedicadas (api/auth/login/...).
_RESERVED_SUBPATH_PREFIXES = (
    "api",
    "webhook",
    "calendar/oauth",
    "auth",
    "login",
    "logout",
    "favicon.ico",
    "setup_db",
    "static",
    "_app",
    "spa",
)


class ServerFlash(TypedDict):
    """Flash da sessão no formato lido pelo layout raiz da SPA."""

    category: str
    message: str


class SpaRouteManifest(NamedTuple):
    """Paths migrados emitidos pelo build (static/spa/routes.json)."""

    exact: frozenset[str]
    dynamic: tuple[re.Pattern[str], ...]


_EMPTY_MANIFEST = SpaRouteManifest(exact=frozenset(), dynamic=())
_manifest_cache: tuple[float, SpaRouteManifest] | None = None


def _read_route_manifest(manifest_path: str) -> SpaRouteManifest:
    """Le e compila o routes.json emitido pelo build (emit-routes-manifest.js).

    Args:
        manifest_path: Caminho absoluto do routes.json.

    Returns:
        Manifesto compilado; vazio (nenhum path migrado) quando o arquivo nao
        existe (clone sem ``npm run build``) ou esta ilegivel — um JSON parcial
        na janela do build nao pode derrubar todos os paths do catch-all.
    """
    try:
        with open(manifest_path, encoding="utf-8") as manifest_file:
            data = json.load(manifest_file)
    except FileNotFoundError:
        _log_manifest_problem(manifest_path, "ausente")
        return _EMPTY_MANIFEST
    except (OSError, json.JSONDecodeError, re.error) as exc:
        _log_manifest_problem(manifest_path, f"ilegivel ({exc})")
        return _EMPTY_MANIFEST
    return SpaRouteManifest(
        exact=frozenset(data.get("exact", [])),
        dynamic=tuple(re.compile(pattern) for pattern in data.get("dynamic", [])),
    )


def _log_manifest_problem(manifest_path: str, motivo: str) -> None:
    """Avisa que o catch-all esta inerte (fora de app context silencia)."""
    if has_app_context():
        current_app.logger.warning(
            "routes.json %s em %s — nenhum path migrado; rode 'npm run build'.",
            motivo,
            manifest_path,
        )


def _load_route_manifest() -> SpaRouteManifest:
    """Devolve o manifesto cacheado por mtime: rebuild vale sem reiniciar."""
    global _manifest_cache
    try:
        mtime = os.path.getmtime(_ROUTE_MANIFEST_PATH)
    except OSError:
        _log_manifest_problem(_ROUTE_MANIFEST_PATH, "ausente")
        return _EMPTY_MANIFEST
    if _manifest_cache is None or _manifest_cache[0] != mtime:
        _manifest_cache = (mtime, _read_route_manifest(_ROUTE_MANIFEST_PATH))
    return _manifest_cache[1]


def _is_migrated_spa_path(normalized: str) -> bool:
    """Indica se ``normalized`` (sem barra inicial) e um path de tela migrada."""
    manifest = _load_route_manifest()
    if normalized in manifest.exact:
        return True
    return any(pattern.fullmatch(normalized) for pattern in manifest.dynamic)


def _is_reserved(subpath: str) -> bool:
    """Indica se o subpath pertence a area reservada — match por SEGMENTO completo."""
    normalized = subpath.lstrip("/")
    return any(
        normalized == prefix or normalized.startswith(prefix + "/")
        for prefix in _RESERVED_SUBPATH_PREFIXES
    )


def _require_csp_nonce() -> str:
    """Devolve ``g.csp_nonce`` (fonte unica, hook assign_csp_nonce em app.py).

    Raises:
        500 quando o nonce nao foi atribuido — gerar um segundo nonce aqui
        divergiria do header CSP e mataria o bootstrap/anti-flash.
    """
    nonce = getattr(g, "csp_nonce", "") or ""
    if not nonce:
        current_app.logger.error(
            "g.csp_nonce ausente ao servir a shell da SPA; hook assign_csp_nonce nao rodou."
        )
        abort(500)
    return nonce


def _chatbot_base_url() -> str:
    """URL do chatbot quando habilitado; vazia = widget desligado."""
    if not current_app.config.get("CHATBOT_ENABLED"):
        return ""
    return str(current_app.config.get("CHATBOT_BASE_URL", "")).strip().rstrip("/")


def _normalize_flash_category(raw: str) -> str:
    """Mapeia a categoria do ``flash()`` para uma das 4 que a SPA exibe.

    Exemplo:
        >>> _normalize_flash_category("error"), _normalize_flash_category("foo")
        ('danger', 'info')
    """
    category = _FLASH_CATEGORY_ALIASES.get(raw, raw)
    return category if category in _SERVER_FLASH_CATEGORIES else "info"


def _is_legacy_login_success(message: str) -> bool:
    """Indica o flash de sucesso de login gravado antes da migração (descartado).

    Exemplo:
        >>> _is_legacy_login_success("Login bem-sucedido, Ana!")
        True
    """
    return message.startswith(_LEGACY_LOGIN_SUCCESS_PREFIXES)


def _drain_flashes_for_shell() -> list[ServerFlash]:
    """Retira os flashes da sessão e devolve os mais recentes, em ordem.

    Drenar aqui (e não só ler) impede que o mesmo aviso reapareça no próximo
    F5 e que flashes nunca exibidos se acumulem no cookie de sessão. O sucesso
    de login legado sai antes do corte, para não ocupar vaga dos 5 mais novos.

    Exemplo:
        >>> _drain_flashes_for_shell()
        [{'category': 'info', 'message': 'Você foi desconectado.'}]
    """
    drained = [
        ServerFlash(
            category=_normalize_flash_category(str(category)), message=str(message)
        )
        for category, message in get_flashed_messages(with_categories=True)
    ]
    visible = [
        item for item in drained if not _is_legacy_login_success(item["message"])
    ]
    return visible[-_MAX_SERVER_FLASHES:]


def _serialize_flashes_for_shell(flashes: list[ServerFlash]) -> str:
    """Serializa os flashes como JSON escapado para atributo HTML.

    ``escape`` neutraliza aspas e ``<``/``>``/``&``: uma mensagem com HTML (ex.:
    o ``?error=`` refletido pelo callback Gov.br) não fecha o atributo nem a
    tag. ``ensure_ascii=False`` mantém o acento literal no HTML.

    Exemplo:
        >>> _serialize_flashes_for_shell([{"category": "info", "message": "Oi"}])
        '[{&#34;category&#34;:&#34;info&#34;,&#34;message&#34;:&#34;Oi&#34;}]'
    """
    payload = json.dumps(flashes, ensure_ascii=False, separators=(",", ":"))
    return str(escape(payload))


def _render_spa() -> str:
    """Serve o index buildado substituindo os placeholders do shell em runtime.

    A troca de ``%SERVER_FLASHES%`` é a ÚLTIMA de propósito: o texto de um
    flash pode conter outro placeholder (ex.: ``%CSP_NONCE%``) e nunca deve
    ser reprocessado.

    Returns:
        HTML final do shell (nonce CSP, token CSRF, config do chatbot e
        flashes da sessão, que saem drenados).

    Raises:
        503 com instrucao explicita quando o bundle nao foi buildado.

    Exemplo:
        >>> return _render_spa()  # dentro de uma view KEEP-ENDPOINT
    """
    if not os.path.exists(_BUNDLE_INDEX_PATH):
        current_app.logger.error(_MISSING_BUNDLE_HINT)
        abort(503, description=_MISSING_BUNDLE_HINT)
    with open(_BUNDLE_INDEX_PATH, encoding="utf-8") as bundle_file:
        html = bundle_file.read()
    html = html.replace("%CSP_NONCE%", _require_csp_nonce())
    html = html.replace("%CSRF_TOKEN%", generate_csrf())
    html = html.replace("%CHATBOT_BASE_URL%", str(escape(_chatbot_base_url())))
    html = html.replace("%ASSISTENTE%", str(escape(meta_do_shell(current_app.config))))
    flashes = _serialize_flashes_for_shell(_drain_flashes_for_shell())
    return html.replace(_SERVER_FLASHES_PLACEHOLDER, flashes)


def _is_immutable_asset_request() -> bool:
    """Indica se o request corrente é ``spa_app_asset`` em ``_app/immutable/``."""
    if request.endpoint != "main.spa_app_asset" or not request.view_args:
        return False
    return _is_immutable_bundle_asset(str(request.view_args.get("asset_path", "")))


class SessaoSemCookieNosAssetsImutaveis(SecureCookieSessionInterface):
    """Sessão por cookie que não grava nada nas respostas de ``/_app/immutable/``.

    O ``load_logged_in_user`` lê a sessão em todo request e o refresh
    deslizante reassina o cookie a cada resposta (valor novo a cada segundo).
    No asset isso saía como ``Set-Cookie`` + ``Vary: Cookie``: o WebKit
    (Safari/iPhone) compara o cookie ATUAL com o do cache e, como ele sempre
    muda, baixaria o chunk de novo apesar do ``immutable``. O arquivo não
    depende da sessão; o refresh fica para o próximo request de página ou API.

    Exemplo:
        >>> app.session_interface = SessaoSemCookieNosAssetsImutaveis()
    """

    def save_session(
        self, app: Flask, session: SessionMixin, response: Response
    ) -> None:
        if _is_immutable_asset_request():
            return
        super().save_session(app, session, response)


def _is_immutable_bundle_asset(asset_path: str) -> bool:
    """Indica se o asset mora em ``_app/immutable/`` (nome com hash).

    Compara o caminho NORMALIZADO, como o ``send_from_directory`` resolve:
    ``immutable/../version.json`` serve o ``version.json`` e não pode herdar o
    cache de 1 ano.

    Exemplo:
        >>> _is_immutable_bundle_asset("immutable/chunks/8HhuRFtL.js")
        True
        >>> _is_immutable_bundle_asset("version.json")
        False
    """
    normalized = posixpath.normpath(asset_path)
    return normalized.startswith(_IMMUTABLE_ASSET_DIR + "/")


@main_bp.route("/_app/<path:asset_path>", methods=["GET"])
def spa_app_asset(asset_path: str) -> Response:
    """Serve os assets do SvelteKit (base='' -> /_app/...).

    O bundle grava os assets em ``static/spa/_app/``; com ``paths.base=''`` o
    bootstrap os referencia em ``/_app/...`` (raiz). Esta rota faz a ponte.
    Os de ``_app/immutable/`` saem com ``Cache-Control: public,
    max-age=31536000, immutable``; os demais (``version.json``) seguem
    ``no-cache``, o padrão do ``send_from_directory``.

    Args:
        asset_path: Caminho do asset relativo a ``static/spa/_app/``.

    Returns:
        O arquivo do bundle (404 se inexistente).

    Exemplo:
        >>> client.get("/_app/immutable/entry/start.BgJJtN09.js").cache_control.immutable
        True
    """
    if not _is_immutable_bundle_asset(asset_path):
        return send_from_directory(_BUNDLE_APP_DIR, asset_path)
    response = send_from_directory(
        _BUNDLE_APP_DIR, asset_path, max_age=_IMMUTABLE_ASSET_MAX_AGE
    )
    response.cache_control.immutable = True
    return response


@main_bp.route("/<path:spa_path>", methods=["GET"])
def spa_native_path(spa_path: str) -> str:
    """Catch-all dinamico: serve a SPA nos paths migrados do manifesto do build.

    Tem rank menor que as rotas estaticas (Werkzeug prioriza rotas estaticas),
    entao so casa o que nenhuma rota Flask existente atendeu. Paths fora do
    manifesto (ou reservados) -> 404, preservando o comportamento atual.

    Args:
        spa_path: Caminho apos a raiz (sem barra inicial).

    Returns:
        O HTML do shell da SPA com os placeholders substituidos.
    """
    if _is_reserved(spa_path) or not _is_migrated_spa_path(spa_path):
        abort(404)
    return _render_spa()
