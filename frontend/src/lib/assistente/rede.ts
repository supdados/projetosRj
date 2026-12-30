/**
 * O caminho do assistente até o servidor: `fetch` com a sessão e o CSRF do app.
 *
 * Devolve a `Response` crua, porque `agir` responde em pedaços (NDJSON). Sessão expirada em `agir`, que a pessoa pediu, leva ao login
 * como no resto do app; no que vai por trás (registro, som, acordar), sobe em silêncio, como `getQuiet`.
 */
import { currentCsrfToken, redirectToLogin, refreshCsrfToken } from '$lib/api/client';
import { sinalDoCiclo } from './ciclo';

const AGIR = '/api/assistente/agir';
let projeto: number | null = null;

/** O projeto aberto: vai em todo pedido de `agir`. */
export function usarProjeto(id: number | null): void {
	projeto = id;
}

/** Junta o id do projeto ao corpo de `agir`: `comProjeto('{"pedido":"oi"}', 42)` → `'{"pedido":"oi","projeto":42}'`. */
export function comProjeto(corpo: BodyInit | null | undefined, id: number | null): BodyInit | null | undefined {
	if (typeof corpo !== 'string' || id === null) return corpo;
	return JSON.stringify({ ...(JSON.parse(corpo) as Record<string, unknown>), projeto: id });
}

function mandar(caminho: string, opcoes: RequestInit, token: string | null): Promise<Response> {
	const headers = new Headers(opcoes.headers);
	if (token) headers.set('X-CSRFToken', token);
	return fetch(caminho, { ...opcoes, headers, credentials: 'include' });
}

async function faltouCsrf(resposta: Response): Promise<boolean> {
	if (resposta.status !== 400) return false;
	const corpo = (await resposta.clone().json().catch(() => null)) as { error?: { code?: string } } | null;
	return corpo?.error?.code === 'csrf';
}

/** `enviar('/api/assistente/agir', { method: 'POST', body, signal })` → a resposta, para ler aos pedaços. */
export async function enviar(caminho: string, opcoes: RequestInit = {}): Promise<Response> {
	const agir = caminho === AGIR;
	const pedido: RequestInit = agir
		? { ...opcoes, body: comProjeto(opcoes.body, projeto), signal: opcoes.signal ?? sinalDoCiclo() }
		: opcoes;
	let resposta = await mandar(caminho, pedido, currentCsrfToken());
	if (await faltouCsrf(resposta)) {
		const novo = await refreshCsrfToken();
		if (novo) resposta = await mandar(caminho, pedido, novo);
	}
	if (resposta.status === 401 && agir) redirectToLogin();
	return resposta;
}

/** Por que o servidor recusou, com o texto do envelope do app: `'Projeto não encontrado.'`. */
export async function motivoDe(resposta: Response): Promise<string> {
	const corpo = (await resposta.json().catch(() => null)) as { error?: { message?: string } } | null;
	return corpo?.error?.message?.trim() || 'O servidor recusou o pedido.';
}
