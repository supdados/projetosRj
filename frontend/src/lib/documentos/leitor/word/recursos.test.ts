/** Cada recurso do Word no formato que ele grava: nada pode derrubar o documento em volta. */
import { describe, expect, it } from 'vitest';
import { montarPacote } from '../montarPacote';
import { desenharWord } from './desenharWord';
import type { DesenhoEmDados } from './desenharWord';
import type { PecaDoDesenho } from './pecas';
import { prepararWord } from './prepararWord';

const OFFICE = 'http://schemas.openxmlformats.org';
const TIPO = `${OFFICE}/officeDocument/2006/relationships`;
const NS = Object.entries({
	w: `${OFFICE}/wordprocessingml/2006/main`,
	r: TIPO,
	m: `${OFFICE}/officeDocument/2006/math`,
	mc: `${OFFICE}/markup-compatibility/2006`,
	v: 'urn:schemas-microsoft-com:vml',
	wp: `${OFFICE}/drawingml/2006/wordprocessingDrawing`,
	a: `${OFFICE}/drawingml/2006/main`,
	c: `${OFFICE}/drawingml/2006/chart`,
	dgm: `${OFFICE}/drawingml/2006/diagram`,
	pic: `${OFFICE}/drawingml/2006/picture`,
	wps: 'http://schemas.microsoft.com/office/word/2010/wordprocessingShape',
	wpg: 'http://schemas.microsoft.com/office/word/2010/wordprocessingGroup'
})
	.map(([prefixo, uri]) => `xmlns:${prefixo}="${uri}"`)
	.join(' ');

const r = (conteudo: string): string => `<w:r>${conteudo}</w:r>`;
const t = (texto: string): string => r(`<w:t>${texto}</w:t>`);
const p = (conteudo: string): string => `<w:p>${conteudo}</w:p>`;
const desenhado = (uri: string, miolo: string): string =>
	`<w:drawing><wp:inline><wp:extent cx="2000000" cy="1000000"/><a:graphic><a:graphicData uri="${uri}">${miolo}</a:graphicData></a:graphic></wp:inline></w:drawing>`;
const caixa = (texto: string): string => `<w:txbxContent>${p(t(texto))}</w:txbxContent>`;
const vml = (tipo: string, atributos: string, miolo = ''): string => `<v:${tipo} ${atributos}>${miolo}</v:${tipo}>`;
const alternativa = (requer: string, novo: string, reserva: string): string =>
	`<mc:AlternateContent><mc:Choice Requires="${requer}">${novo}</mc:Choice>${reserva && `<mc:Fallback>${reserva}</mc:Fallback>`}</mc:AlternateContent>`;

const ABSOLUTA = 'position:absolute;margin-left:10pt;margin-top:20pt;width:200pt;height:100pt;z-index:251;mso-wrap-style:square';
const CAIXA_DE_TEXTO = alternativa(
	'wps',
	desenhado('wps', `<wps:wsp><wps:txbx>${caixa('na caixa')}</wps:txbx></wps:wsp>`),
	`<w:pict>${vml('shape', `type="#_x0000_t202" style="${ABSOLUTA}" fillcolor="white [3201]"`, `<v:textbox>${caixa('na caixa')}</v:textbox>`)}</w:pict>`
);

async function desenhar(corpo: string, arquivos: Record<string, string> = {}): Promise<DesenhoEmDados> {
	const partes: Record<string, string> = {
		'[Content_Types].xml': '<Types/>',
		'_rels/.rels': `<Relationships><Relationship Id="d" Type="${TIPO}/officeDocument" Target="word/document.xml"/></Relationships>`,
		'word/document.xml': `<w:document ${NS} mc:Ignorable="w14"><w:body>${p(t('antes'))}${corpo}${p(t('depois'))}</w:body></w:document>`,
		...arquivos
	};
	const pacote = montarPacote(new Map(Object.entries(partes).map(([n, x]) => [n, new TextEncoder().encode(x)])));
	return desenharWord(await prepararWord(pacote));
}
const texto = (no: PecaDoDesenho | string): string => (typeof no === 'string' ? no : no.filhos.map(texto).join('|'));
const limpo = (d: DesenhoEmDados): string => texto(d.capa).replace(/\|+/g, '|').replace(/^\||\|$/g, '');
function achar(no: PecaDoDesenho | string, nome: string): PecaDoDesenho[] {
	if (typeof no === 'string') return [];
	return [...(no.nome === nome ? [no] : []), ...no.filhos.flatMap((filho) => achar(filho, nome))];
}

it.each([
	['caixa de texto', p(r(CAIXA_DE_TEXTO)), 'na caixa'],
	['controle de conteúdo no texto', p(`<w:sdt><w:sdtPr><w:alias w:val="x"/></w:sdtPr><w:sdtContent>${t('controle')}</w:sdtContent></w:sdt>`), 'controle'],
	['controle em volta de uma célula', `<w:tbl><w:tr><w:sdt><w:sdtContent><w:tc>${p(t('célula'))}</w:tc></w:sdtContent></w:sdt></w:tr></w:tbl>`, 'célula'],
	['campo simples', p(`<w:fldSimple w:instr=" PAGE ">${t('7')}</w:fldSimple>`), '7'],
	['campo composto', p(`${r('<w:fldChar w:fldCharType="begin"/>')}${r('<w:instrText> DATE </w:instrText>')}${r('<w:fldChar w:fldCharType="separate"/>')}${t('29/12/2026')}${r('<w:fldChar w:fldCharType="end"/>')}`), '29/12/2026'],
	['comentário', p(`<w:commentRangeStart w:id="1"/>${t('comentado')}<w:commentRangeEnd w:id="1"/>${r('<w:commentReference w:id="1"/>')}`), 'comentado'],
	['equação', p(`<m:oMathPara><m:oMath><m:f><m:num><m:r><m:t>1</m:t></m:r></m:num><m:den><m:r><m:t>2</m:t></m:r></m:den></m:f></m:oMath></m:oMathPara>`), '1|2'],
	['revisão', p(`<w:ins w:id="1">${t('entrou')}</w:ins><w:del w:id="2">${r('<w:delText>saiu</w:delText>')}</w:del>`), 'entrou'],
	['trecho movido', p(`<w:moveFrom w:id="1">${t('daqui')}</w:moveFrom><w:moveTo w:id="2">${t('para cá')}</w:moveTo>`), 'para cá'],
	['hífen que não quebra', p(r('<w:t>e</w:t><w:noBreakHyphen/><w:t>mail</w:t>')), 'e|\u2011|mail'],
	['emoji com reserva', p(r(alternativa('w16se', '<w16se:symEx/>', '<w:t>:)</w:t>'))), ':)']
])('%s', async (_nome, corpo, esperado) => {
	const desenho = await desenhar(corpo);
	expect(limpo(desenho)).toBe(`antes|${esperado}|depois`);
	expect(desenho.faltam).toEqual([]);
});

it('sumário: os títulos viram links para dentro do documento', async () => {
	const linha = `<w:hyperlink w:anchor="_Toc1">${t('1. Objeto')}${r('<w:tab/>')}${t('3')}</w:hyperlink>`;
	const { capa } = await desenhar(
		`<w:sdt><w:sdtPr><w:docPartObj/></w:sdtPr><w:sdtContent>${p(linha)}</w:sdtContent></w:sdt>${p(`<w:bookmarkStart w:id="0" w:name="_Toc1"/>${t('Objeto')}<w:bookmarkEnd w:id="0"/>`)}`
	);
	expect(achar(capa, 'a')[0].atributos?.href).toBe('#_Toc1');
	expect(achar(capa, 'span').some((no) => no.atributos?.id === '_Toc1')).toBe(true);
});

describe('formas', () => {
	it('a caixa de texto tem lugar, tamanho, fundo e contorno', async () => {
		const { capa } = await desenhar(p(r(CAIXA_DE_TEXTO)));
		const [svg] = achar(capa, 'svg');
		expect(svg.estilo).toContain('margin-left:10pt');
		expect(achar(svg, 'g')[0].atributos).toMatchObject({ fill: 'white', stroke: 'black', 'stroke-width': '0.75pt' });
		expect(achar(svg, 'rect')).toHaveLength(1);
	});

	it('o grupo entrega as formas dele no lugar e no tamanho certos', async () => {
		const dentro = `${vml('rect', 'style="position:absolute;left:1000;top:500;width:500;height:250" stroked="f"')}${vml('group', 'style="position:absolute;left:1000;top:0;width:1000;height:1000" coordsize="10,10"', vml('oval', 'style="left:5;top:5;width:5;height:5"'))}`;
		const grupo = vml('group', 'style="position:absolute;margin-left:10pt;margin-top:0;width:200pt;height:100pt" coordsize="2000,1000"', dentro);
		const { capa, faltam } = await desenhar(p(r(alternativa('wpg', desenhado('wpg', '<wpg:wgp/>'), `<w:pict>${grupo}</w:pict>`))));
		expect(achar(capa, 'svg').map((no) => no.estilo)).toEqual([
			'position:absolute;margin-left:110.00pt;margin-top:50.00pt;width:50.00pt;height:25.00pt',
			'position:absolute;margin-left:160.00pt;margin-top:50.00pt;width:50.00pt;height:50.00pt'
		]);
		expect(faltam).toEqual([]);
	});
});

describe('o que falta é dito', () => {
	it.each([
		['gráfico', desenhado('chart', '<c:chart r:id="c1"/>')],
		['SmartArt', desenhado('diagram', '<dgm:relIds r:dm="d1"/>')]
	])('%s', async (_nome, conteudo) => {
		const desenho = await desenhar(p(r(conteudo)));
		expect([limpo(desenho), desenho.faltam]).toEqual(['antes|depois', ['gráficos']]);
	});

	it('forma nova sem reserva', async () => {
		const desenho = await desenhar(p(r(alternativa('wps', desenhado('wps', '<wps:wsp/>'), ''))));
		expect([limpo(desenho), desenho.faltam]).toEqual(['antes|depois', ['trechos']]);
	});

	it('foto que passa da soma de pixels', async () => {
		// Só o cabeçalho de um PNG de 56 milhões de pixels; a quinta passa de 250 milhões.
		const png = Uint8Array.from([0x89, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0x1f, 0x40, 0, 0, 0x1b, 0x58, ...Array(20).fill(0)]);
		const texto = new TextEncoder().encode('<w:document/>');
		const fotos = [1, 2, 3, 4, 5].map((n) => [`word/media/${n}.png`, png] as const);
		const { imagens, faltam } = await prepararWord(montarPacote(new Map([['word/document.xml', texto], ...fotos])));
		expect([imagens.length, faltam.imagens]).toEqual([4, true]);
	});

	it('imagem em formato que o navegador não abre', async () => {
		const { faltam } = await desenhar('', { 'word/media/a.emf': '\u0001'.repeat(80) });
		expect(faltam).toEqual(['imagens']);
	});
});

describe('trecho quebrado some só dali', () => {
	it.each([
		['desenho sem conteúdo', p(r('<w:drawing><wp:inline><a:graphic/></wp:inline></w:drawing>'))],
		['imagem sem preenchimento', p(r(desenhado('pic', '<pic:pic/>')))],
		['somatório sem base', p('<m:oMath><m:nary/></m:oMath>')],
		['raiz sem base', p('<m:oMath><m:rad/></m:oMath>')]
	])('%s', async (_nome, corpo) => {
		const desenho = await desenhar(corpo);
		expect([limpo(desenho), desenho.faltam]).toEqual(['antes|depois', ['trechos']]);
	});

	it('estilos ilegíveis: o texto aparece sem eles', async () => {
		const relacoes = `<Relationships><Relationship Id="s" Type="${TIPO}/settings" Target="settings.xml"/></Relationships>`;
		const desenho = await desenhar('', {
			'word/_rels/document.xml.rels': relacoes,
			'word/settings.xml': '<w:settings><w:a></w:b></w:settings>'
		});
		expect([limpo(desenho), desenho.faltam]).toEqual(['antes|depois', ['trechos']]);
	});
});
