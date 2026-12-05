import { describe, expect, it } from 'vitest';
import { ApiClientError } from '$lib/api/client';
import { mensagemDoErro, semSessao } from './erroMobile';

describe('mensagemDoErro', () => {
	it('usa a mensagem do backend', () => {
		const erro = new ApiClientError('validation', 'Não é possível concluir uma etapa que não foi iniciada.', 422);
		expect(mensagemDoErro(erro, 'Falhou.')).toBe('Não é possível concluir uma etapa que não foi iniciada.');
	});

	it('cai no padrão sem texto', () => {
		expect(mensagemDoErro('x', 'Falhou.')).toBe('Falhou.');
		expect(mensagemDoErro(new Error('  '), 'Falhou.')).toBe('Falhou.');
	});
});

describe('semSessao', () => {
	it('só o 401 do cliente', () => {
		expect(semSessao(new ApiClientError('unauthenticated', 'Sessão expirada', 401))).toBe(true);
		expect(semSessao(new ApiClientError('forbidden', 'Sem permissão', 403))).toBe(false);
		expect(semSessao(new Error('x'))).toBe(false);
	});
});
