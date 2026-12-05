/**
 * Testes da tabela da tela de login do celular (Gov.br, acesso por usuário e
 * senha e abertura automática da folha) e da precedência da escolha do usuário.
 */
import { describe, expect, it } from 'vitest';

import { folhaEstaAberta, resolveLoginMobile, type LoginMobileInput } from './loginMobile';

const BASE: LoginMobileInput = { status: 'pronto', govbrHabilitado: true, localAberto: false };

describe('resolveLoginMobile', () => {
	it('carregando: Gov.br e link com espaço guardado; folha só com local=1', () => {
		for (const localAberto of [false, true]) {
			expect(
				resolveLoginMobile({ status: 'carregando', govbrHabilitado: null, localAberto })
			).toEqual({ govbr: 'reservado', acessoLocal: 'reservado', folhaAutomatica: localAberto });
		}
	});

	it('Gov.br desligado: sem o botão Gov.br, usuário e senha vira o principal e a folha abre', () => {
		for (const localAberto of [false, true]) {
			expect(resolveLoginMobile({ ...BASE, govbrHabilitado: false, localAberto })).toEqual({
				govbr: 'oculto',
				acessoLocal: 'botao',
				folhaAutomatica: true
			});
		}
	});

	it('Gov.br ligado: Gov.br principal, link discreto; folha fechada sem local=1', () => {
		expect(resolveLoginMobile(BASE)).toEqual({
			govbr: 'visivel',
			acessoLocal: 'link',
			folhaAutomatica: false
		});
	});

	it('Gov.br ligado com local=1 (volta de erro): a folha já abre', () => {
		expect(resolveLoginMobile({ ...BASE, localAberto: true }).folhaAutomatica).toBe(true);
	});

	it('contexto falhou: Gov.br e link visíveis; folha só com local=1', () => {
		for (const localAberto of [false, true]) {
			expect(
				resolveLoginMobile({ status: 'falhou', govbrHabilitado: null, localAberto })
			).toEqual({ govbr: 'visivel', acessoLocal: 'link', folhaAutomatica: localAberto });
		}
	});
});

describe('folhaEstaAberta', () => {
	it('sem escolha do usuário segue a abertura automática', () => {
		expect(folhaEstaAberta(null, true)).toBe(true);
		expect(folhaEstaAberta(null, false)).toBe(false);
	});

	it('a escolha do usuário vence a abertura automática', () => {
		expect(folhaEstaAberta('fechada', true)).toBe(false);
		expect(folhaEstaAberta('aberta', false)).toBe(true);
	});
});
