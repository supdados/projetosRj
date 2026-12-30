/**
 * Desenha uma aba como tabela, só com as linhas à vista: uma planilha comprida não pode pôr
 * centenas de milhares de células na página. O texto entra por `textContent`, nunca como HTML.
 */

import type { AbaLida, CelulaLida, EstiloDaCelula, LinhaLida } from './tipos';

export const REGUA = 44;
export const TOPO_DA_GRADE = 24;
const ALTURA_PADRAO = 25;
/** Linhas a mais acima e abaixo da vista. */
const SOBRA = 12;
/** Largura de uma letra, em relação ao tamanho dela. */
const LETRA = 0.51;

/** O que está à vista, em px da planilha (já sem a aproximação). */
export interface Vista {
	larg: number;
	alt: number;
	topo: number;
}

/** 0 → A, 26 → AA */
export function letraDaColuna(i: number): string {
	return (i > 25 ? letraDaColuna(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));
}

const criar = <N extends keyof HTMLElementTagNameMap>(
	nome: N,
	classe = '',
	texto = ''
): HTMLElementTagNameMap[N] => {
	const no = document.createElement(nome);
	if (classe) no.className = classe;
	if (texto) no.textContent = texto;
	return no;
};

function pilhaDeFontes(fonte: string): string {
	const parecida = /^(?:calibri|carlito)/i.test(fonte) ? 'Carlito,' : '';
	return `"${fonte}",${parecida}Arial,Helvetica,sans-serif`;
}

export class Grade {
	readonly no = criar('div', 'grade');
	readonly #aba: AbaLida;
	readonly #estilos: readonly EstiloDaCelula[];
	readonly #linhas = new Map<number, LinhaLida>();
	readonly #porLinha = new Map<number, Map<number, CelulaLida>>();
	/** Onde cada linha começa; a última posição é o fim da aba. */
	readonly #topos: number[] = [0];
	/** Células escondidas embaixo de outra, mesclada: `linha/coluna`. */
	readonly #tampadas = new Set<string>();
	readonly #mescladas = new Map<string, readonly [number, number]>();
	#corpo = criar('tbody');
	#larguras: number[] = [];
	#total = 0;
	#chave = '';

	constructor(aba: AbaLida, estilos: readonly EstiloDaCelula[]) {
		this.#aba = aba;
		this.#estilos = estilos;
		for (const linha of aba.linhas) this.#linhas.set(linha.indice, linha);
		for (let i = 0; i < aba.totalDeLinhas; i++) this.#topos.push(this.#topos[i] + this.#altura(i));
		for (const [linha, coluna, linhas, colunas] of aba.mesclas) {
			this.#mescladas.set(`${linha}/${coluna}`, [linhas, colunas]);
			for (let l = 0; l < linhas; l++) {
				for (let c = 0; c < colunas; c++) if (l || c) this.#tampadas.add(`${linha + l}/${coluna + c}`);
			}
		}
	}

	/** Refaz só quando o que está à vista pede outras linhas ou colunas. */
	encher({ larg, alt, topo }: Vista): void {
		const { totalDeColunas, larguraPadrao, linhasPresas } = this.#aba;
		const usadas = Array.from({ length: totalDeColunas }, (_, i) => this.#largura(i));
		const falta = larg - usadas.reduce((soma, l) => soma + l, REGUA);
		const colunas = totalDeColunas + Math.max(2, Math.ceil(falta / Math.max(20, larguraPadrao)));
		const total = Math.max(this.#aba.totalDeLinhas + 2, Math.ceil(alt / ALTURA_PADRAO) + 3);
		const passo = SOBRA / 2;
		const de = Math.max(linhasPresas, Math.floor(this.#linhaEm(topo) / passo) * passo - SOBRA);
		const ate = Math.min(total, Math.ceil(this.#linhaEm(topo + alt) / passo) * passo + SOBRA);
		const chave = [colunas, total, de, ate].join('/');
		if (chave === this.#chave) return;
		this.#chave = chave;
		this.#total = total;
		if (this.#larguras.length !== colunas) {
			this.#larguras = Array.from({ length: colunas }, (_, i) => this.#largura(i));
			this.no.replaceChildren(this.#tabela());
		}
		this.#preencher(de, ate);
	}

	#largura(coluna: number): number {
		return this.#aba.colunas[coluna] ?? this.#aba.larguraPadrao;
	}

	/** A altura do arquivo, ou a da maior letra da linha. */
	#altura(indice: number): number {
		const linha = this.#linhas.get(indice);
		if (linha?.altura !== undefined) return linha.altura;
		const letra = Math.max(0, ...(linha?.celulas ?? []).map((c) => (c.texto && this.#estilos[c.estilo]?.tamanho) || 0));
		return Math.max(ALTURA_PADRAO, Math.round(letra * 1.7));
	}

	#topo(linha: number): number {
		const fim = this.#topos.length - 1;
		return linha <= fim ? this.#topos[linha] : this.#topos[fim] + (linha - fim) * ALTURA_PADRAO;
	}

	#linhaEm(y: number): number {
		let [a, b] = [0, this.#topos.length - 1];
		if (y >= this.#topos[b]) return b + Math.floor((y - this.#topos[b]) / ALTURA_PADRAO);
		while (a < b - 1) {
			const meio = (a + b) >> 1;
			if (this.#topos[meio] <= y) a = meio;
			else b = meio;
		}
		return a;
	}

	#tabela(): HTMLTableElement {
		const tabela = criar('table');
		tabela.style.width = `${this.#larguras.reduce((soma, l) => soma + l, REGUA)}px`;
		const colunas = criar('colgroup');
		const cabeca = criar('tr');
		cabeca.append(criar('th'));
		const regua = criar('col', 'col-regua');
		regua.style.width = `${REGUA}px`;
		colunas.append(regua);
		let lado = REGUA;
		this.#larguras.forEach((largura, i) => {
			const coluna = criar('col');
			coluna.style.width = `${largura}px`;
			colunas.append(coluna);
			const letra = criar('th', '', letraDaColuna(i));
			if (i < this.#aba.colunasPresas) prender(letra, lado);
			cabeca.append(letra);
			lado += largura;
		});
		const topo = criar('thead');
		topo.append(cabeca);
		this.#corpo = criar('tbody');
		tabela.append(colunas, topo, this.#corpo);
		return tabela;
	}

	#preencher(de: number, ate: number): void {
		const { linhasPresas } = this.#aba;
		const inicio = this.#comecoDaMescla(de, linhasPresas);
		const linhas: HTMLElement[] = [];
		for (let i = 0; i < Math.min(linhasPresas, this.#total); i++) linhas.push(this.#linha(i, true));
		linhas.push(this.#folga(this.#topo(inicio) - this.#topo(Math.min(linhasPresas, this.#total))));
		for (let i = Math.max(inicio, linhasPresas); i < ate; i++) linhas.push(this.#linha(i, false));
		linhas.push(this.#folga(this.#topo(this.#total) - this.#topo(ate)));
		this.#corpo.replaceChildren(...linhas);
	}

	/** Uma célula mesclada que começa acima da vista precisa da linha em que ela começa. */
	#comecoDaMescla(de: number, minimo: number): number {
		const comecos = this.#aba.mesclas
			.filter(([linha, , linhas]) => linha < de && linha + linhas > de && linha >= minimo)
			.map(([linha]) => linha);
		return Math.min(de, ...comecos);
	}

	#folga(altura: number): HTMLElement {
		const linha = criar('tr', 'folga');
		linha.setAttribute('aria-hidden', 'true');
		linha.style.height = `${Math.max(0, altura)}px`;
		linha.hidden = altura <= 0;
		const celula = criar('td');
		celula.colSpan = this.#larguras.length + 1;
		linha.append(celula);
		return linha;
	}

	#linha(indice: number, fixa: boolean): HTMLElement {
		const linha = criar('tr', fixa ? 'fixa' : '');
		const altura = this.#topo(indice + 1) - this.#topo(indice);
		linha.style.height = `${altura}px`;
		linha.hidden = altura === 0;
		if (fixa) linha.style.setProperty('--topo', `${TOPO_DA_GRADE + this.#topo(indice)}px`);
		linha.append(criar('th', '', String(indice + 1)));
		const celulas = this.#celulasDe(indice);
		let sobra = 0; // quanto do texto desta linha ainda passa por cima das próximas células
		let lado = REGUA;
		this.#larguras.forEach((largura, coluna) => {
			if (!this.#tampadas.has(`${indice}/${coluna}`)) {
				const celula = celulas.get(coluna);
				const vizinha = celulas.get(coluna + 1)?.texto ?? '';
				if (celula?.texto) sobra = this.#larguraDoTexto(celula);
				sobra -= largura;
				const no = this.#celula(indice, coluna, celula, vizinha === '', sobra > 0);
				if (coluna < this.#aba.colunasPresas) prender(no, lado);
				linha.append(no);
			}
			lado += largura;
		});
		return linha;
	}

	#celulasDe(linha: number): Map<number, CelulaLida> {
		let celulas = this.#porLinha.get(linha);
		if (!celulas) {
			celulas = new Map(this.#linhas.get(linha)?.celulas.map((c) => [c.coluna, c]));
			this.#porLinha.set(linha, celulas);
		}
		return celulas;
	}

	#larguraDoTexto({ texto, estilo }: CelulaLida): number {
		return texto.length * (this.#estilos[estilo]?.tamanho ?? 13) * LETRA + 7;
	}

	#celula(
		linha: number,
		coluna: number,
		celula: CelulaLida | undefined,
		vizinhaVazia: boolean,
		passa: boolean
	): HTMLTableCellElement {
		const no = criar('td');
		const mescla = this.#mescladas.get(`${linha}/${coluna}`);
		if (mescla) [no.rowSpan, no.colSpan] = mescla;
		this.#pintarBordas(no, linha, coluna, mescla);
		if (!celula) {
			if (passa) no.classList.add('coberta');
			return no;
		}
		const estilo = this.#estilos[celula.estilo] ?? {};
		const solto = !estilo.quebra && !celula.numero && !mescla;
		const vaza = solto && celula.texto !== '' && !estilo.fundo && vizinhaVazia && !centrada(estilo);
		no.classList.toggle('vaza', vaza);
		no.classList.toggle('coberta', passa && vizinhaVazia && !centrada(estilo));
		no.classList.toggle('quebra', !!estilo.quebra);
		no.classList.toggle('num', !!celula.numero && !estilo.horizontal);
		pintar(no, estilo, celula.cor);
		const altura = this.#topo(linha + (mescla?.[0] ?? 1)) - this.#topo(linha);
		escrever(no, celula.texto, estilo, altura);
		return no;
	}

	/** A linha entre duas células é uma só: vale a borda de qualquer uma delas. */
	#pintarBordas(
		no: HTMLElement,
		linha: number,
		coluna: number,
		[linhas, colunas]: readonly [number, number] = [1, 1]
	): void {
		const borda = (l: number, c: number, lado: number): string | null | undefined =>
			this.#estilos[this.#celulasDe(l).get(c)?.estilo ?? -1]?.bordas?.[lado];
		const [fimL, fimC] = [linha + linhas - 1, coluna + colunas - 1];
		const direita = borda(linha, fimC, 1) ?? borda(linha, fimC + 1, 3);
		const baixo = borda(fimL, coluna, 2) ?? borda(fimL + 1, coluna, 0);
		if (direita) no.style.borderRightColor = direita;
		if (baixo) no.style.borderBottomColor = baixo;
	}
}

const centrada = (estilo: EstiloDaCelula): boolean =>
	estilo.horizontal !== undefined && estilo.horizontal !== 'left';

/** O que não cabe na altura da linha é cortado: linha que crescesse tiraria as outras do lugar. */
function escrever(no: HTMLElement, texto: string, estilo: EstiloDaCelula, altura: number): void {
	const linhaUnica = texto.replace(/\s*\n\s*/g, ' ').slice(0, 400);
	const cabe = (estilo.tamanho ?? 13) * 1.31 < altura;
	if (!estilo.quebra && cabe) return void (no.textContent = linhaUnica);
	const miolo = criar('div', '', estilo.quebra ? texto : linhaUnica);
	miolo.style.maxHeight = `${altura - 1}px`;
	no.append(miolo);
}

function prender(no: HTMLElement, lado: number): void {
	no.classList.add('presa');
	no.style.setProperty('--lado', `${lado}px`);
}

function pintar(no: HTMLElement, estilo: EstiloDaCelula, corDoFormato?: string): void {
	const { style } = no;
	if (estilo.fundo) style.backgroundColor = estilo.fundo;
	const cor = corDoFormato ?? estilo.cor;
	if (cor) style.color = cor;
	if (estilo.fonte) style.fontFamily = pilhaDeFontes(estilo.fonte);
	if (estilo.tamanho) style.fontSize = `${estilo.tamanho}px`;
	if (estilo.negrito) style.fontWeight = '700';
	if (estilo.italico) style.fontStyle = 'italic';
	const riscos = [estilo.sublinhado && 'underline', estilo.riscado && 'line-through'].filter(Boolean);
	if (riscos.length) style.textDecoration = riscos.join(' ');
	if (estilo.horizontal) style.textAlign = estilo.horizontal;
	if (estilo.vertical) style.verticalAlign = estilo.vertical;
}
