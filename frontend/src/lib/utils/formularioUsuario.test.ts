import { describe, expect, it } from 'vitest';
import {
	payloadDeCriacao,
	payloadDeEdicao,
	valoresDoUsuario,
	valoresVazios
} from './formularioUsuario';
import type { AdminUser } from '$lib/types/adminUsers';

const USUARIO: AdminUser = {
	id: 7,
	name: 'Feu Braga',
	username: 'feu',
	is_admin: false,
	is_super_admin: false,
	orgao: null,
	orgaos: [
		{ id: 1, sigla: 'SETD', nome: 'Secretaria', papel: 'editor' },
		{ id: 99, sigla: 'VELHO', nome: 'Inativo', papel: 'gestor' }
	],
	cpf_govbr: '11122233344',
	has_govbr_link: false,
	govbr_link_locked: false,
	auth_provider: 'local'
};

describe('valoresDoUsuario', () => {
	it('deixa de fora a área que não é opção (inativa) e a senha vazia', () => {
		const valores = valoresDoUsuario(USUARIO, [{ id: 1, sigla: 'SETD', nome: 'Secretaria', pai_id: null }]);
		expect(valores.orgaos).toEqual([{ orgao_id: 1, papel: 'editor' }]);
		expect(valores.password).toBe('');
		expect(valores.orgao).toBe('');
	});
});

describe('payloadDeCriacao', () => {
	it('apara os textos, mantém a senha como digitada e omite os vazios', () => {
		const payload = payloadDeCriacao({
			...valoresVazios(),
			name: ' Maria ',
			username: ' maria ',
			password: ' senha123 ',
			orgao: '  '
		});
		expect(payload).toEqual({
			username: 'maria',
			name: 'Maria',
			password: ' senha123 ',
			orgao: undefined,
			is_admin: false,
			cpf_govbr: undefined,
			orgaos: []
		});
	});
});

describe('payloadDeEdicao', () => {
	const valores = { ...valoresVazios(), name: 'Feu', cpf_govbr: '11122233344' };

	it('não manda login nem senha vazia; manda o CPF editável', () => {
		const payload = payloadDeEdicao(valores, false);
		expect(payload).not.toHaveProperty('username');
		expect(payload).not.toHaveProperty('password');
		expect(payload.cpf_govbr).toBe('11122233344');
	});

	it('não manda o CPF travado pelo gov.br', () => {
		expect(payloadDeEdicao({ ...valores, password: 'novasenha' }, true)).toEqual({
			name: 'Feu',
			orgao: undefined,
			is_admin: false,
			orgaos: [],
			password: 'novasenha'
		});
	});
});
