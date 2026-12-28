import { describe, expect, it } from 'vitest';
import {
	abaVizinha,
	deslocamentoDaAba,
	deveTrocarDeAba,
	direcaoDoGesto,
	duracaoDoAssento,
	velocidadeAoSoltar
} from './deslizeDeAbas';

const LARGURA = 402;

describe('direcaoDoGesto', () => {
	it('espera o dedo andar um pouco', () => {
		expect(direcaoDoGesto(5, 2)).toBe('indecisa');
		expect(direcaoDoGesto(0, 7)).toBe('indecisa');
	});

	it('horizontal, para os dois lados, mesmo com o arco do polegar', () => {
		expect(direcaoDoGesto(-20, 3)).toBe('horizontal');
		expect(direcaoDoGesto(20, -12)).toBe('horizontal');
	});

	it('vertical e diagonal ficam com a página', () => {
		expect(direcaoDoGesto(2, 30)).toBe('outra');
		expect(direcaoDoGesto(20, 20)).toBe('outra');
		expect(direcaoDoGesto(-24, 18)).toBe('outra');
	});
});

describe('abaVizinha', () => {
	it('para a esquerda vai à seguinte; para a direita, à anterior', () => {
		expect(abaVizinha(-10, 0, 3)).toBe(1);
		expect(abaVizinha(10, 2, 3)).toBe(1);
	});

	it('nas pontas e sem deslocamento não há vizinha', () => {
		expect(abaVizinha(10, 0, 3)).toBeNull();
		expect(abaVizinha(-10, 2, 3)).toBeNull();
		expect(abaVizinha(0, 1, 3)).toBeNull();
	});
});

describe('deslocamentoDaAba', () => {
	it('acompanha o dedo, no máximo uma largura', () => {
		expect(deslocamentoDaAba(-120, true, LARGURA)).toBe(-120);
		expect(deslocamentoDaAba(900, true, LARGURA)).toBe(LARGURA);
	});

	it('na ponta cede pouco, e cada vez menos', () => {
		const cem = deslocamentoDaAba(100, false, LARGURA);
		const duzentos = deslocamentoDaAba(200, false, LARGURA);
		expect(cem).toBeGreaterThan(0);
		expect(cem).toBeLessThan(30);
		expect(duzentos - cem).toBeLessThan(cem);
		expect(deslocamentoDaAba(-100, false, LARGURA)).toBe(-cem);
	});
});

describe('velocidadeAoSoltar', () => {
	it('mede só o fim do movimento, com sinal', () => {
		const amostras = [
			{ x: 300, t: 0 },
			{ x: 290, t: 400 },
			{ x: 240, t: 450 },
			{ x: 190, t: 490 }
		];
		expect(velocidadeAoSoltar(amostras, 500)).toBeCloseTo(-100 / 90, 5);
	});

	it('mede também com a tela ocupada, quando chegam poucos eventos', () => {
		const amostras = [
			{ x: 208, t: 940 },
			{ x: 185, t: 991 },
			{ x: 163, t: 1040 },
			{ x: 140, t: 1091 }
		];
		expect(velocidadeAoSoltar(amostras, 1141)).toBeCloseTo(-45 / 100, 5);
	});

	it('dedo parado antes de soltar não tem velocidade', () => {
		const amostras = [
			{ x: 300, t: 0 },
			{ x: 150, t: 100 }
		];
		expect(velocidadeAoSoltar(amostras, 400)).toBe(0);
		expect(velocidadeAoSoltar([], 400)).toBe(0);
	});
});

describe('deveTrocarDeAba', () => {
	it('devagar: só a partir da metade da tela', () => {
		expect(deveTrocarDeAba(-200, 0, LARGURA)).toBe(false);
		expect(deveTrocarDeAba(-201, 0, LARGURA)).toBe(true);
		expect(deveTrocarDeAba(201, 0, LARGURA)).toBe(true);
	});

	it('peteleco a favor troca com pouco caminho, mas não num tremor', () => {
		expect(deveTrocarDeAba(-40, -0.6, LARGURA)).toBe(true);
		expect(deveTrocarDeAba(40, 0.6, LARGURA)).toBe(true);
		expect(deveTrocarDeAba(-10, -0.6, LARGURA)).toBe(false);
	});

	it('peteleco de volta desiste, mesmo depois da metade', () => {
		expect(deveTrocarDeAba(-300, 0.5, LARGURA)).toBe(false);
		expect(deveTrocarDeAba(300, -0.5, LARGURA)).toBe(false);
	});
});

describe('duracaoDoAssento', () => {
	it('quanto mais rápido o dedo, mais curto, entre 200 e 360 ms', () => {
		expect(duracaoDoAssento(200, 0)).toBe(360);
		expect(duracaoDoAssento(-200, -0.2)).toBe(360);
		expect(duracaoDoAssento(100, 1.8)).toBe(253);
		expect(duracaoDoAssento(100, 5)).toBe(200);
	});
});
