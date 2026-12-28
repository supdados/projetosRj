import { describe, expect, it } from 'vitest';
import {
	corposDoTitulo,
	escolherCorpo,
	trechosDoNome,
	type EncaixeDoTitulo
} from './tituloDoTopo';

/** Título falso: a palavra cabe até um tamanho e o nome inteiro, até outro. */
class TituloFalso {
	medidos: number[] = [];
	constructor(
		private readonly palavraCabeAte: number,
		private readonly nomeCabeAte: number
	) {}

	medir = (corpo: number): EncaixeDoTitulo => {
		this.medidos.push(corpo);
		return { semPartirPalavra: corpo <= this.palavraCabeAte, nomeInteiro: corpo <= this.nomeCabeAte };
	};
}

const CORPOS = corposDoTitulo(393);
const escolher = (titulo: TituloFalso) => escolherCorpo(CORPOS, titulo.medir);

describe('corposDoTitulo', () => {
	it('começa em 22 e, na tela até 359, nos 18 que ela já usa', () => {
		expect(corposDoTitulo(393)).toEqual([22, 20, 18]);
		expect(corposDoTitulo(360)[0]).toBe(22);
		expect(corposDoTitulo(359)[0]).toBe(18);
	});
});

describe('escolherCorpo', () => {
	it('nome que cabe fica no maior, sem medir os outros', () => {
		const titulo = new TituloFalso(30, 30);
		expect(escolher(titulo)).toEqual({ corpo: 22, comHifen: false });
		expect(titulo.medidos).toEqual([22]);
	});

	it('palavra que não cabe: o maior em que ela cabe', () => {
		expect(escolher(new TituloFalso(21, 30))).toEqual({ corpo: 20, comHifen: false });
		expect(escolher(new TituloFalso(18, 30))).toEqual({ corpo: 18, comHifen: false });
	});

	it('nome cortado: diminui só se assim ele aparece inteiro', () => {
		expect(escolher(new TituloFalso(30, 19))).toEqual({ corpo: 18, comHifen: false });
		expect(escolher(new TituloFalso(30, 10))).toEqual({ corpo: 22, comHifen: false });
		expect(escolher(new TituloFalso(20, 10))).toEqual({ corpo: 20, comHifen: false });
	});

	it('palavra que não cabe nem no menor: o menor, com hífen', () => {
		expect(escolher(new TituloFalso(10, 30))).toEqual({ corpo: 18, comHifen: true });
	});
});

describe('trechosDoNome', () => {
	const comHifen = (nome: string) => trechosDoNome(nome).filter((t) => t.hifen).map((t) => t.texto);
	const quebras = (nome: string) => trechosDoNome(nome).filter((t) => t.depoisDaBarra).length;

	it('o texto continua o mesmo, sem os espaços das pontas', () => {
		for (const nome of ['  Painel DEGASE ', 'Verificação/Modificação na implementação', 'A', 'site/aplicativos']) {
			expect(trechosDoNome(nome).map((t) => t.texto).join('')).toBe(nome.trim());
		}
		expect(trechosDoNome('')).toEqual([]);
	});

	it('hífen na palavra do ID e nas de 12 letras ou mais', () => {
		expect(comHifen('Painel DEGASE')).toEqual(['Painel']);
		expect(comHifen('ATA 0005/2025 - VIDEOMONITORAMENTO E CONTROLE')).toEqual(['ATA', 'VIDEOMONITORAMENTO']);
	});

	it('quebra depois da barra entre palavras, e só delas', () => {
		expect(quebras('Qualidade de Software/site/aplicativos')).toBe(2);
		expect(quebras('ATA 0005/2025 - GREEN CARD S/A')).toBe(0);
	});
});
