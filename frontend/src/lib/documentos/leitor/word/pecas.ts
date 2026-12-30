/**
 * O desenho de um Word como dados, sem DOM: é o que o worker manda para a página. A docx-preview
 * pensa que está criando elementos; cada um que ela cria é contado, e no limite o desenho para.
 */

import type { HElement } from 'docx-preview';
import { LETRAS_DO_DESENHO, PECAS_DO_DESENHO } from '../limites';
import { SemPrevia } from '../recusa';

export interface PecaDoDesenho {
	nome: string;
	/** Vazio no HTML. */
	ns?: string;
	/** Texto de CSS ou pares propriedade → valor. */
	estilo?: string | Record<string, string>;
	atributos?: Record<string, string>;
	filhos: (PecaDoDesenho | string)[];
}

const HTML = 'http://www.w3.org/1999/xhtml';
const TEXTO = '#text';
/** Propriedades que a biblioteca põe direto no elemento, e o atributo de cada uma. */
const PROPRIEDADES: Record<string, string> = {
	id: 'id', lang: 'lang', href: 'href', src: 'src', colSpan: 'colspan', rowSpan: 'rowspan'
};

export class Bancada {
	#pecas = 0;
	#letras = 0;

	/** O `h` da biblioteca. Texto também vira peça: é assim que ela não procura `document`. */
	readonly h = (pedido: HElement | Peca | string): Peca => {
		if (typeof pedido === 'string') return this.#texto(pedido);
		if (pedido instanceof Peca) return pedido;
		// Hífen que não quebra; a biblioteca faz dele o contrário, um lugar para quebrar.
		if (pedido.tagName === 'wbr') return this.#texto('\u2011');
		if (++this.#pecas > PECAS_DO_DESENHO) throw new SemPrevia('grande', 'peças do desenho');
		const { ns, tagName, className, style, children, ...propriedades } = pedido;
		const peca = new Peca(tagName, ns);
		if (className) peca.setAttribute('class', className);
		if (typeof style === 'string') peca.textoDoEstilo = style;
		else if (style) Object.assign(peca.style, style);
		for (const [nome, valor] of Object.entries(propriedades)) {
			if (valor !== undefined && nome in PROPRIEDADES) peca.setAttribute(PROPRIEDADES[nome], valor);
		}
		if (tagName === 'style') {
			// CSS não é texto na tela: o tamanho dele tem limite próprio (`LETRAS_DO_CSS`).
			for (const css of children ?? []) peca.appendChild(new Peca(TEXTO, undefined, String(css)));
		} else if (tagName !== '#comment') {
			for (const filho of children ?? []) {
				if (filho !== null) peca.appendChild(this.h(filho as HElement | string));
			}
		}
		return peca;
	};

	/** O que se repete a cada página também conta: é letra a mais para o navegador arrumar. */
	#texto(texto: string): Peca {
		this.#letras += texto.length;
		if (this.#letras > LETRAS_DO_DESENHO) throw new SemPrevia('grande', 'letras do desenho');
		return new Peca(TEXTO, undefined, texto);
	}
}

/** O que a biblioteca usa de um elemento depois de criá-lo. */
export class Peca {
	readonly style: Record<string, string> = {};
	textoDoEstilo = '';
	readonly #atributos: Record<string, string> = {};
	readonly #filhos: Peca[] = [];

	constructor(
		readonly nome: string,
		readonly ns?: string,
		private readonly texto = ''
	) {}

	readonly classList = {
		add: (classe: string): void => {
			this.setAttribute('class', `${this.#atributos.class ?? ''} ${classe}`.trim());
		}
	};
	setAttribute(nome: string, valor: unknown): void {
		if (valor !== null && valor !== undefined) this.#atributos[nome] = String(valor);
	}
	appendChild(filho: Peca): void {
		if (filho.nome === '#fragment') this.#filhos.push(...filho.#filhos);
		else this.#filhos.push(filho);
	}
	get colSpan(): number {
		return Number(this.#atributos.colspan ?? 1);
	}
	set colSpan(valor: number) {
		this.setAttribute('colspan', valor);
	}
	get rowSpan(): number {
		return Number(this.#atributos.rowspan ?? 1);
	}
	set rowSpan(valor: number) {
		this.setAttribute('rowspan', valor);
	}
	set src(valor: string | null) {
		this.setAttribute('src', valor);
	}
	set id(valor: string) {
		this.setAttribute('id', valor);
	}

	/** Dados simples, para atravessar do worker para a página. */
	emDados(): PecaDoDesenho {
		const temEstilo = Object.keys(this.style).length > 0;
		return {
			nome: this.nome,
			ns: this.ns === HTML ? undefined : this.ns,
			estilo: this.textoDoEstilo || (temEstilo ? { ...this.style } : undefined),
			atributos: this.#atributos,
			filhos: this.#filhos
				.filter((filho) => filho.nome !== '#comment')
				.map((filho) => (filho.nome === TEXTO ? filho.texto : filho.emDados()))
		};
	}
}
