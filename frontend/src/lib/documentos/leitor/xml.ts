/**
 * Leitor de XML em pedaços, sem árvore na memória: serve à planilha de um milhão de linhas, que só
 * precisa do começo. Roda no worker, onde não há `DOMParser`. `<!DOCTYPE` é recusado: nenhum
 * arquivo do Office usa, e é por ele que entram as entidades que se multiplicam.
 */

import { SemPrevia } from './recusa';

export interface VisitaDoXml {
	/** `nome` sem prefixo (`w:p` → `p`, `w`); `atributos` é o texto cru, para `atributo()`. */
	abre?: (nome: string, atributos: string, prefixo: string) => void;
	fecha?: (nome: string) => void;
	texto?: (texto: string) => void;
}

/** Nenhuma marca ou texto do Office chega perto disto. */
const MAIOR_TRECHO = 2_000_000;

const ENTIDADES = new Map([['lt', '<'], ['gt', '>'], ['amp', '&'], ['quot', '"'], ['apos', "'"]]);

export function decodificar(texto: string): string {
	if (!texto.includes('&')) return texto;
	return texto.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (inteira, nome: string) => {
		if (nome[0] !== '#') return ENTIDADES.get(nome) ?? inteira;
		const codigo = /^#x/i.test(nome) ? parseInt(nome.slice(2), 16) : Number(nome.slice(1));
		return codigo <= 0x10ffff ? String.fromCodePoint(codigo) : '';
	});
}

const semPrefixo = (nome: string): string => nome.slice(nome.indexOf(':') + 1);

/** Uma planilha pede os mesmos poucos atributos centenas de milhares de vezes. */
const BUSCAS = new Map<string, RegExp>();

function buscaDe(nome: string): RegExp {
	let busca = BUSCAS.get(nome);
	if (!busca) {
		busca = new RegExp(`(?:^|\\s)${nome}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`);
		BUSCAS.set(nome, busca);
	}
	return busca;
}

/** `atributo('r="A1" s="3"', 's')` → `'3'`. O nome pode ser um trecho de expressão regular. */
export function atributo(atributos: string, nome: string): string | null {
	const achado = buscaDe(nome).exec(atributos);
	return achado ? decodificar(achado[1] ?? achado[2]) : null;
}

/** Onde a marca acaba: o `>` fora das aspas de um atributo. */
function fimDaMarca(texto: string, de: number): number {
	let aspas = '';
	for (let i = de; i < texto.length; i++) {
		const letra = texto[i];
		if (aspas) {
			if (letra === aspas) aspas = '';
		} else if (letra === '>') return i;
		else if (letra === '"' || letra === "'") aspas = letra;
	}
	return -1;
}

export class LeitorDeXml {
	readonly #visita: VisitaDoXml;
	#resto = '';

	constructor(visita: VisitaDoXml) {
		this.#visita = visita;
	}

	/** Os pedaços podem cortar uma marca ao meio: o que sobra espera o próximo. */
	escrever(pedaco: string): void {
		const texto = this.#resto + pedaco;
		let i = 0;
		for (;;) {
			const proximo = this.#trecho(texto, i);
			if (proximo < 0) break;
			i = proximo;
		}
		this.#resto = texto.slice(i);
		if (this.#resto.length > MAIOR_TRECHO) throw new SemPrevia('grande', 'trecho do XML');
	}

	/** Lê um texto ou uma marca a partir de `i`; devolve onde parou, ou -1 se faltar pedaço. */
	#trecho(texto: string, i: number): number {
		const marca = texto.indexOf('<', i);
		if (marca < 0) return -1;
		if (marca > i) {
			this.#visita.texto?.(decodificar(texto.slice(i, marca)));
			return marca;
		}
		if (texto.length - i < 9) return this.#curto(texto, i);
		if (texto.startsWith('<!--', i)) return this.#ate(texto, i, '-->');
		if (texto.startsWith('<![CDATA[', i)) return this.#cdata(texto, i);
		if (texto[i + 1] === '?') return this.#ate(texto, i, '?>');
		if (texto[i + 1] === '!') throw new SemPrevia('corrompido', 'XML com DOCTYPE');
		return this.#marca(texto, i);
	}

	/** Marca de poucas letras no fim do pedaço: só vale se já estiver inteira. */
	#curto(texto: string, i: number): number {
		return /^<[!?]/.test(texto.slice(i, i + 2)) || texto.length - i < 2 ? -1 : this.#marca(texto, i);
	}

	#ate(texto: string, i: number, fim: string): number {
		const onde = texto.indexOf(fim, i);
		return onde < 0 ? -1 : onde + fim.length;
	}

	#cdata(texto: string, i: number): number {
		const fim = texto.indexOf(']]>', i);
		if (fim < 0) return -1;
		this.#visita.texto?.(texto.slice(i + 9, fim));
		return fim + 3;
	}

	#marca(texto: string, i: number): number {
		const fim = fimDaMarca(texto, i + 1);
		if (fim < 0) return -1;
		if (texto[i + 1] === '/') {
			this.#visita.fecha?.(semPrefixo(texto.slice(i + 2, fim).trim()));
			return fim + 1;
		}
		const vazia = texto[fim - 1] === '/';
		const miolo = texto.slice(i + 1, vazia ? fim - 1 : fim);
		const corte = miolo.search(/\s/);
		const inteiro = corte < 0 ? miolo : miolo.slice(0, corte);
		const nome = semPrefixo(inteiro);
		const prefixo = inteiro.slice(0, Math.max(0, inteiro.length - nome.length - 1));
		this.#visita.abre?.(nome, corte < 0 ? '' : miolo.slice(corte), prefixo);
		if (vazia) this.#visita.fecha?.(nome);
		return fim + 1;
	}
}

/** Lê um XML inteiro que já está na memória. */
export function lerXml(xml: string, visita: VisitaDoXml): void {
	new LeitorDeXml(visita).escrever(xml);
}

/** O texto de um XML do Office. Eles são UTF-8; qualquer outra codificação não abre. */
export function textoDoXml(bytes: Uint8Array): string {
	const texto = new TextDecoder().decode(bytes);
	if (texto.includes('\0')) throw new SemPrevia('corrompido', 'XML fora de UTF-8');
	return texto;
}
