import { describe, expect, it } from 'vitest';
import { GRUPOS } from '$lib/observacao/itens';
import { destinoNaPagina } from './destinoDaMencao';

describe('destinoNaPagina', () => {
	it('só o documento, que abre por cima, deixa a Observação expandida', () => {
		const abremPorCima = GRUPOS.filter(({ tipo }) => !destinoNaPagina(tipo));
		expect(abremPorCima.map(({ tipo }) => tipo)).toEqual(['documento']);
	});
});
