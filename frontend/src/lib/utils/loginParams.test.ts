/**
 * Testes dos parâmetros da tela de login: leitura de `next`/`local` da URL,
 * link do Gov.br com `next` codificado e o caminho de volta ao login que
 * preserva a tela atual (sem `next` quando já se está no login).
 */
import { describe, expect, it } from 'vitest';

import {
	MAX_LOGIN_NEXT_LENGTH,
	buildGovbrLoginHref,
	buildLoginRedirectPath,
	readLoginUrlState
} from './loginParams';

describe('readLoginUrlState', () => {
	const ORIGEM = 'https://projetos.rj.gov.br';
	const urlLogin = (query: string): URL => new URL(`/login?${query}`, ORIGEM);
	const nextDe = (next: string): string =>
		readLoginUrlState(urlLogin(new URLSearchParams({ next }).toString())).next;

	it('lê next e local=1', () => {
		expect(readLoginUrlState(urlLogin('local=1&next=%2Fprojetos%2F1'))).toEqual({
			next: '/projetos/1',
			localAberto: true
		});
	});

	it('sem parâmetros: next vazio e formulário recolhido', () => {
		expect(readLoginUrlState(urlLogin(''))).toEqual({ next: '', localAberto: false });
	});

	it('apara espaços do next', () => {
		expect(readLoginUrlState(urlLogin('next=%20%2Ftarefas%20')).next).toBe('/tarefas');
	});

	it('só local exatamente "1" abre o formulário', () => {
		for (const valor of ['0', 'true', 'sim', '', '01']) {
			expect(readLoginUrlState(urlLogin(`local=${valor}`)).localAberto).toBe(false);
		}
	});

	it('descarta next acima de 2048 caracteres e aceita no limite', () => {
		const noLimite = `/${'a'.repeat(MAX_LOGIN_NEXT_LENGTH - 1)}`;
		const acima = `/${'a'.repeat(MAX_LOGIN_NEXT_LENGTH)}`;
		expect(nextDe(noLimite)).toBe(noLimite);
		expect(nextDe(acima)).toBe('');
	});

	it('mantém caminho interno com query', () => {
		expect(nextDe('/projetos/5?aba=etapas&x=1')).toBe('/projetos/5?aba=etapas&x=1');
	});

	it('URL absoluto da própria origem vira caminho (next do login_required)', () => {
		expect(nextDe(`${ORIGEM}/dashboard?f=1`)).toBe('/dashboard?f=1');
	});

	// Regressão de open redirect: `https://<host>//evil.com` passava pela checagem
	// de host do servidor e saía como `Location: //evil.com`.
	it.each([
		['URL absoluto da própria origem com path //', `${ORIGEM}//evil.com`],
		['barra invertida após o host', `${ORIGEM}/\\evil.com`],
		['três barras após o host', `${ORIGEM}///evil.com`],
		['protocol-relative', '//evil.com'],
		['barra + barra invertida', '/\\evil.com'],
		['outra origem', 'https://fora.example/x'],
		['outro esquema', 'javascript:alert(1)']
	])('descarta next que sai da origem: %s', (_caso, next) => {
		expect(nextDe(next)).toBe('');
	});
});

describe('buildGovbrLoginHref', () => {
	it('sem next aponta só para /login/govbr', () => {
		expect(buildGovbrLoginHref('')).toBe('/login/govbr');
	});

	it('codifica o next na query', () => {
		expect(buildGovbrLoginHref('/projetos/1?aba=etapas&x=1')).toBe(
			'/login/govbr?next=%2Fprojetos%2F1%3Faba%3Detapas%26x%3D1'
		);
	});
});

describe('buildLoginRedirectPath', () => {
	it('leva o caminho atual com a query como next', () => {
		expect(buildLoginRedirectPath('/projetos/5', '?aba=etapas')).toBe(
			'/login?next=%2Fprojetos%2F5%3Faba%3Detapas'
		);
	});

	it('sem query usa só o pathname', () => {
		expect(buildLoginRedirectPath('/tarefas', '')).toBe('/login?next=%2Ftarefas');
	});

	it('o next decodificado volta ao caminho original', () => {
		const destino = buildLoginRedirectPath('/colecoes/3', '?q=ação&p=2');
		const next = new URL(destino, 'https://exemplo.local').searchParams.get('next');
		expect(next).toBe('/colecoes/3?q=ação&p=2');
	});

	it('já no login (ou sob /login/) não leva next', () => {
		expect(buildLoginRedirectPath('/login', '?local=1')).toBe('/login');
		expect(buildLoginRedirectPath('/login/govbr', '')).toBe('/login');
	});

	it('caminho que só começa com "login" não é o login', () => {
		expect(buildLoginRedirectPath('/loginx', '')).toBe('/login?next=%2Floginx');
	});

	it('pathname vazio ou ausente cai em /login sem next', () => {
		expect(buildLoginRedirectPath('', '')).toBe('/login');
		expect(buildLoginRedirectPath(undefined as unknown as string, undefined as unknown as string)).toBe(
			'/login'
		);
	});
});
