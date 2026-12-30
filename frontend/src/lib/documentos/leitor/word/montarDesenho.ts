/**
 * O desenho em dados → elementos novos, feitos só com o que está nas listas daqui: nem elemento, nem
 * atributo, nem CSS fora delas entra na página. Monta em fatias curtas, devolvendo a vez entre elas:
 * a página continua respondendo por maior que seja o documento.
 */

import { CONFERENCIAS_DE_ESTILO } from '../limites';
import { SemPrevia } from '../recusa';
import type { DesenhoEmDados } from './desenharWord';
import { enderecoSeguro } from './endereco';
import { acertarSeletor, estiloSeguro } from './estilo';
import type { PecaDoDesenho } from './pecas';
import { trocarSimbolos } from './simbolos';

const HTML = 'http://www.w3.org/1999/xhtml';
const SVG = 'http://www.w3.org/2000/svg';
const MATH = 'http://www.w3.org/1998/Math/MathML';
const FATIA_MS = 10;

const lista = (nomes: string): Set<string> => new Set(nomes.split(' '));

const ELEMENTOS: Record<string, Set<string>> = {
	[HTML]: lista(
		'section article header footer div p span a table colgroup col thead tbody tfoot tr td th img br ol ul li sup sub b i u s ins del'
	),
	[SVG]: lista('svg g rect line ellipse circle path polyline polygon text foreignObject image'),
	[MATH]: lista(
		'math mrow mi mn mo ms mtext msub msup msubsup mfrac msqrt mroot munder mover munderover mtable mtr mtd mstyle mpadded'
	)
};
const ATRIBUTOS = lista(
	'class lang dir colspan rowspan id d x y x1 y1 x2 y2 cx cy r rx ry points width height viewBox fill stroke stroke-width transform'
);
const MAIOR_ATRIBUTO = 20_000;

/** `imagem:N` em base64, dentro do endereço que a biblioteca fez para a ficha. */
const FICHA = /data:[^,"')]*;base64,(aW1hZ2VtO[a-z0-9+/=]+)/gi;

export interface DesenhoMontado {
	css: string;
	/** `div.docx-wrapper` com uma `section` por página. */
	corpo: HTMLElement;
	/** Quantas peças a página recebeu. */
	pecas: number;
}

const devolverAVez = (): Promise<void> => new Promise((pronto) => setTimeout(pronto));

function emDataUrl({ mime, bytes }: DesenhoEmDados['imagens'][number]): Promise<string> {
	return new Promise((pronto, falhou) => {
		const leitor = new FileReader();
		leitor.onload = () => pronto(String(leitor.result));
		leitor.onerror = () => falhou(new SemPrevia('corrompido', 'imagem do Word'));
		leitor.readAsDataURL(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: mime }));
	});
}

/** Guarda o estilo já conferido: num documento, os mesmos poucos se repetem milhares de vezes. */
class Estilos {
	/** Fora da página: o CSS do arquivo é lido aqui sem buscar nada. */
	readonly #rascunho = document.implementation.createHTMLDocument('').createElement('i');
	readonly #conferidos = new Map<string, string>();

	conferir(estilo: NonNullable<PecaDoDesenho['estilo']>): string {
		const chave = typeof estilo === 'string' ? estilo : JSON.stringify(estilo);
		let conferido = this.#conferidos.get(chave);
		if (conferido === undefined) {
			this.#rascunho.removeAttribute('style');
			if (typeof estilo === 'string') this.#rascunho.style.cssText = estilo;
			else Object.assign(this.#rascunho.style, estilo);
			conferido = estiloSeguro(this.#rascunho.style.cssText);
			this.#conferidos.set(chave, conferido);
		}
		return conferido;
	}
}

class Montagem {
	readonly #imagens: string[];
	readonly #sinal: AbortSignal | undefined;
	readonly #estilos = new Estilos();
	readonly classes = new Set<string>();
	pecas = 0;
	#desde = performance.now();

	constructor(imagens: string[], sinal?: AbortSignal) {
		this.#imagens = imagens;
		this.#sinal = sinal;
	}

	/** O endereço de verdade da imagem que a ficha representa. */
	readonly trocarFicha = (inteiro: string, ficha: string): string => {
		const numero = /^imagem:(\d+)$/.exec(atob(ficha))?.[1];
		return (numero && this.#imagens[Number(numero)]) || inteiro;
	};

	/** Percorre com uma pilha própria e para quando a fatia acaba. */
	async montar(raiz: PecaDoDesenho): Promise<HTMLElement> {
		const inicio = document.createElement('div');
		const pilha: { peca: PecaDoDesenho | string; pai: Element }[] = [{ peca: raiz, pai: inicio }];
		for (let item = pilha.pop(); item; item = pilha.pop()) {
			const { peca, pai } = item;
			if (typeof peca === 'string') pai.append(trocarSimbolos(peca));
			else {
				const novo = this.#criar(peca);
				if (!novo) continue;
				pai.append(novo);
				for (let i = peca.filhos.length - 1; i >= 0; i--) pilha.push({ peca: peca.filhos[i], pai: novo });
			}
			await this.respirar();
		}
		return inicio.firstElementChild as HTMLElement;
	}

	async respirar(): Promise<void> {
		if (performance.now() - this.#desde < FATIA_MS) return;
		await devolverAVez();
		this.#sinal?.throwIfAborted();
		this.#desde = performance.now();
	}

	#criar({ nome, ns = HTML, estilo, atributos = {} }: PecaDoDesenho): Element | null {
		if (!ELEMENTOS[ns]?.has(nome)) return null;
		const novo = document.createElementNS(ns, nome);
		if (nome === 'img' && !this.#porImagem(novo, 'src', atributos.src)) return null;
		if (nome === 'image' && !this.#porImagem(novo, 'href', atributos.href)) return null;
		for (const [atributo, valor] of Object.entries(atributos)) {
			if (!ATRIBUTOS.has(atributo) || valor.length > MAIOR_ATRIBUTO || /url\s*\(/i.test(valor)) continue;
			novo.setAttribute(atributo, valor);
		}
		novo.classList.forEach((classe) => this.classes.add(classe));
		const conferido = estilo && this.#estilos.conferir(estilo);
		if (conferido) novo.setAttribute('style', conferido);
		if (nome === 'a') porLink(novo, atributos.href ?? '');
		this.pecas += 1;
		return novo;
	}

	/** Imagem comum (`src`) ou de forma antiga, em SVG (`href`); só as que vieram no arquivo. */
	#porImagem(novo: Element, onde: 'src' | 'href', valor = ''): boolean {
		const endereco = valor.replace(FICHA, this.trocarFicha);
		if (!this.#imagens.includes(endereco)) return false;
		novo.setAttribute(onde, endereco);
		if (onde === 'src') novo.setAttribute('alt', '');
		return true;
	}
}

function porLink(novo: Element, destino: string): void {
	if (destino.startsWith('#')) {
		novo.setAttribute('data-ancora', destino.slice(1));
		novo.setAttribute('role', 'link');
		novo.setAttribute('tabindex', '0');
		return;
	}
	const seguro = enderecoSeguro(destino);
	if (!seguro) return;
	novo.setAttribute('href', seguro);
	novo.setAttribute('title', seguro);
	novo.setAttribute('target', '_blank');
	novo.setAttribute('rel', 'noopener noreferrer nofollow');
}

const semEscape = (classe: string): string => classe.replace(/\\([^0-9a-f])/gi, '$1');

/** Regra de um estilo que o documento traz e não usa só daria trabalho ao navegador. */
function usada(seletor: string, classes: ReadonlySet<string>): boolean {
	return seletor.split(',').some((parte) =>
		[...parte.matchAll(/\.(docx[_-][^\s.,:>#[]+)/g)].every(([, classe]) => classes.has(semEscape(classe)))
	);
}
/** Regras de uma folha de estilos do documento, refeitas com as declarações permitidas. */
function regrasSeguras(css: string, classes: ReadonlySet<string>): string[] {
	const folha = new CSSStyleSheet();
	folha.replaceSync(css);
	return [...folha.cssRules]
		.filter((regra): regra is CSSStyleRule => regra instanceof CSSStyleRule)
		.filter((regra) => !/:host|::slotted|::part/i.test(regra.selectorText))
		.filter((regra) => usada(regra.selectorText, classes))
		.map((regra) => `${acertarSeletor(regra.selectorText)}{${estiloSeguro(regra.style.cssText)}}`);
}

/** `await montarDesenho(desenho, sinal)`; cancelar o sinal interrompe na próxima fatia. */
export async function montarDesenho(
	{ capa, css, imagens }: DesenhoEmDados,
	sinal?: AbortSignal
): Promise<DesenhoMontado> {
	const montagem = new Montagem(await Promise.all(imagens.map(emDataUrl)), sinal);
	const corpo = await montagem.montar(capa);
	const regras: string[] = [];
	for (const folha of css) {
		await montagem.respirar();
		regras.push(...regrasSeguras(folha.replace(FICHA, montagem.trocarFicha), montagem.classes));
	}
	if (regras.length * montagem.pecas > CONFERENCIAS_DE_ESTILO) {
		throw new SemPrevia('grande', 'estilos × peças');
	}
	return { css: regras.join('\n'), corpo, pecas: montagem.pecas };
}
