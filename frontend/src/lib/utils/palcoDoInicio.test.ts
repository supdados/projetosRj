import { describe, expect, it } from 'vitest';
import { medidasDoPalco, passoDaSeta } from './palcoDoInicio';

describe('medidasDoPalco', () => {
	it('com folga, usa os tamanhos aprovados', () => {
		const medidas = medidasDoPalco(362, 172);
		expect(medidas.fonte).toBe(46);
		expect(medidas.amarela).toBe(92);
		expect(medidas.prancheta).toBe(92);
		expect(medidas.ampulheta).toBe(55);
	});

	it.each([
		[280, 124.8],
		[335, 124.8],
		[362, 124.8],
		[362, 135],
		[390, 172]
	])('em %d × %d cabe na altura e não encosta no título', (largura, altura) => {
		const { pe, amarela, prancheta } = medidasDoPalco(largura, altura);
		expect(Math.max(amarela, prancheta) + pe + 32).toBeLessThanOrEqual(altura);
	});

	it.each([280, 335, 362, 390])('em %d de largura a pasta aberta não cobre seta nem número', (largura) => {
		const { x, amarela, coluna } = medidasDoPalco(largura, 172);
		expect(x[0]).toBeGreaterThanOrEqual(28);
		expect(x[0] + amarela * 1.31).toBeLessThanOrEqual(coluna);
	});
});

it('a cena mais alta vira respiro, não objeto maior', () => {
	const normal = medidasDoPalco(362, 150);
	const folgada = medidasDoPalco(362, 172);
	expect(folgada.prancheta).toBe(normal.prancheta);
	expect(folgada.pe).toBeGreaterThan(normal.pe);
});

describe('passoDaSeta', () => {
	it('só a beirada com seta troca de página', () => {
		expect(passoDaSeta(20, 362, 1, 3)).toBe(-1);
		expect(passoDaSeta(350, 362, 1, 3)).toBe(1);
		expect(passoDaSeta(180, 362, 1, 3)).toBe(0);
	});

	it('na ponta não há para onde ir: o toque abre a lista', () => {
		expect(passoDaSeta(20, 362, 0, 3)).toBe(0);
		expect(passoDaSeta(350, 362, 3, 3)).toBe(0);
	});
});
