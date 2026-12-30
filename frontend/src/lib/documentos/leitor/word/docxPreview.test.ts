/**
 * O que a docx-preview usa do navegador, tirado do código dela. No worker não há DOM: cada nome aqui
 * foi conferido contra `NoXml` (leitura) ou `Peca` (desenho). Se uma versão nova usar outro, este
 * teste falha antes de um documento falhar.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { defaultOptions } from 'docx-preview';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { NoXml } from './arvoreXml';
import { porNoWorker } from './desenharWord';
import { Peca } from './pecas';
import { envolverLeitura } from './semDerrubar';

const lista = (nomes: string): string[] => nomes.trim().split(/\s+/);

/** Em cima de um nó de XML. */
const LEITURA = lista(
	'attributes childNodes firstChild firstElementChild getElementsByTagName localName lookupNamespaceURI namespaceURI nodeName nodeType textContent'
);
/** Em cima de um elemento que ela acabou de criar. */
const DESENHO = lista('appendChild classList colSpan id rowSpan setAttribute src style');
/**
 * Só em caminhos desligados: marcas de tabulação (`experimental`), comentários, HTML embutido, medida
 * de VML no quadro seguinte, gravação, e o `h` e o `renderAsync` dela, que não são chamados.
 */
const DESLIGADO = lista(
	`body closest createComment createDocumentFragment createElement createElementNS createRange
	createTextNode getBBox getBoundingClientRect innerHTML offsetWidth querySelectorAll removeChild
	serializeToString setEnd setEndAfter setEndBefore setStart srcdoc wordSpacing`
);
/** Nomes do DOM que ela dá a objetos dela, a valores de CSS ou a coisas do próprio JavaScript. */
const DELA = lista(
	`ELEMENT_NODE add align all assign async borderColor bottom children className color colorScheme
	columnCount columnGap columnRule columns contentType display elements files fill filter font fontSize
	forEach height href item left length load marginBottom marginLeft marginTop max min minHeight name
	offset onerror options paddingBottom paddingLeft paddingRight paddingTop pageBreakBefore
	parseFromString position replace right rootElement span start tagName target text textDecoration
	textDecorationStyle textIndent title toString top transform type value verticalAlign width
	writingMode x y`
);
/** Os que `porNoWorker` põe ou que o worker já tem; os outros só em caminhos desligados. */
const GLOBAIS = lista(
	`Blob DOMParser FileReader Node URL console requestAnimationFrame
	Highlight Range XMLSerializer document getComputedStyle setTimeout length parent top`
);

const { resolve } = createRequire(import.meta.url);
const ler = (arquivo: string): string => readFileSync(arquivo, 'utf8');
const DO_DOM =
	/^(?:Node|Element|SVGElement|SVGGraphicsElement|MathMLElement|Document|DocumentFragment|Attr|NamedNodeMap|NodeList(?:Of)?|HTMLCollectionBase|CharacterData|Text|Comment|ParentNode|NonDocumentTypeChildNode|ChildNode|DOMTokenList|Range|CSSStyleDeclaration|HTML\w*Element|ElementCSSInlineStyle|GlobalEventHandlers|EventTarget|XMLSerializer|DOMParser)$/;

function nomesDoNavegador(): { membros: Set<string>; globais: Set<string> } {
	const [membros, globais] = [new Set<string>(), new Set<string>()];
	const dom = ts.createSourceFile('dom.ts', ler(resolve('typescript/lib/lib.dom.d.ts')), 99);
	for (const no of dom.statements) {
		if (ts.isInterfaceDeclaration(no) && DO_DOM.test(no.name.text)) {
			for (const { name } of no.members) if (name && ts.isIdentifier(name)) membros.add(name.text);
		} else if (ts.isVariableStatement(no)) {
			for (const { name } of no.declarationList.declarations) if (ts.isIdentifier(name)) globais.add(name.text);
		} else if (ts.isFunctionDeclaration(no) && no.name) globais.add(no.name.text);
	}
	return { membros, globais };
}

function usadosPelaBiblioteca(): { membros: Set<string>; globais: Set<string> } {
	const doDom = nomesDoNavegador();
	const usados = { membros: new Set<string>(), globais: new Set<string>() };
	const caminho = resolve('docx-preview').replace(/docx-preview[^/\\]*$/, 'docx-preview.mjs');
	const visitar = (no: ts.Node): void => {
		if (ts.isPropertyAccessExpression(no)) {
			const dele = no.expression.kind !== ts.SyntaxKind.ThisKeyword;
			if (dele && doDom.membros.has(no.name.text)) usados.membros.add(no.name.text);
			return visitar(no.expression);
		}
		const chave = ts.isIdentifier(no) && ts.isPropertyAssignment(no.parent) && no.parent.name === no;
		if (ts.isIdentifier(no) && !chave && doDom.globais.has(no.text)) usados.globais.add(no.text);
		ts.forEachChild(no, visitar);
	};
	visitar(ts.createSourceFile('x.js', ler(caminho), 99, true, ts.ScriptKind.JS));
	return usados;
}

describe('docx-preview', () => {
	const { membros, globais } = usadosPelaBiblioteca();
	const semListar = (usados: Set<string>, conhecidos: string[]): string[] =>
		[...usados].filter((nome) => !conhecidos.includes(nome)).sort();

	it('não usa do DOM nada além do que foi conferido', () => {
		expect(membros.size).toBeGreaterThan(40);
		expect(semListar(membros, [...LEITURA, ...DESENHO, ...DESLIGADO, ...DELA])).toEqual([]);
		expect(semListar(globais, GLOBAIS)).toEqual([]);
	});

	it('o que ela usa na leitura e no desenho existe nas nossas classes', () => {
		const no = new NoXml(1, 'p');
		const peca = new Peca('p');
		expect(LEITURA.filter((nome) => !(nome in no))).toEqual([]);
		expect(DESENHO.filter((nome) => !(nome in peca))).toEqual([]);
	});

	it('os caminhos desligados continuam desligados por opção', () => {
		expect(defaultOptions).toMatchObject({ experimental: false, renderComments: false });
		expect(defaultOptions).toHaveProperty('renderAltChunks');
	});

	it('os métodos dela que envolvemos continuam existindo', async () => {
		porNoWorker();
		await expect(envolverLeitura()).resolves.toBeUndefined();
	});
});
