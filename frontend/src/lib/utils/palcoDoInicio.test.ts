import { describe, expect, it } from 'vitest';
import { medidasDoPalco, passoDaSeta, tetoDaContagem, type PaginaDoPalco } from './palcoDoInicio';

/** Palco (largura × altura) nos celulares de 320, 375, 393, 402 e 430. */
const PALCOS: [number, number][] = [
	[280, 124.8],
	[335, 124.8],
	[353, 159.6],
	[362, 171.8],
	[390, 171.8]
];
const NUMEROS = [0, 1, 7, 30, 92, 257, 521, 778, 1543, 8888];
const SETA = 28;
/** Largura e alturas (acima e abaixo do pé) de cada objeto ABERTO, medidas no Chrome. */
const ABERTOS = [
	{ esquerda: 0, largura: 1.305, acima: 1.19, abaixo: 0.03 },
	{ esquerda: 0, largura: 1, acima: 1.531, abaixo: 0 },
	{ esquerda: 0, largura: 0.86, acima: 1.08, abaixo: 0 },
	{ esquerda: -0.529, largura: 2.025, acima: 1.199, abaixo: 0 }
];

function todas(largura: number, altura: number, valor: number): PaginaDoPalco[] {
	return medidasDoPalco(largura, altura, [valor, valor, valor, valor]).paginas;
}

describe('medidasDoPalco', () => {
	it('com dois dígitos, o caso mais comum, usa os tamanhos de referência', () => {
		const { meio, paginas } = medidasDoPalco(362, 172, [34, 30, 32, 92]);
		expect(meio).toBe(86);
		expect(paginas.map((pagina) => pagina.fonte)).toEqual([80, 80, 80, 80]);
		expect(paginas.map((pagina) => pagina.objeto.tamanho)).toEqual([74, 50, 78, 59]);
	});

	it('quanto menos dígitos, maior o número', () => {
		const corpos = [8, 92, 257, 1543].map((valor) => todas(362, 172, valor)[0].fonte);
		expect(corpos).toEqual([88, 80, 70, 60]);
	});

	describe.each(PALCOS)('em %d × %d', (largura, altura) => {
		describe.each(NUMEROS)('com %d', (valor) => {
			const paginas = todas(largura, altura, valor);

			it('sobra o mesmo branco dos dois lados', () => {
				for (const { esquerda, direita } of paginas) {
					expect(Math.abs(esquerda - (largura - direita))).toBeLessThan(0.01);
				}
			});

			it('nada encosta na seta, e o objeto aberto não encosta no número', () => {
				paginas.forEach(({ objeto, texto, esquerda, direita }, i) => {
					const inicio = objeto.x + objeto.tamanho * ABERTOS[i].esquerda;
					expect(inicio).toBeCloseTo(esquerda, 5);
					expect(esquerda).toBeGreaterThanOrEqual(SETA + 3.9);
					expect(direita).toBeLessThanOrEqual(largura - SETA - 3.9);
					expect(texto - (inicio + objeto.tamanho * ABERTOS[i].largura)).toBeGreaterThanOrEqual(13);
				});
			});

			it('objeto e número cabem na altura, no meio dela', () => {
				paginas.forEach(({ objeto, fonte }, i) => {
					const alto = objeto.pe + objeto.tamanho * ABERTOS[i].acima;
					const baixo = objeto.pe - objeto.tamanho * ABERTOS[i].abaixo;
					expect(Math.abs(altura - alto - baixo)).toBeLessThan(0.2);
					expect(baixo).toBeGreaterThanOrEqual(12);
					// Número (entrelinha 0,9) e rótulo (20) também são centrados.
					expect((altura - fonte * 0.9 - 20) / 2).toBeGreaterThanOrEqual(12);
				});
			});
		});
	});

	it('o "1" tem mais branco dos lados e recua mais para alinhar com o rótulo', () => {
		const [um, oito] = [1543, 8543].map((valor) => todas(362, 172, valor)[3]);
		expect(um.recuo).toBeGreaterThan(oito.recuo * 2);
	});

	it('objeto e corpo não mudam de tamanho enquanto o número tem os mesmos dígitos', () => {
		const [menor, maior] = [30, 92].map((valor) => todas(362, 172, valor)[3]);
		expect(menor.objeto.tamanho).toBe(maior.objeto.tamanho);
		expect(menor.fonte).toBe(maior.fonte);
	});
});

it.each([
	[0, 9],
	[92, 99],
	[1543, 9999]
])('a contagem até %d parte no máximo de %d', (valor, teto) => {
	expect(tetoDaContagem(valor)).toBe(teto);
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
