import { describe, expect, it } from 'vitest';
import { medidasDoPalco, passoDaSeta } from './palcoDoInicio';

/** Larguras do palco nos celulares de 320, 375, 393 e 430 (a tela menos as margens). */
const LARGURAS = [280, 335, 353, 390];
const SETA = 28;
/** Medidas no Chrome com a fonte do sistema (28/12/2026), em múltiplos do corpo. */
const LARGURA_DO_NUMERO: Record<string, number> = { '8': 0.63, '88': 1.25, '888': 1.87, '8.888': 2.72 };
/** Rótulo mais comprido ("Concluídos"), em 16 px. */
const LARGURA_DO_ROTULO = 82;

type Medidas = ReturnType<typeof medidasDoPalco>;

/** Limites de cada objeto ABERTO, na ordem das páginas. */
function limitesAbertos({ x, amarela, ampulheta, prancheta, azul }: Medidas): [number, number][] {
	const eixo = x[3] + azul * 0.485;
	return [
		[x[0], x[0] + amarela * 1.31],
		[x[1], x[1] + ampulheta],
		[x[2], x[2] + prancheta * 0.86],
		[eixo - azul * 1.015, eixo + azul * 1.015]
	];
}

describe('medidasDoPalco', () => {
	it('com folga, usa os tamanhos aprovados', () => {
		const medidas = medidasDoPalco(353, 172);
		expect(medidas).toMatchObject({
			fonte: 56,
			coluna: 155,
			amarela: 74,
			ampulheta: 50,
			prancheta: 78,
			azul: 57
		});
	});

	it.each([
		[280, 124.8],
		[335, 124.8],
		[353, 124.8],
		[353, 135],
		[390, 172]
	])('em %d × %d cabe na altura e não encosta no título', (largura, altura) => {
		const { pe, amarela, prancheta } = medidasDoPalco(largura, altura);
		expect(Math.max(amarela, prancheta) + pe + 32).toBeLessThanOrEqual(altura);
	});

	describe.each(LARGURAS)('em %d de largura', (largura) => {
		const medidas = medidasDoPalco(largura, 172);

		it.each(Object.keys(LARGURA_DO_NUMERO))('"%s" não encosta na seta', (numero) => {
			const texto = Math.max(medidas.fonte * LARGURA_DO_NUMERO[numero], LARGURA_DO_ROTULO);
			expect(medidas.coluna + texto).toBeLessThanOrEqual(largura - SETA - 4);
		});

		it('nenhum objeto aberto cobre a seta nem encosta no número', () => {
			for (const [esquerda, direita] of limitesAbertos(medidas)) {
				expect(esquerda).toBeGreaterThanOrEqual(SETA - 0.5);
				expect(direita).toBeLessThanOrEqual(medidas.coluna - 9);
			}
		});

		it('os objetos dividem o mesmo eixo e nenhum passa da altura da prancheta', () => {
			const eixos = limitesAbertos(medidas).map(([esquerda, direita]) => (esquerda + direita) / 2);
			expect(Math.max(...eixos) - Math.min(...eixos)).toBeLessThan(0.01);
			expect(medidas.amarela).toBeLessThanOrEqual(medidas.prancheta);
			expect(medidas.azul).toBeLessThanOrEqual(medidas.prancheta);
		});
	});
});

it('a cena mais alta vira respiro, não objeto maior', () => {
	const normal = medidasDoPalco(353, 150);
	const folgada = medidasDoPalco(353, 172);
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
