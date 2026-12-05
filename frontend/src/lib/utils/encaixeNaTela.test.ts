import { describe, expect, it } from 'vitest';
import { SOBRA_MAXIMA_PX, larguraMudou, rolagemLimitada, sobraDaTela } from './encaixeNaTela';

describe('sobraDaTela', () => {
	it('é a diferença entre a janela e o conteúdo compacto, em px inteiros', () => {
		expect(sobraDaTela(874, 700.6)).toBe(173);
	});

	it('conteúdo maior que a tela não sobra nada (a página rola)', () => {
		expect(sobraDaTela(667, 720)).toBe(0);
	});

	it('para no teto em tela muito alta', () => {
		expect(sobraDaTela(1400, 700)).toBe(SOBRA_MAXIMA_PX);
		expect(sobraDaTela(1400, 700, 120)).toBe(120);
	});
});

describe('rolagemLimitada', () => {
	it('dentro do intervalo devolve a própria rolagem', () => {
		expect(rolagemLimitada(120, 400)).toBe(120);
	});

	it('o rebote do iOS (negativo ou além do fim) fica no intervalo', () => {
		expect(rolagemLimitada(-60, 400)).toBe(0);
		expect(rolagemLimitada(460, 400)).toBe(400);
	});

	it('página que não rola fica sempre em zero', () => {
		expect(rolagemLimitada(30, -10)).toBe(0);
	});
});

describe('larguraMudou', () => {
	it('barras do navegador sumindo mudam só a altura: não refaz o encaixe', () => {
		expect(larguraMudou(402, 402)).toBe(false);
		expect(larguraMudou(402, 402.4)).toBe(false);
	});

	it('giro de tela ou janela redimensionada mudam a largura: refaz', () => {
		expect(larguraMudou(402, 874)).toBe(true);
		expect(larguraMudou(375, 390)).toBe(true);
	});
});
