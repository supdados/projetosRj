import { describe, expect, it } from 'vitest';
import { guardarPontos, lerPontos } from './preferenciaDePontos';

class GuardaFalsa {
	itens = new Map<string, string>();
	getItem = (chave: string): string | null => this.itens.get(chave) ?? null;
	setItem = (chave: string, valor: string): void => void this.itens.set(chave, valor);
}

class GuardaBloqueada {
	getItem = (): string | null => {
		throw new Error('bloqueado');
	};
	setItem = (): void => {
		throw new Error('bloqueado');
	};
}

describe('pontos no fundo da Observação', () => {
	it('aparecem para quem nunca escolheu, ou com um valor que não se entende', () => {
		const guarda = new GuardaFalsa();
		expect(lerPontos(guarda)).toBe(true);
		guarda.setItem('projetosrj.observacao.pontos', '{');
		expect(lerPontos(guarda)).toBe(true);
	});

	it('voltam como a pessoa deixou', () => {
		const guarda = new GuardaFalsa();
		guardarPontos(false, guarda);
		expect(lerPontos(guarda)).toBe(false);
		guardarPontos(true, guarda);
		expect(lerPontos(guarda)).toBe(true);
	});

	it('aparecem, sem erro, quando o navegador não deixa guardar', () => {
		const guarda = new GuardaBloqueada();
		expect(() => guardarPontos(false, guarda)).not.toThrow();
		expect(lerPontos(guarda)).toBe(true);
	});
});
