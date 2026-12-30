/** `xl/styles.xml` → o estilo de cada célula e o formato de cada número. */

import { ESTILOS_DA_PLANILHA } from '../limites';
import { SemPrevia } from '../recusa';
import { atributo, lerXml } from '../xml';
import { lerCor } from './cores';
import type { EstiloDaCelula } from './tipos';

export interface EstilosDaPlanilha {
	estilos: EstiloDaCelula[];
	/** Código do formato de número de cada estilo; número quando é um dos embutidos. */
	formatos: (string | number)[];
}

type Fonte = Pick<
	EstiloDaCelula,
	'cor' | 'fonte' | 'tamanho' | 'negrito' | 'italico' | 'sublinhado' | 'riscado'
>;

const HORIZONTAL = new Map<string, EstiloDaCelula['horizontal']>([
	['left', 'left'], ['center', 'center'], ['right', 'right'], ['justify', 'justify'],
	['centerContinuous', 'center'], ['distributed', 'center']
]);
const VERTICAL = new Map<string, EstiloDaCelula['vertical']>([
	['top', 'top'], ['center', 'middle'], ['bottom', 'bottom']
]);
const LADOS = ['top', 'right', 'bottom', 'left'];

const ligado = (atributos: string): boolean => !['0', 'false', 'none'].includes(atributo(atributos, 'val') ?? '1');

/** Leitor de um `styles.xml`; o estado é onde a leitura está. */
class LeituraDosEstilos {
	readonly saida: EstilosDaPlanilha = { estilos: [], formatos: [] };
	readonly #tema: readonly string[];
	readonly #formatos = new Map<number, string>();
	readonly #fontes: Fonte[] = [];
	readonly #fundos: (string | undefined)[] = [];
	readonly #bordas: (string | null)[][] = [];
	#secao = '';
	#lado = -1;
	#solido = false;

	constructor(tema: readonly string[]) {
		this.#tema = tema;
	}

	abre = (nome: string, atributos: string): void => {
		if (['numFmts', 'fonts', 'fills', 'borders', 'cellStyleXfs', 'cellXfs', 'dxfs'].includes(nome)) {
			this.#secao = nome;
		} else if (nome === 'numFmt' && this.#secao === 'numFmts') {
			this.#formatos.set(Number(atributo(atributos, 'numFmtId')), atributo(atributos, 'formatCode') ?? '');
		} else if (this.#secao === 'fonts') this.#fonte(nome, atributos);
		else if (this.#secao === 'fills') this.#fundo(nome, atributos);
		else if (this.#secao === 'borders') this.#borda(nome, atributos);
		else if (this.#secao === 'cellXfs') this.#estilo(nome, atributos);
	};

	#fonte(nome: string, atributos: string): void {
		if (nome === 'font') return void this.#fontes.push({});
		const fonte = this.#fontes.at(-1);
		if (!fonte) return;
		if (nome === 'b') fonte.negrito = ligado(atributos);
		else if (nome === 'i') fonte.italico = ligado(atributos);
		else if (nome === 'u') fonte.sublinhado = ligado(atributos);
		else if (nome === 'strike') fonte.riscado = ligado(atributos);
		else if (nome === 'color') fonte.cor = lerCor(atributos, this.#tema);
		else if (nome === 'sz') fonte.tamanho = tamanhoEmPx(atributo(atributos, 'val'));
		else if (nome === 'name') fonte.fonte = nomeDeFonte(atributo(atributos, 'val'));
	}

	#fundo(nome: string, atributos: string): void {
		if (nome === 'fill') this.#fundos.push(undefined);
		else if (nome === 'patternFill') {
			this.#solido = !['none', null].includes(atributo(atributos, 'patternType'));
		} else if (nome === 'fgColor' && this.#solido) {
			this.#fundos[this.#fundos.length - 1] = lerCor(atributos, this.#tema);
		}
	}

	#borda(nome: string, atributos: string): void {
		if (nome === 'border') return void this.#bordas.push([null, null, null, null]);
		const lado = LADOS.indexOf(nome);
		const borda = this.#bordas.at(-1);
		if (!borda) return;
		if (lado >= 0) {
			this.#lado = lado;
			if (![null, 'none'].includes(atributo(atributos, 'style'))) borda[lado] = '#767d84';
		} else if (nome === 'diagonal') this.#lado = -1;
		else if (nome === 'color' && this.#lado >= 0 && borda[this.#lado]) {
			borda[this.#lado] = lerCor(atributos, this.#tema) ?? borda[this.#lado];
		}
	}

	#estilo(nome: string, atributos: string): void {
		if (nome === 'xf') {
			if (this.saida.estilos.length >= ESTILOS_DA_PLANILHA) throw new SemPrevia('grande', 'estilos');
			const numero = (qual: string): number => Number(atributo(atributos, qual) ?? 0);
			const bordas = this.#bordas[numero('borderId')];
			this.saida.estilos.push({
				...this.#fontes[numero('fontId')],
				fundo: this.#fundos[numero('fillId')],
				bordas: bordas?.some(Boolean) ? bordas : undefined
			});
			const formato = numero('numFmtId');
			this.saida.formatos.push(this.#formatos.get(formato) ?? formato);
		} else if (nome === 'alignment') {
			const estilo = this.saida.estilos.at(-1);
			if (!estilo) return;
			estilo.horizontal = HORIZONTAL.get(atributo(atributos, 'horizontal') ?? '');
			estilo.vertical = VERTICAL.get(atributo(atributos, 'vertical') ?? '');
			estilo.quebra = ['1', 'true'].includes(atributo(atributos, 'wrapText') ?? '');
		}
	}
}

function tamanhoEmPx(pontos: string | null): number | undefined {
	const px = (Number(pontos) * 4) / 3;
	return px >= 4 && px <= 120 ? Math.round(px * 100) / 100 : undefined;
}

function nomeDeFonte(nome: string | null): string | undefined {
	return nome && /^[\p{L}\d _-]{1,60}$/u.test(nome) ? nome : undefined;
}

export function lerEstilos(xml: string, tema: readonly string[]): EstilosDaPlanilha {
	const leitura = new LeituraDosEstilos(tema);
	lerXml(xml, { abre: leitura.abre });
	return leitura.saida;
}
