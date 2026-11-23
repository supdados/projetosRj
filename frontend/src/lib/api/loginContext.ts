/**
 * Contexto público da tela de login: Gov.br ligado e contadores do hero
 * (`GET /api/login/contexto`, sem login exigido).
 *
 * Usa `getQuiet`, NUNCA `get`: o `get` navega para /login no 401, e na própria
 * tela de login isso viraria loop de reload. O único 401 possível aqui é o do
 * cookie com teto de sessão vencido — o servidor responde 401 e limpa a sessão
 * NA MESMA resposta, então a segunda chamada já sai anônima e dá 200.
 *
 * Exemplo:
 *   const contexto = await fetchLoginContexto(controller.signal);
 *   if (contexto.govbr_habilitado) { ... }
 */

import { ApiClientError, getQuiet } from './client';
import type { LoginContexto, LoginEstatisticas } from '$lib/types/login';

const LOGIN_CONTEXTO_PATH = '/api/login/contexto';

/** Descrição curta do valor recebido, para a mensagem de erro. */
function describeValue(value: unknown): string {
	if (value === undefined) return 'ausente';
	if (value === null) return 'null';
	if (Array.isArray(value)) return 'array';
	if (typeof value === 'object') return 'object';
	return `${typeof value} ${JSON.stringify(value)}`;
}

/** Inteiro ≥ 0 ou erro dizendo o campo, o valor e o formato esperado. */
function requireCount(value: unknown, campo: string): number {
	if (typeof value === 'number' && Number.isInteger(value) && value >= 0) return value;
	throw new Error(
		`Contexto do login inválido: estatisticas.${campo} = ${describeValue(value)}; esperado inteiro >= 0.`
	);
}

/** Objeto não nulo (e não array) ou erro com o valor recebido. */
function requireObject(value: unknown, campo: string): Record<string, unknown> {
	if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
		return value as Record<string, unknown>;
	}
	throw new Error(`Contexto do login inválido: ${campo} = ${describeValue(value)}; esperado objeto.`);
}

function normalizeEstatisticas(raw: unknown): LoginEstatisticas {
	const fonte = requireObject(raw, 'estatisticas');
	return {
		areas: requireCount(fonte.areas, 'areas'),
		projetos_vigentes: requireCount(fonte.projetos_vigentes, 'projetos_vigentes'),
		projetos_finalizados: requireCount(fonte.projetos_finalizados, 'projetos_finalizados'),
		tarefas: requireCount(fonte.tarefas, 'tarefas')
	};
}

/**
 * Valida o `data` de `GET /api/login/contexto` e devolve só os campos do
 * contrato. Lança `Error` (com o valor recebido e o formato esperado) se a
 * forma não bater — a tela trata como falha e cai no formulário local.
 *
 * Exemplo:
 *   normalizeLoginContexto({ govbr_habilitado: true, estatisticas: { areas: 1, ... } });
 */
export function normalizeLoginContexto(raw: unknown): LoginContexto {
	const fonte = requireObject(raw, 'data');
	if (typeof fonte.govbr_habilitado !== 'boolean') {
		throw new Error(
			`Contexto do login inválido: govbr_habilitado = ${describeValue(fonte.govbr_habilitado)}; esperado boolean.`
		);
	}
	return {
		govbr_habilitado: fonte.govbr_habilitado,
		estatisticas: normalizeEstatisticas(fonte.estatisticas)
	};
}

function isUnauthenticated(error: unknown): boolean {
	return error instanceof ApiClientError && error.code === 'unauthenticated';
}

/**
 * Busca o contexto público do login, repetindo UMA vez no `unauthenticated`
 * (sessão vencida limpa pelo servidor na primeira resposta).
 *
 * Exemplo:
 *   const controller = new AbortController();
 *   const contexto = await fetchLoginContexto(controller.signal);
 */
export async function fetchLoginContexto(signal?: AbortSignal): Promise<LoginContexto> {
	try {
		return normalizeLoginContexto(await getQuiet<unknown>(LOGIN_CONTEXTO_PATH, signal));
	} catch (error) {
		if (!isUnauthenticated(error)) throw error;
	}
	return normalizeLoginContexto(await getQuiet<unknown>(LOGIN_CONTEXTO_PATH, signal));
}
