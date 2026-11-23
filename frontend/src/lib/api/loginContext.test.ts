/**
 * Testes do contexto público do login: validação da forma do `data` (inteiros
 * ≥ 0, boolean do Gov.br) com mensagem que diz o valor recebido e o esperado,
 * e a busca que usa `getQuiet` (nunca redireciona) e repete UMA vez no 401.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiClientError } from './client';
import { fetchLoginContexto, normalizeLoginContexto } from './loginContext';

const CONTEXTO_VALIDO = {
	govbr_habilitado: true,
	estatisticas: { areas: 42, projetos_vigentes: 118, projetos_finalizados: 35, tarefas: 987 }
};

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

/** `fetch` que devolve as respostas da fila, na ordem, e registra cada URL. */
class FetchEmFila {
	readonly urls: string[] = [];

	constructor(private readonly fila: RespostaFalsa[]) {}

	fetch = async (url: string): Promise<RespostaFalsa> => {
		this.urls.push(url);
		const resposta = this.fila.shift();
		if (!resposta) throw new Error('FetchEmFila: chamada além do esperado.');
		return resposta;
	};
}

const SESSAO_VENCIDA = new RespostaFalsa(401, {
	ok: false,
	error: { code: 'unauthenticated', message: 'Sessão expirada.' }
});

const assign = vi.fn();

beforeEach(() => {
	assign.mockReset();
	vi.stubGlobal('window', { location: { assign, pathname: '/login', search: '' } });
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('normalizeLoginContexto', () => {
	it('aceita o contrato e devolve só os campos dele', () => {
		const comExtra = {
			...CONTEXTO_VALIDO,
			usuario: 'não deveria vazar',
			estatisticas: { ...CONTEXTO_VALIDO.estatisticas, outra: 1 }
		};
		expect(normalizeLoginContexto(comExtra)).toEqual(CONTEXTO_VALIDO);
	});

	it('aceita zeros', () => {
		const zerado = {
			govbr_habilitado: false,
			estatisticas: { areas: 0, projetos_vigentes: 0, projetos_finalizados: 0, tarefas: 0 }
		};
		expect(normalizeLoginContexto(zerado)).toEqual(zerado);
	});

	it('rejeita data que não é objeto', () => {
		expect(() => normalizeLoginContexto(null)).toThrow(/data = null; esperado objeto/);
		expect(() => normalizeLoginContexto([])).toThrow(/data = array; esperado objeto/);
		expect(() => normalizeLoginContexto('x')).toThrow(/data = string "x"; esperado objeto/);
	});

	it('rejeita govbr_habilitado que não é boolean', () => {
		const ruim = { ...CONTEXTO_VALIDO, govbr_habilitado: 'true' };
		expect(() => normalizeLoginContexto(ruim)).toThrow(
			/govbr_habilitado = string "true"; esperado boolean/
		);
	});

	it('rejeita estatisticas ausente', () => {
		expect(() => normalizeLoginContexto({ govbr_habilitado: true })).toThrow(
			/estatisticas = ausente; esperado objeto/
		);
	});

	it('rejeita contador negativo, fracionário, string ou ausente', () => {
		const casos: [unknown, RegExp][] = [
			[-1, /estatisticas\.areas = number -1; esperado inteiro >= 0/],
			[1.5, /estatisticas\.areas = number 1.5; esperado inteiro >= 0/],
			['3', /estatisticas\.areas = string "3"; esperado inteiro >= 0/],
			[undefined, /estatisticas\.areas = ausente; esperado inteiro >= 0/]
		];
		for (const [valor, mensagem] of casos) {
			const ruim = {
				...CONTEXTO_VALIDO,
				estatisticas: { ...CONTEXTO_VALIDO.estatisticas, areas: valor }
			};
			expect(() => normalizeLoginContexto(ruim)).toThrow(mensagem);
		}
	});
});

describe('fetchLoginContexto', () => {
	it('busca /api/login/contexto e devolve o contexto validado', async () => {
		const rede = new FetchEmFila([new RespostaFalsa(200, { ok: true, data: CONTEXTO_VALIDO })]);
		vi.stubGlobal('fetch', rede.fetch);
		expect(await fetchLoginContexto()).toEqual(CONTEXTO_VALIDO);
		expect(rede.urls).toEqual(['/api/login/contexto']);
	});

	it('repete UMA vez no unauthenticated e nunca redireciona', async () => {
		const rede = new FetchEmFila([SESSAO_VENCIDA, new RespostaFalsa(200, { ok: true, data: CONTEXTO_VALIDO })]);
		vi.stubGlobal('fetch', rede.fetch);
		expect(await fetchLoginContexto()).toEqual(CONTEXTO_VALIDO);
		expect(rede.urls).toHaveLength(2);
		expect(assign).not.toHaveBeenCalled();
	});

	it('dois 401 seguidos sobem como unauthenticated, sem terceira tentativa', async () => {
		const rede = new FetchEmFila([SESSAO_VENCIDA, SESSAO_VENCIDA]);
		vi.stubGlobal('fetch', rede.fetch);
		const erro = await fetchLoginContexto().catch((e: unknown) => e);
		expect(erro).toBeInstanceOf(ApiClientError);
		expect((erro as ApiClientError).code).toBe('unauthenticated');
		expect(rede.urls).toHaveLength(2);
		expect(assign).not.toHaveBeenCalled();
	});

	it('outros erros não repetem', async () => {
		const rede = new FetchEmFila([
			new RespostaFalsa(500, { ok: false, error: { code: 'server', message: 'Falhou.' } })
		]);
		vi.stubGlobal('fetch', rede.fetch);
		const erro = (await fetchLoginContexto().catch((e: unknown) => e)) as ApiClientError;
		expect(erro.code).toBe('server');
		expect(rede.urls).toHaveLength(1);
	});

	it('forma inválida vira erro de validação', async () => {
		const rede = new FetchEmFila([new RespostaFalsa(200, { ok: true, data: { govbr_habilitado: 1 } })]);
		vi.stubGlobal('fetch', rede.fetch);
		await expect(fetchLoginContexto()).rejects.toThrow(/esperado boolean/);
	});
});
