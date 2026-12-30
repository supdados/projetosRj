/**
 * O pedaço de DOM que a docx-preview usa para ler XML. No worker não existe `DOMParser`, e é lá que
 * ela precisa rodar: na página, um documento feito para isso a deixaria parada.
 *
 * O que ela usa do DOM está listado em `docxPreview.test.ts`, que falha se a lista crescer.
 */

import { SemPrevia } from '../recusa';
import { decodificar, lerXml } from '../xml';
import { pulados } from './pulados';
import { trocarForma } from './vml';

const ELEMENTO = 1;
const TEXTO = 3;
const VML = 'urn:schemas-microsoft-com:vml';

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

/** Sem protótipo: um prefixo chamado `constructor` não acha o que não foi declarado. */
type Prefixos = Record<string, string>;
const semNada = (): Prefixos => Object.create(null) as Prefixos;

export class NoXml {
	readonly childNodes = new Lista<NoXml>();
	attributes = new Lista<AtributoXml>();

	constructor(
		readonly nodeType: number,
		readonly localName: string,
		readonly namespaceURI: string | null = null,
		private readonly valor = '',
		private readonly prefixos: Prefixos = semNada()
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
	lookupNamespaceURI(prefixo: string | null): string | null {
		return this.prefixos[prefixo ?? ''] ?? null;
	}
	/** Só para `parsererror`: aqui, XML quebrado já levantou erro. */
	getElementsByTagName(): NoXml[] {
		return [];
	}

	// Daqui para baixo, só para o nosso código.
	elementos(): NoXml[] {
		return this.childNodes.filter((no) => no.nodeType === ELEMENTO);
	}
	atributo(nome: string): string | null {
		return this.attributes.find((a) => a.localName === nome)?.value ?? null;
	}
	porAtributo(nome: string, value: string): void {
		const atual = this.attributes.find((a) => a.localName === nome);
		if (atual) atual.value = value;
		else this.attributes.push({ localName: nome, name: nome, value });
	}
	/** Nó vazio com outro nome, no mesmo vocabulário. */
	criarIgual(nome: string): NoXml {
		return new NoXml(ELEMENTO, nome, this.namespaceURI, '', this.prefixos);
	}
}

/**
 * Caixas que a biblioteca não abre em todo lugar, e aí perde o que há dentro: controle de conteúdo,
 * campo simples, marcação XML, trecho movido na revisão. O conteúdo passa para quem as contém.
 */
const TRANSPARENTES = new Set(['sdt', 'sdtContent', 'fldSimple', 'customXml', 'moveTo']);
/** `moveFrom`: de onde o trecho saiu; como o que foi apagado, não aparece. */
const FORA = new Set(['Choice', 'sdtPr', 'sdtEndPr', 'customXmlPr', 'moveFrom']);

function lerAtributos(texto: string): { atributos: Lista<AtributoXml>; novos: Prefixos | null } {
	const atributos = new Lista<AtributoXml>();
	let novos: Prefixos | null = null;
	for (const [, name, aspas, apostrofos] of texto.matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
		const value = decodificar(aspas ?? apostrofos);
		if (name === 'xmlns' || name.startsWith('xmlns:')) (novos ??= semNada())[name.slice(6)] = value;
		atributos.push({ name, localName: name.slice(name.indexOf(':') + 1), value });
	}
	return { atributos, novos };
}

/**
 * Em `AlternateContent`, vale a reserva (`Fallback`): a biblioteca não desenha nenhuma das formas
 * novas, que ficam em `Choice`. Sem reserva, o trecho falta mesmo.
 */
function reservaDe(no: NoXml): NoXml[] {
	const reserva = no.childNodes.find((filho) => filho.localName === 'Fallback');
	if (!reserva) pulados.quantos += 1;
	return reserva?.childNodes ?? [];
}

/** Objeto de outro programa (uma planilha colada): dele, só a imagem, que a biblioteca lê em `pict`. */
function comoFigura(objeto: NoXml): NoXml {
	const figura = objeto.criarIgual('pict');
	figura.childNodes.push(...objeto.childNodes);
	return figura;
}

/** O que um elemento já fechado deixa no lugar dele. */
function noLugarDe(no: NoXml, pai: NoXml): NoXml[] {
	if (FORA.has(no.localName)) return [];
	if (TRANSPARENTES.has(no.localName)) return no.childNodes;
	if (no.localName === 'AlternateContent') return reservaDe(no);
	if (no.localName === 'object') return [comoFigura(no)];
	// As formas de um grupo se medem pela régua dele: quem as acerta é o grupo de fora, no fim.
	const noGrupo = pai.namespaceURI === VML && pai.localName === 'group';
	return no.namespaceURI === VML && !noGrupo ? trocarForma(no) : [no];
}

/** `lerArvore('<w:p xmlns:w="…"/>').firstElementChild?.localName` → `'p'` */
export function lerArvore(xml: string): NoXml {
	const documento = new NoXml(9, '#document');
	const abertos: { no: NoXml; prefixos: Prefixos }[] = [{ no: documento, prefixos: semNada() }];
	lerXml(xml, {
		abre: (nome, texto, prefixo) => {
			const pai = abertos[abertos.length - 1];
			const { atributos, novos } = lerAtributos(texto);
			const prefixos = novos ? Object.assign(semNada(), pai.prefixos, novos) : pai.prefixos;
			const no = new NoXml(ELEMENTO, nome, prefixos[prefixo] ?? null, '', prefixos);
			no.attributes = atributos;
			abertos.push({ no, prefixos });
		},
		fecha: (nome) => {
			const no = abertos.pop()?.no;
			if (no?.localName !== nome || abertos.length === 0) throw new SemPrevia('corrompido', `</${nome}>`);
			const pai = abertos[abertos.length - 1].no;
			for (const filho of noLugarDe(no, pai)) pai.childNodes.push(filho);
		},
		texto: (texto) => {
			abertos[abertos.length - 1].no.childNodes.push(new NoXml(TEXTO, '#text', null, texto));
		}
	});
	if (abertos.length !== 1) throw new SemPrevia('corrompido', 'XML cortado');
	return documento;
}
