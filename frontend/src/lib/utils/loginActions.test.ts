/**
 * Testes da tabela de visibilidade da área de ações do login (Gov.br, divisor
 * com toggle e formulário local) em cada estado do contexto e da URL.
 */
import { describe, expect, it } from 'vitest';

import { resolveLoginActions, type LoginActionsInput } from './loginActions';

const BASE: LoginActionsInput = {
	status: 'pronto',
	govbrHabilitado: true,
	localAberto: false,
	expandido: false
};

describe('resolveLoginActions', () => {
	it('carregando sem local=1: área vazia com altura reservada', () => {
		expect(resolveLoginActions({ ...BASE, status: 'carregando', govbrHabilitado: null })).toEqual({
			govbr: 'oculto',
			divisor: false,
			formulario: false,
			reservarAltura: true
		});
	});

	it('carregando com local=1: formulário na hora e espaço do Gov.br guardado', () => {
		expect(
			resolveLoginActions({ ...BASE, status: 'carregando', govbrHabilitado: null, localAberto: true })
		).toEqual({ govbr: 'reservado', divisor: false, formulario: true, reservarAltura: false });
	});

	it('Gov.br desligado: só o formulário, sem divisor', () => {
		for (const localAberto of [false, true]) {
			expect(resolveLoginActions({ ...BASE, govbrHabilitado: false, localAberto })).toEqual({
				govbr: 'oculto',
				divisor: false,
				formulario: true,
				reservarAltura: false
			});
		}
	});

	it('Gov.br ligado sem local=1: botão + divisor, formulário fora do DOM', () => {
		expect(resolveLoginActions(BASE)).toEqual({
			govbr: 'visivel',
			divisor: true,
			formulario: false,
			reservarAltura: false
		});
	});

	it('Gov.br ligado com local=1 ou depois do toggle: botão + formulário, sem divisor', () => {
		const esperado = { govbr: 'visivel', divisor: false, formulario: true, reservarAltura: false };
		expect(resolveLoginActions({ ...BASE, localAberto: true })).toEqual(esperado);
		expect(resolveLoginActions({ ...BASE, expandido: true })).toEqual(esperado);
	});

	it('falha no contexto: botão Gov.br + formulário aberto', () => {
		for (const localAberto of [false, true]) {
			expect(
				resolveLoginActions({ ...BASE, status: 'falhou', govbrHabilitado: null, localAberto })
			).toEqual({ govbr: 'visivel', divisor: false, formulario: true, reservarAltura: false });
		}
	});
});
