/**
 * O pedaço de DOM que a docx-preview usa para ler XML. No worker não existe `DOMParser`, e é lá que
 * ela precisa rodar: na página, um documento feito para isso a deixaria parada.
 */

import { SemPrevia } from '../recusa';
import { decodificar, lerXml } from '../xml';

const ELEMENTO = 1;
const TEXTO = 3;

/** Lista com o `item()` das listas do DOM. */
class Lista<T> extends Array<T> {
	item(i: number): T | null {
		return this[i] ?? null;
	}
}

interface AtributoXml {
	localName: string;
	name: string;
	value: string;
}

export class NoXml {
	readonly childNodes = new Lista<NoXml>();
	attributes = new Lista<AtributoXml>();

	constructor(
		readonly nodeType: number,
		readonly localName: string,
		readonly namespaceURI: string | null = null,
		private readonly valor = ''
	) {}

	get nodeName(): string {
		return this.localName;
	}
	get firstChild(): NoXml | null {
		return this.childNodes[0] ?? null;
	}
	get firstElementChild(): NoXml | null {
		return this.childNodes.find((no) => no.nodeType === ELEMENTO) ?? null;
	}
	get textContent(): string {
		return this.nodeType === TEXTO ? this.valor : this.childNodes.map((no) => no.textContent).join('');
	}
	/** Só para `parsererror`: aqui, XML quebrado já levantou erro. */
	getElementsByTagName(): NoXml[] {
		return [];
	}
}

type Prefixos = Record<string, string>;

function lerAtributos(texto: string): { atributos: Lista<AtributoXml>; novos: Prefixos | null } {
	const atributos = new Lista<AtributoXml>();
	let novos: Prefixos | null = null;
	for (const [, name, aspas, apostrofos] of texto.matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
		const value = decodificar(aspas ?? apostrofos);
		if (name === 'xmlns' || name.startsWith('xmlns:')) (novos ??= {})[name.slice(6)] = value;
		atributos.push({ name, localName: name.slice(name.indexOf(':') + 1), value });
	}
	return { atributos, novos };
}

/** `lerArvore('<w:p xmlns:w="…"/>').firstElementChild?.localName` → `'p'` */
export function lerArvore(xml: string): NoXml {
	const documento = new NoXml(9, '#document');
	const abertos: { no: NoXml; prefixos: Prefixos }[] = [{ no: documento, prefixos: {} }];
	lerXml(xml, {
		abre: (nome, texto, prefixo) => {
			const pai = abertos[abertos.length - 1];
			const { atributos, novos } = lerAtributos(texto);
			const prefixos = novos ? { ...pai.prefixos, ...novos } : pai.prefixos;
			const no = new NoXml(ELEMENTO, nome, prefixos[prefixo] ?? null);
			no.attributes = atributos;
			pai.no.childNodes.push(no);
			abertos.push({ no, prefixos });
		},
		fecha: (nome) => {
			if (abertos.pop()?.no.localName !== nome) throw new SemPrevia('corrompido', `</${nome}>`);
		},
		texto: (texto) => {
			abertos[abertos.length - 1].no.childNodes.push(new NoXml(TEXTO, '#text', null, texto));
		}
	});
	if (abertos.length !== 1) throw new SemPrevia('corrompido', 'XML cortado');
	return documento;
}
