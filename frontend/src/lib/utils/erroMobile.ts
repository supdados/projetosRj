/**
 * Texto de erro das telas mobile: a mensagem que o BACKEND devolveu (regras de
 * etapa, permissão, validação) e, só sem ela, o texto padrão da tela. 401 não
 * vira mensagem — `api/client.ts` já levou a pessoa para o login.
 *
 * Exemplo:
 *   mensagemDoErro(new ApiClientError('validation', 'Finalize as 2 tarefa(s)…', 422), 'Falhou.')
 *   // → 'Finalize as 2 tarefa(s)…'
 */

import { ApiClientError } from '$lib/api/client';

/** A sessão caiu (401): o cliente já redirecionou, a tela não mostra nada. */
export function semSessao(erro: unknown): boolean {
	return erro instanceof ApiClientError && erro.code === 'unauthenticated';
}

/** Mensagem do backend; `padrao` quando o erro não traz texto. */
export function mensagemDoErro(erro: unknown, padrao: string): string {
	if (erro instanceof Error && erro.message.trim()) return erro.message;
	return padrao;
}
