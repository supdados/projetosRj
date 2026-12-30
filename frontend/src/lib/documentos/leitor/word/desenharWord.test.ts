/** A docx-preview de verdade, com o DOM de mentira do worker. */
import { describe, expect, it } from 'vitest';
import { LETRAS_DO_DESENHO } from '../limites';
import { montarPacote } from '../montarPacote';
import { lerArvore } from './arvoreXml';
import { desenharWord } from './desenharWord';
import type { PecaDoDesenho } from './pecas';
import { prepararWord } from './prepararWord';

const TIPO = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const NS = `xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="${TIPO}"`;
const paragrafo = (texto: string, antes = ''): string => `<w:p>${antes}<w:r><w:t>${texto}</w:t></w:r></w:p>`;
const QUEBRA = '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
const PAPEL = '<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:bottom="1440" w:left="1440" w:right="1440" w:header="720" w:footer="720"/>';

function docx(corpo: string, partes: Record<string, string> = {}, relacoes = ''): Uint8Array {
	const arquivos: Record<string, string> = {
		'[Content_Types].xml': '<Types><Default Extension="xml" ContentType="application/xml"/></Types>',
		'_rels/.rels': `<Relationships><Relationship Id="d" Type="${TIPO}/officeDocument" Target="word/document.xml"/></Relationships>`,
		'word/document.xml': `<?xml version="1.0"?><w:document ${NS}><w:body>${corpo}</w:body></w:document>`,
		'word/_rels/document.xml.rels': `<Relationships>${relacoes}</Relationships>`,
		...partes
	};
	return montarPacote(new Map(Object.entries(arquivos).map(([n, c]) => [n, new TextEncoder().encode(c)])));
}
const desenhar = async (bytes: Uint8Array) => desenharWord(await prepararWord(bytes));
const texto = (no: PecaDoDesenho | string): string =>
	typeof no === 'string' ? no : no.filhos.map(texto).join('');
const secoes = (capa: PecaDoDesenho): PecaDoDesenho[] =>
	capa.filhos.filter((no): no is PecaDoDesenho => typeof no !== 'string' && no.nome === 'section');

it('desenha páginas, texto e estilo, sem DOM', async () => {
	const { capa, css } = await desenhar(
		docx(`${paragrafo('Olá &amp; tchau')}${QUEBRA}${paragrafo('Fim')}<w:sectPr>${PAPEL}</w:sectPr>`)
	);
	expect(secoes(capa)).toHaveLength(2);
	expect(texto(capa)).toBe('Olá & tchauFim');
	expect(secoes(capa)[0].estilo).toMatchObject({ width: '595.30pt', minHeight: '841.90pt' });
	expect(css.join('')).toContain('.docx');
});

describe('documento feito para travar', () => {
	const muitos = paragrafo('x').repeat(1000);
	const relacao = (id: string, tipo: string): string =>
		`<Relationship Id="${id}" Type="${TIPO}/${tipo}" Target="${tipo}.xml"/>`;

	it('cabeçalho comprido repetido em milhares de páginas é recusado', async () => {
		const corpo = `${QUEBRA.repeat(3000)}<w:sectPr><w:headerReference w:type="default" r:id="h"/>${PAPEL}</w:sectPr>`;
		const bytes = docx(corpo, { 'word/header.xml': `<w:hdr ${NS}>${muitos}</w:hdr>` }, relacao('h', 'header'));
		await expect(desenhar(bytes)).rejects.toMatchObject({ motivo: 'grande' });
	});

	it('nota comprida citada milhares de vezes também', async () => {
		const citacao = '<w:p><w:r><w:footnoteReference w:id="2"/></w:r></w:p>';
		const notas = `<w:footnotes ${NS}><w:footnote w:id="2">${muitos}</w:footnote></w:footnotes>`;
		const bytes = docx(
			`${citacao.repeat(3000)}<w:sectPr>${PAPEL}</w:sectPr>`,
			{ 'word/footnotes.xml': notas },
			relacao('f', 'footnotes')
		);
		await expect(desenhar(bytes)).rejects.toMatchObject({ motivo: 'grande' });
	});
});

it('cada letra conta uma vez, e o limite é o que diz', async () => {
	const comLetras = (quantas: number) => desenhar(docx(paragrafo('x'.repeat(quantas))));
	await expect(comLetras(LETRAS_DO_DESENHO - 10)).resolves.toBeDefined();
	await expect(comLetras(LETRAS_DO_DESENHO + 10)).rejects.toMatchObject({ motivo: 'grande' });
});

describe('lerArvore', () => {
	it('resolve prefixos, atributos e texto como o DOMParser', () => {
		const raiz = lerArvore('<a:x xmlns:a="urn:a" xmlns="urn:b"><y a:z="1 &lt; 2"> t </y></a:x>').firstElementChild!;
		const y = raiz.firstElementChild!;
		expect([raiz.localName, raiz.namespaceURI, y.namespaceURI, y.textContent]).toEqual(['x', 'urn:a', 'urn:b', ' t ']);
		expect([y.lookupNamespaceURI('a'), y.lookupNamespaceURI(null), y.lookupNamespaceURI('constructor')]).toEqual(['urn:a', 'urn:b', null]);
		expect(y.attributes.item(0)).toMatchObject({ localName: 'z', value: '1 < 2' });
	});
	it.each(['<a><b></a></b>', '<a>', '<a></a></a>'])('XML quebrado: %s', (xml) => {
		expect(() => lerArvore(xml)).toThrow(expect.objectContaining({ motivo: 'corrompido' }));
	});
});
