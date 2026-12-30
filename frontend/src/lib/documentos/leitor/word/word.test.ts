import { describe, expect, it } from 'vitest';
import { montarPacote } from '../montarPacote';
import { Pacote } from '../pacote';
import { enderecoSeguro } from './endereco';
import { acertarSeletor, declaracoes, estiloSeguro } from './estilo';
import { gruposDeLinhas, quebras } from './paginar';
import { filtrarRelacoes, prepararWord } from './prepararWord';

const TIPO = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const relacao = (id: string, tipo: string, alvo: string, externa = false): string =>
	`<Relationship Id="${id}" Type="${TIPO}/${tipo}" Target="${alvo}"${externa ? ' TargetMode="External"' : ''}/>`;
const pacoteCom = (arquivos: Record<string, string>): Uint8Array =>
	montarPacote(new Map(Object.entries(arquivos).map(([n, c]) => [n, new TextEncoder().encode(c)])));

it.each([
	['https://www.example.com/a b', 'https://www.example.com/a%20b'],
	['mailto:ana@example.com', 'mailto:ana@example.com'],
	['javascript:alert(1)', null],
	[' java\nscript:alert(1)', null],
	['data:text/html,<script>', null],
	['file:///etc/passwd', null],
	['/logout', null]
])('enderecoSeguro(%j) → %j', (endereco, esperado) => {
	expect(enderecoSeguro(endereco)).toBe(esperado);
});

describe('estiloSeguro', () => {
	it('fica com a aparência e tira o que busca ou sai do lugar', () => {
		expect(
			estiloSeguro(
				'color: red; background: url("http://x.example.com/a.png"); position: fixed; behavior: x; font-family: "A; B"; position: relative'
			)
		).toBe('color:red;font-family:"A; B";position:relative');
	});
	it('variável só leva imagem embutida, e nada escondido em escape', () => {
		expect(estiloSeguro('--docx-a: url(data:image/png;base64,iVBOR=)')).toContain('--docx-a:');
		expect(estiloSeguro('--docx-a: url(http://x.example.com)')).toBe('');
		expect(estiloSeguro('--docx-a: \\75 rl(http://x.example.com)')).toBe('');
		expect(estiloSeguro('--outra: red')).toBe('');
	});
	it('marcador da fonte Symbol vira um que toda máquina tem', () => {
		expect(estiloSeguro('content: "\uf0b7\\9 "')).toBe('content:"•\\9 "');
		expect(estiloSeguro('content: "\uf0aa"')).toBe('content:"•"');
	});
	it('declaracoes não corta dentro de aspas e parênteses', () => {
		expect(declaracoes('content: "a;b"; width: calc((1px;2px))')).toEqual([
			['content', '"a;b"'],
			['width', 'calc((1px;2px))']
		]);
	});
});

it.each([
	['.docx p, p.docx_normal span', '.docx :where(p) span, p.docx_normal span'],
	['span.docx_forte', '.docx span.docx_forte'],
	['.docx p, p.docx_normal', '.docx p, p.docx_normal'],
	['p.docx_titulo span', 'p.docx_titulo span']
])('acertarSeletor(%s)', (seletor, esperado) => {
	expect(acertarSeletor(seletor)).toBe(esperado);
});

it('filtrarRelacoes só segue o que a prévia usa', () => {
	const xml = `<Relationships>${[
		relacao('1', 'styles', 'styles.xml'),
		relacao('2', 'image', 'http://fora.example.com/x.png', true),
		relacao('3', 'hyperlink', 'https://www.example.com/', true),
		relacao('4', 'hyperlink', 'javascript:alert(1)', true),
		relacao('5', 'aFChunk', 'pedaco.html'),
		relacao('6', 'attachedTemplate', 'http://fora.example.com/m.dotm', true),
		relacao('7', 'oleObject', 'embeddings/a.bin')
	].join('')}</Relationships>`;
	expect([...filtrarRelacoes(xml).matchAll(/Id="(\d)"/g)].map(([, id]) => id)).toEqual(['1', '3']);
});

describe('prepararWord', () => {
	it('deixa de fora HTML embutido, macros e o que não é imagem', async () => {
		const { pacote, imagens } = await prepararWord(
			pacoteCom({
				'[Content_Types].xml': '<Types/>',
				'word/document.xml': '<w:document><w:body/></w:document>',
				'word/styles.xml': '<w:styles><w:style><w:link w:val="X"/><w:b/></w:style></w:styles>',
				'word/pedaco.html': '<script>alert(1)</script>',
				'word/vbaProject.bin': 'macro',
				'word/media/a.png': '<svg onload="alert(1)"/>'.padEnd(80),
				'docProps/app.xml': '<a/>'
			})
		);
		const saida = new Pacote(pacote);
		expect(imagens).toEqual([]);
		expect(saida.nomes).toEqual(['[Content_Types].xml', 'word/document.xml', 'word/styles.xml']);
		const estilos = new TextDecoder().decode(await saida.ler('word/styles.xml', 1000));
		expect(estilos).toBe('<w:styles><w:style><w:b/></w:style></w:styles>');
	});

	it.each([
		['tabelas uma na outra', '<w:tbl>'.repeat(9) + '</w:tbl>'.repeat(9)],
		['trechos um no outro', '<w:r>'.repeat(9) + '</w:r>'.repeat(9)],
		['elementos demais', '<w:p></w:p>'.repeat(230_000)]
	])('recusa %s', async (_nome, corpo) => {
		const bytes = pacoteCom({ 'word/document.xml': `<w:body>${corpo}</w:body>` });
		await expect(prepararWord(bytes)).rejects.toMatchObject({ motivo: 'grande' });
	});
});

it.each([
	[[1, 1, 1], [1, 1, 1]],
	[[1, 3, 1, 1, 1], [1, 3, 1]],
	[[2, 3, 1, 1], [4]],
	[[1, 900], [1, 1]]
])('gruposDeLinhas(%j) → %j', (mescladas, grupos) => {
	expect(gruposDeLinhas(mescladas)).toEqual(grupos);
});

describe('quebras', () => {
	const alturas = (...a: number[]): [number, number][] => {
		let y = 0;
		return a.map((altura) => [y, (y += altura)]);
	};
	it('quebra entre blocos, na altura do papel', () => {
		expect(quebras(alturas(60, 60, 60, 60), 130)).toEqual([2]);
		expect(quebras(alturas(50, 50), 130)).toEqual([]);
	});
	it('bloco maior que o papel fica sozinho, sem página vazia', () => {
		expect(quebras(alturas(300, 50, 300), 130)).toEqual([1, 2]);
	});
	it('título vai com o texto dele', () => {
		expect(quebras(alturas(60, 40, 60), 130, (i) => i === 1)).toEqual([1]);
	});
});
