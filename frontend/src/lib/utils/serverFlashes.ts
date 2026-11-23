/**
 * Flashes da sessão Flask entregues à SPA pelo shell.
 *
 * O servidor (`routes/spa.py::_render_spa`) drena `get_flashed_messages` e grava
 * a lista em `<meta name="server-flashes" content="[...]">`, JSON escapado para
 * atributo HTML. Sem isso, os avisos de redirects do servidor (erro do Gov.br,
 * "Você foi desconectado.", credenciais inválidas no POST /login) se perdiam:
 * nenhuma tela da SPA lia a sessão.
 *
 * A leitura é TOLERANTE: placeholder literal (vite dev), meta ausente, JSON
 * inválido ou item malformado viram lista vazia/item descartado, nunca exceção
 * — um aviso perdido é melhor que a tela quebrada.
 *
 * Exemplo:
 *   import { flash } from '$lib/stores/flash';
 *   deliverServerFlashes(flash, readServerFlashes());
 */

import type { FlashCategory, FlashStore } from '$lib/stores/flash';

/** `name` da meta gravada pelo shell (`frontend/src/app.html`). */
export const SERVER_FLASHES_META_NAME = 'server-flashes';

/** Placeholder que o servidor troca; em dev (vite) ele chega literal. */
export const SERVER_FLASHES_PLACEHOLDER = '%SERVER_FLASHES%';

/** Teto de avisos entregues (mesmo corte do servidor: as 5 mais recentes). */
export const MAX_SERVER_FLASHES = 5;

/** Um aviso vindo do servidor, já com a categoria do store da SPA. */
export interface ServerFlash {
	category: FlashCategory;
	message: string;
}

/** Fonte da meta: `document` no navegador, um fake nomeado nos testes. */
export interface MetaContentSource {
	querySelector(selector: string): { getAttribute(name: string): string | null } | null;
}

const PASSTHROUGH_CATEGORIES: ReadonlySet<string> = new Set([
	'success',
	'info',
	'warning',
	'danger'
]);

// Aliases do Flask: `flash(msg)` sem categoria chega como "message", e parte do
// legado usava "error" para o vermelho.
const CATEGORY_ALIASES: Readonly<Record<string, FlashCategory>> = {
	error: 'danger',
	message: 'info'
};

/**
 * Converte a categoria do Flask na do store (`success|info|warning|danger`).
 *
 * Exemplo:
 *   normalizeServerFlashCategory('error');   // 'danger'
 *   normalizeServerFlashCategory('qualquer'); // 'info'
 */
export function normalizeServerFlashCategory(raw: unknown): FlashCategory {
	if (typeof raw !== 'string') return 'info';
	if (PASSTHROUGH_CATEGORIES.has(raw)) return raw as FlashCategory;
	return CATEGORY_ALIASES[raw] ?? 'info';
}

/** Item cru → `ServerFlash`, ou `null` se não houver mensagem utilizável. */
function toServerFlash(item: unknown): ServerFlash | null {
	if (item === null || typeof item !== 'object') return null;
	const { category, message } = item as { category?: unknown; message?: unknown };
	if (typeof message !== 'string' || message.trim() === '') return null;
	return { category: normalizeServerFlashCategory(category), message };
}

/** `JSON.parse` que devolve `undefined` em vez de lançar. */
function parseJsonQuietly(text: string): unknown {
	try {
		return JSON.parse(text);
	} catch {
		return undefined;
	}
}

/**
 * Lê o conteúdo (já decodificado) da meta e devolve os avisos em ordem
 * cronológica, só os `MAX_SERVER_FLASHES` mais recentes.
 *
 * Exemplo:
 *   parseServerFlashes('[{"category":"error","message":"Falhou."}]');
 *   // [{ category: 'danger', message: 'Falhou.' }]
 *   parseServerFlashes('%SERVER_FLASHES%'); // []
 */
export function parseServerFlashes(raw: string | null | undefined): ServerFlash[] {
	const text = (raw ?? '').trim();
	if (text === '' || text === SERVER_FLASHES_PLACEHOLDER) return [];
	const parsed = parseJsonQuietly(text);
	if (!Array.isArray(parsed)) return [];
	const flashes = parsed.map(toServerFlash).filter((item): item is ServerFlash => item !== null);
	return flashes.slice(-MAX_SERVER_FLASHES);
}

/** `document` quando há DOM; `null` fora do navegador (testes, SSR). */
function defaultMetaSource(): MetaContentSource | null {
	return typeof document === 'undefined' ? null : document;
}

/**
 * Lê os avisos da meta do shell. Só leitura: a meta fica intacta, então a tela
 * de login pode consultar os mesmos avisos que o layout raiz entrega.
 *
 * Exemplo:
 *   const avisos = readServerFlashes(); // usa `document`
 */
export function readServerFlashes(source?: MetaContentSource): ServerFlash[] {
	const origem = source ?? defaultMetaSource();
	if (origem === null) return [];
	const meta = origem.querySelector(`meta[name="${SERVER_FLASHES_META_NAME}"]`);
	return parseServerFlashes(meta?.getAttribute('content'));
}

/**
 * `true` se algum aviso pede atenção (warning/danger). A tela de login usa isso
 * para NÃO roubar o foco do leitor do aviso (paridade com o Jinja antigo).
 *
 * Exemplo:
 *   hasBlockingServerFlash([{ category: 'danger', message: 'x' }]); // true
 */
export function hasBlockingServerFlash(flashes: ServerFlash[]): boolean {
	return flashes.some((item) => item.category === 'warning' || item.category === 'danger');
}

/**
 * Mostra os avisos no store de toasts, na ordem em que o servidor os gravou.
 *
 * Exemplo:
 *   deliverServerFlashes(flash, readServerFlashes());
 */
export function deliverServerFlashes(
	target: Pick<FlashStore, 'show'>,
	flashes: ServerFlash[]
): void {
	for (const item of flashes) {
		target.show(item.message, item.category);
	}
}
