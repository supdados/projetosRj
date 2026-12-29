import { describe, expect, it } from 'vitest';
import { guardarPreferencia, lerPreferencia } from './preferenciaDeColunas';

class GuardaFalsa {
	itens = new Map<string, string>();
	getItem = (chave: string): string | null => this.itens.get(chave) ?? null;
	setItem = (chave: string, valor: string): void => void this.itens.set(chave, valor);
}

describe('preferência de colunas', () => {
	it('volta como foi guardada, separada por projeto', () => {
		const guarda = new GuardaFalsa();
		guardarPreferencia(999, { colunas: 1, lado: 'direita' }, guarda);
		expect(lerPreferencia(999, guarda)).toEqual({ colunas: 1, lado: 'direita' });
		expect(lerPreferencia(998, guarda)).toEqual({ colunas: null, lado: null });
	});

	it.each(['{', '{"colunas":7,"lado":"cima"}', 'null'])('ignora o que não entende: %s', (texto) => {
		const guarda = new GuardaFalsa();
		guarda.setItem('projetosrj.observacao.999', texto);
		expect(lerPreferencia(999, guarda)).toEqual({ colunas: null, lado: null });
	});
});
