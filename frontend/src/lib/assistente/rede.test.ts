import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const cliente = vi.hoisted(() => ({
	currentCsrfToken: vi.fn(() => 'velho'),
	refreshCsrfToken: vi.fn(async () => 'novo'),
	redirectToLogin: vi.fn()
}));
vi.mock('$lib/api/client', () => cliente);

import { comProjeto, enviar, motivoDe, usarProjeto } from './rede';
import { lerConfiguracao } from './configuracao';

const json = (status: number, corpo: object): Response => new Response(JSON.stringify(corpo), { status });
const servidor = vi.fn<typeof fetch>();
const post = (body: string): RequestInit => ({ method: 'POST', body });
const enviado = (n: number): { corpo: unknown; csrf: string | null } => {
	const opcoes = servidor.mock.calls[n][1] as RequestInit;
	return { corpo: JSON.parse(String(opcoes.body)), csrf: new Headers(opcoes.headers).get('X-CSRFToken') };
};

beforeEach(() => {
	vi.stubGlobal('fetch', servidor);
	usarProjeto(42);
});
afterEach(() => {
	vi.clearAllMocks();
	servidor.mockReset();
	vi.unstubAllGlobals();
});

describe('enviar', () => {
	it('leva o CSRF, e o projeto só em agir', async () => {
		servidor.mockImplementation(async () => new Response('{"t":"fim"}\n'));
		await enviar('/api/assistente/agir', post('{"pedido":"oi"}'));
		await enviar('/api/assistente/registro', post('{"tipo":"x"}'));
		expect(enviado(0)).toEqual({ corpo: { pedido: 'oi', projeto: 42 }, csrf: 'velho' });
		expect(enviado(1)).toEqual({ corpo: { tipo: 'x' }, csrf: 'velho' });
	});

	it('CSRF vencido: pega outro e repete uma vez', async () => {
		servidor.mockResolvedValueOnce(json(400, { ok: false, error: { code: 'csrf' } })).mockResolvedValueOnce(json(200, {}));
		const resposta = await enviar('/api/assistente/agir', post('{}'));
		expect(resposta.status).toBe(200);
		expect(enviado(1).csrf).toBe('novo');
	});

	it('sessão expirada leva ao login só no que a pessoa pediu', async () => {
		servidor.mockImplementation(async () => json(401, { ok: false, error: { code: 'unauthenticated' } }));
		await enviar('/api/assistente/sessao', post('{}'));
		expect(cliente.redirectToLogin).not.toHaveBeenCalled();
		await enviar('/api/assistente/agir', post('{}'));
		expect(cliente.redirectToLogin).toHaveBeenCalledOnce();
	});
});

describe('motivoDe', () => {
	it('diz o motivo do app; sem ele, um texto geral', async () => {
		expect(await motivoDe(json(429, { ok: false, error: { message: 'Muitos pedidos. Espere um pouco.' } }))).toBe(
			'Muitos pedidos. Espere um pouco.'
		);
		expect(await motivoDe(new Response('<html>', { status: 502 }))).toBe('O servidor recusou o pedido.');
	});
});

describe('comProjeto', () => {
	it('não mexe em corpo que não é texto nem sem projeto', () => {
		const som = new Blob(['x']);
		expect(comProjeto(som, 42)).toBe(som);
		expect(comProjeto('{"a":1}', null)).toBe('{"a":1}');
	});
});

describe('lerConfiguracao', () => {
	it.each(['', '  ', '%ASSISTENTE%', '{quebrado', null, undefined])('%s: desligado', (texto) => {
		expect(lerConfiguracao(texto)).toBeNull();
	});
	it('ligado', () => {
		expect(lerConfiguracao('{"registro":true}')).toEqual({ registro: true, som: false });
	});
});
