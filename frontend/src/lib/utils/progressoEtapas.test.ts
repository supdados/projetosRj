import { describe, expect, it } from 'vitest';
import { progressoDasEtapas } from './progressoEtapas';

describe('progressoDasEtapas', () => {
	it('monta a legenda com vencidas', () => {
		expect(progressoDasEtapas({ concluidas: 8, total: 13, vencidas: 4 })).toEqual({
			fracao: 8 / 13,
			textoEtapas: '8 de 13 etapas',
			textoPrazo: '4 vencidas',
			atrasado: true
		});
	});

	it('sem vencidas fica "No prazo"', () => {
		const progresso = progressoDasEtapas({ concluidas: 0, total: 10, vencidas: 0 });
		expect(progresso.textoPrazo).toBe('No prazo');
		expect(progresso.atrasado).toBe(false);
	});

	it('usa o singular', () => {
		const progresso = progressoDasEtapas({ concluidas: 1, total: 1, vencidas: 1 });
		expect(progresso.textoEtapas).toBe('1 de 1 etapa');
		expect(progresso.textoPrazo).toBe('1 vencida');
	});

	it('total 0 dá barra vazia; concluídas nunca passam do total', () => {
		expect(progressoDasEtapas({ concluidas: 3, total: 0, vencidas: 0 }).fracao).toBe(0);
		expect(progressoDasEtapas({ concluidas: 9, total: 4, vencidas: 0 }).fracao).toBe(1);
	});

	it('valores inválidos viram 0', () => {
		expect(progressoDasEtapas({ concluidas: -2, total: Number.NaN, vencidas: -1 })).toEqual({
			fracao: 0,
			textoEtapas: '0 de 0 etapas',
			textoPrazo: 'No prazo',
			atrasado: false
		});
	});
	it('sem o número de vencidas, usa só se há atraso (cartão da lista)', () => {
		const comAtraso = progressoDasEtapas({ concluidas: 6, total: 15, vencidas: null, atrasado: true });
		expect(comAtraso).toEqual({
			fracao: 6 / 15,
			textoEtapas: '6 de 15 etapas',
			textoPrazo: 'Com atraso',
			atrasado: true
		});
		const noPrazo = progressoDasEtapas({ concluidas: 0, total: 10, vencidas: null, atrasado: false });
		expect(noPrazo.textoPrazo).toBe('No prazo');
		expect(noPrazo.atrasado).toBe(false);
	});

	it('sem vencidas nem atraso conhecido, a direita fica vazia', () => {
		for (const atrasado of [null, undefined]) {
			const progresso = progressoDasEtapas({ concluidas: 2, total: 4, vencidas: null, atrasado });
			expect(progresso.textoPrazo).toBe('');
			expect(progresso.atrasado).toBe(false);
		}
	});
});
