/** O XML de uma aba → linhas e células, até os limites. Para de ler assim que passa deles. */

import { CELULAS_DA_ABA, CELULAS_MESCLADAS, COLUNAS_DA_ABA, LETRAS_DA_ABA, LINHAS_DA_ABA } from '../limites';
import { LeitorDeXml, atributo } from '../xml';
import type { AbaLida, CelulaLida, LinhaLida, Mescla } from './tipos';

/** Excel: a largura vem em letras; cada uma ocupa 7 px na fonte padrão. */
const PX_POR_LETRA = 7;
/** Só quando o arquivo não diz a largura padrão dele. */
const LARGURA_PADRAO = 88;
/** Um texto maior não cabe em nenhuma célula à vista. */
const LETRAS_DA_CELULA = 2000;

/** `coordenada('AB12')` → `[11, 27]`: linha e coluna, a partir de 0. */
export function coordenada(ref: string): [number, number] {
	const partes = /^\$?([A-Z]{1,3})\$?(\d{1,7})$/i.exec(ref);
	if (!partes) return [-1, -1];
	let coluna = 0;
	for (const letra of partes[1].toUpperCase()) coluna = coluna * 26 + letra.charCodeAt(0) - 64;
	return [Number(partes[2]) - 1, coluna - 1];
}

export interface OQueEscrever {
	texto: string;
	numero?: boolean;
	cor?: string;
}

/** Transforma o valor cru (`t`, `v`) no que aparece na célula. */
export type Escrever = (tipo: string, valor: string, estilo: number) => OQueEscrever;

const pixels = (letras: string | null): number =>
	Math.min(1200, Math.max(0, Math.round(Number(letras) * PX_POR_LETRA)));

export class LeituraDaAba {
	readonly aba: AbaLida = {
		linhas: [],
		colunas: [],
		larguraPadrao: LARGURA_PADRAO,
		totalDeLinhas: 0,
		totalDeColunas: 0,
		linhasPresas: 0,
		colunasPresas: 0,
		mesclas: [],
		cortada: false
	};
	readonly #escrever: Escrever;
	readonly #xml: LeitorDeXml;
	#linha: LinhaLida | null = null;
	#celula: { coluna: number; tipo: string; estilo: number; valor: string } | null = null;
	#guardando = false;
	#quantas = 0;
	#letras = 0;
	/** Células embaixo de alguma mescla. */
	readonly #cobertas = new Set<number>();

	constructor(escrever: Escrever) {
		this.#escrever = escrever;
		this.#xml = new LeitorDeXml({ abre: this.#abre, fecha: this.#fecha, texto: this.#texto });
	}

	/** `false` quando não precisa de mais nada. */
	receber(pedaco: string): boolean {
		this.#xml.escrever(pedaco);
		return !this.aba.cortada;
	}

	#abre = (nome: string, atributos: string): void => {
		if (this.aba.cortada) return;
		if (nome === 'c') this.#abreCelula(atributos);
		else if (nome === 'row') this.#abreLinha(atributos);
		else if (nome === 'v' || nome === 't') this.#guardando = this.#celula !== null;
		else if (nome === 'col') this.#coluna(atributos);
		else if (nome === 'pane') this.#presas(atributos);
		else if (nome === 'mergeCell') this.#mescla(atributos);
		else if (nome === 'sheetFormatPr') {
			const padrao = atributo(atributos, 'defaultColWidth');
			if (padrao) this.aba.larguraPadrao = pixels(padrao);
		}
	};

	#texto = (texto: string): void => {
		if (!this.#guardando || !this.#celula) return;
		if (this.#celula.valor.length < LETRAS_DA_CELULA) this.#celula.valor += texto;
	};

	#fecha = (nome: string): void => {
		if (nome === 'v' || nome === 't') this.#guardando = false;
		else if (nome === 'c') this.#fechaCelula();
		else if (nome === 'row') this.#linha = null;
	};

	get #cheia(): boolean {
		return this.#quantas >= CELULAS_DA_ABA || this.#letras >= LETRAS_DA_ABA;
	}

	#abreLinha(atributos: string): void {
		const { aba } = this;
		const numero = Number(atributo(atributos, 'r') ?? aba.totalDeLinhas + 1) - 1;
		if (Math.max(numero, aba.linhas.length) >= LINHAS_DA_ABA || this.#cheia) {
			aba.cortada = true;
			this.#linha = null;
			return;
		}
		this.#linha = { indice: numero, celulas: [] };
		const pontos = Number(atributo(atributos, 'ht') ?? 0);
		const fixa = atributo(atributos, 'customHeight') === '1' || pontos > 18.75;
		if (atributo(atributos, 'hidden') === '1') this.#linha.altura = 0;
		else if (pontos && fixa) this.#linha.altura = Math.min(546, Math.round((pontos * 4) / 3));
		aba.linhas.push(this.#linha);
		aba.totalDeLinhas = Math.max(aba.totalDeLinhas, numero + 1);
	}

	#abreCelula(atributos: string): void {
		if (!this.#linha || this.#cheia) return;
		const ref = atributo(atributos, 'r');
		const anterior = this.#linha.celulas.at(-1)?.coluna ?? -1;
		const coluna = ref ? coordenada(ref)[1] : anterior + 1;
		if (coluna < 0 || coluna >= COLUNAS_DA_ABA) return;
		this.#celula = {
			coluna,
			tipo: atributo(atributos, 't') ?? 'n',
			estilo: Number(atributo(atributos, 's') ?? 0),
			valor: ''
		};
	}

	#fechaCelula(): void {
		const celula = this.#celula;
		this.#celula = null;
		if (!celula || !this.#linha) return;
		this.#quantas += 1;
		const { coluna, tipo, estilo, valor } = celula;
		const escrita = valor === '' ? { texto: '' } : this.#escrever(tipo, valor, estilo);
		this.#letras += escrita.texto.length;
		this.#linha.celulas.push({ coluna, estilo, ...escrita } satisfies CelulaLida);
		this.aba.totalDeColunas = Math.max(this.aba.totalDeColunas, coluna + 1);
	}

	#coluna(atributos: string): void {
		const de = Number(atributo(atributos, 'min')) - 1;
		const ate = Math.min(COLUNAS_DA_ABA, Number(atributo(atributos, 'max')));
		const escondida = atributo(atributos, 'hidden') === '1';
		const largura = escondida ? 0 : pixels(atributo(atributos, 'width'));
		for (let i = Math.max(0, de); i < ate; i++) this.aba.colunas[i] = largura;
	}

	#presas(atributos: string): void {
		if (!atributo(atributos, 'state')?.startsWith('frozen')) return;
		const quantas = (qual: string): number =>
			Math.min(20, Math.max(0, Math.trunc(Number(atributo(atributos, qual) ?? 0))));
		this.aba.linhasPresas = quantas('ySplit');
		this.aba.colunasPresas = quantas('xSplit');
	}

	#mescla(atributos: string): void {
		const [de, ate] = (atributo(atributos, 'ref') ?? '').split(':').map(coordenada);
		if (!ate || de[0] < 0 || ate[0] < de[0] || ate[1] < de[1]) return;
		if (de[0] >= LINHAS_DA_ABA || de[1] >= COLUNAS_DA_ABA) return;
		const linhas = Math.min(200, ate[0] - de[0] + 1);
		const colunas = Math.min(COLUNAS_DA_ABA - de[1], ate[1] - de[1] + 1);
		if (linhas * colunas > 1) this.#guardarMescla([de[0], de[1], linhas, colunas]);
	}

	/** O Excel não deixa mesclas se cruzarem: a que cruza outra é de arquivo quebrado, ou de má-fé. */
	#guardarMescla(mescla: Mescla): void {
		const [linha, coluna, linhas, colunas] = mescla;
		if (this.#cobertas.size + linhas * colunas > CELULAS_MESCLADAS) return;
		const celulas: number[] = [];
		for (let l = linha; l < linha + linhas; l++) {
			for (let c = coluna; c < coluna + colunas; c++) {
				const celula = l * COLUNAS_DA_ABA + c;
				if (this.#cobertas.has(celula)) return;
				celulas.push(celula);
			}
		}
		celulas.forEach((celula) => this.#cobertas.add(celula));
		this.aba.mesclas.push(mescla);
	}
}
