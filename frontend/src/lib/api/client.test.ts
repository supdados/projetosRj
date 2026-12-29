/**
 * Testes do `getQuiet` (GET de fundo do polling do sino): desempacota o
 * envelope como o `get`, mas sessão expirada NÃO navega para /login — sobe
 * como `unauthenticated` para o polling parar sem derrubar o rascunho aberto.
 * E do `get` no 401: navega para /login levando a tela atual como `next`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError, get, getQuiet, putQuiet } from './client';

/** Resposta mínima de `fetch` com status e corpo JSON. */
class RespostaFalsa {
	constructor(
		readonly status: number,
		private readonly corpo: unknown
	) {}
	async text(): Promise<string> {
		return JSON.stringify(this.corpo);
	}
}

const assign = vi.fn();

beforeEach(() => {
	assign.mockReset();
	vi.stubGlobal('window', { location: { assign } });
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('getQuiet', () => {
	it('devolve `data` do envelope de sucesso', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn().mockResolvedValue(new RespostaFalsa(200, { ok: true, data: { unread_count: 2 } }))
		);
		expect(await getQuiet('/api/notificacoes/resumo')).toEqual({ unread_count: 2 });
	});

	it('401 sobe como unauthenticated e NÃO redireciona para o login', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn().mockResolvedValue(
				new RespostaFalsa(401, { ok: false, error: { code: 'unauthenticated', message: 'Sessão expirada.' } })
			)
		);
		const erro = await getQuiet('/api/notificacoes/resumo').catch((e: unknown) => e);
		expect(erro).toBeInstanceOf(ApiClientError);
		expect((erro as ApiClientError).code).toBe('unauthenticated');
		expect(assign).not.toHaveBeenCalled();
	});

	it('outros erros mantêm code e status do servidor', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn().mockResolvedValue(
				new RespostaFalsa(500, { ok: false, error: { code: 'internal', message: 'Falhou.' } })
			)
		);
		const erro = (await getQuiet('/x').catch((e: unknown) => e)) as ApiClientError;
		expect(erro.code).toBe('internal');
		expect(erro.status).toBe(500);
	});
});

describe('putQuiet', () => {
	it('401 sobe como unauthenticated e NÃO redireciona para o login', async () => {
		const resposta = new RespostaFalsa(401, {
			ok: false,
			error: { code: 'unauthenticated', message: 'Sessão expirada.' }
		});
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(resposta));
		const erro = (await putQuiet('/x', { a: 1 }).catch((e: unknown) => e)) as ApiClientError;
		expect(erro.code).toBe('unauthenticated');
		expect(assign).not.toHaveBeenCalled();
	});

	it('repete uma vez na falha de CSRF e mantém o keepalive', async () => {
		const csrf = new RespostaFalsa(400, { ok: false, error: { code: 'csrf', message: 'CSRF.' } });
		const token = { ok: true, json: async () => ({ ok: true, data: { token: 'novo' } }) };
		const fetchFalso = vi
			.fn()
			.mockResolvedValueOnce(csrf)
			.mockResolvedValueOnce(token)
			.mockResolvedValueOnce(new RespostaFalsa(200, { ok: true, data: { versao: 2 } }));
		vi.stubGlobal('fetch', fetchFalso);
		expect(await putQuiet('/x', { a: 1 }, { keepalive: true })).toEqual({ versao: 2 });
		expect(fetchFalso).toHaveBeenCalledTimes(3);
		expect(fetchFalso.mock.calls[2][1]).toMatchObject({
			method: 'PUT',
			keepalive: true,
			headers: { 'X-CSRFToken': 'novo' }
		});
	});
});

describe('get no 401', () => {
	const SESSAO_EXPIRADA = new RespostaFalsa(401, {
		ok: false,
		error: { code: 'unauthenticated', message: 'Sessão expirada.' }
	});

	it('navega para /login com a tela atual (pathname + query) como next', async () => {
		vi.stubGlobal('window', { location: { assign, pathname: '/projetos/5', search: '?aba=etapas' } });
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(SESSAO_EXPIRADA));
		const erro = await get('/api/projetos/5').catch((e: unknown) => e);
		expect((erro as ApiClientError).code).toBe('unauthenticated');
		expect(assign).toHaveBeenCalledWith('/login?next=%2Fprojetos%2F5%3Faba%3Detapas');
	});

	it('já na tela de login, navega para /login sem next', async () => {
		vi.stubGlobal('window', { location: { assign, pathname: '/login', search: '?local=1' } });
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(SESSAO_EXPIRADA));
		await get('/api/me').catch(() => undefined);
		expect(assign).toHaveBeenCalledWith('/login');
	});
});
