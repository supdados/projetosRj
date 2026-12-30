import { describe, expect, it } from 'vitest';
import { CELULAS_MESCLADAS, LINHAS_DA_ABA } from '../limites';
import { montarPacote } from '../montarPacote';
import { clarear, lerCor, lerTema } from './cores';
import { letraDaColuna } from './grade';
import { coordenada } from './lerAba';
import { Planilha } from './lerPlanilha';

const TIPO = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const relacoes = (...pares: [string, string][]): string =>
	`<Relationships>${pares.map(([tipo, alvo], i) => `<Relationship Id="r${i}" Type="${TIPO}/${tipo}" Target="${alvo}"/>`).join('')}</Relationships>`;

const ESTILOS = `<styleSheet><numFmts><numFmt numFmtId="164" formatCode="&quot;R$&quot; #,##0.00;[Red]-&quot;R$&quot; #,##0.00"/></numFmts>
<fonts><font><sz val="11"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="9.75"/><name val="Arial"/></font></fonts>
<fills><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="solid"><fgColor theme="4"/></patternFill></fill></fills>
<borders><border><left/><right/><top/><bottom/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FF00FF00"/></bottom></border></borders>
<cellXfs><xf/><xf numFmtId="164" fontId="1" fillId="1" borderId="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="14"/></cellXfs></styleSheet>`;

function xlsx(folha: string, livro = ''): Uint8Array {
	const arquivos = {
		'_rels/.rels': relacoes(['officeDocument', 'xl/workbook.xml']),
		'xl/workbook.xml': `<workbook>${livro}<sheets><sheet name="Um &amp; dois" r:id="r0"/><sheet name="Oculta" state="hidden" r:id="r0"/></sheets></workbook>`,
		'xl/_rels/workbook.xml.rels': relacoes(['worksheet', 'worksheets/sheet1.xml'], ['styles', 'styles.xml'], ['sharedStrings', '/xl/sharedStrings.xml']),
		'xl/styles.xml': ESTILOS,
		'xl/sharedStrings.xml': '<sst><si><t>Olá</t></si><si><r><t>em </t></r><r><t>partes</t></r><rPh><t>x</t></rPh></si></sst>',
		'xl/worksheets/sheet1.xml': `<worksheet>${folha}</worksheet>`
	};
	return montarPacote(new Map(Object.entries(arquivos).map(([n, c]) => [n, new TextEncoder().encode(c)])));
}
const primeiraAba = async (folha: string, livro = '') => (await Planilha.abrir(xlsx(folha, livro))).aba(0);

describe('Planilha', () => {
	it('abas à vista e estilos com as cores do arquivo', async () => {
		const { abas, estilos } = (await Planilha.abrir(xlsx(''))).resumo;
		expect(abas).toEqual(['Um & dois']);
		expect(estilos[1]).toMatchObject({
			negrito: true, cor: '#ffffff', tamanho: 13, fonte: 'Arial', fundo: '#4472c4',
			horizontal: 'center', vertical: 'middle', quebra: true, bordas: [null, null, '#00ff00', null]
		});
	});

	it('escreve texto, moeda, data e sim/não como no Excel em português', async () => {
		const { linhas } = await primeiraAba(
			'<sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" s="1"><v>-1234.5</v></c><c r="D1" s="2"><v>46000</v></c><c r="E1" t="b"><v>1</v></c><c r="G1" t="inlineStr"><is><t>&lt;b&gt;</t></is></c></row></sheetData>'
		);
		expect(linhas[0].celulas.map((c) => [c.coluna, c.texto])).toEqual([
			[0, 'Olá'], [1, 'em partes'], [2, '-R$ 1.234,50'], [3, '09/12/2025'], [4, 'VERDADEIRO'], [6, '<b>']
		]);
		expect(linhas[0].celulas[2]).toMatchObject({ numero: true, cor: '#c00000' });
	});

	it('data contada a partir de 1904', async () => {
		const folha = '<sheetData><row><c s="2"><v>44538</v></c></row></sheetData>';
		const { linhas } = await primeiraAba(folha, '<workbookPr date1904="1"/>');
		expect(linhas[0].celulas[0].texto).toBe('09/12/2025');
	});

	it('larguras, alturas, linhas presas e mesclas, sempre dentro do limite', async () => {
		const aba = await primeiraAba(
			'<sheetViews><sheetView><pane xSplit="1" ySplit="4" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="16384" width="10"/></cols><sheetData><row r="2" ht="30" customHeight="1"><c r="XFD2"><v>1</v></c><c r="B2"><v>1</v></c></row></sheetData><mergeCells><mergeCell ref="A2:XFD1048576"/></mergeCells>'
		);
		expect(aba).toMatchObject({ linhasPresas: 4, colunasPresas: 1, totalDeColunas: 2, cortada: false });
		expect([aba.colunas.length, aba.colunas[0], aba.linhas[0].altura]).toEqual([200, 70, 40]);
		expect(aba.mesclas).toEqual([[1, 0, 200, 200]]);
	});

	it('milhares de mesclas umas sobre as outras não viram milhões de células', async () => {
		const mesclas = Array.from({ length: 5000 }, (_, i) => `<mergeCell ref="A${(i % 7) + 1}:GR${(i % 7) + 200}"/>`);
		const { mesclas: ficam } = await primeiraAba(`<sheetData/><mergeCells>${mesclas.join('')}</mergeCells>`);
		expect(ficam).toEqual([[0, 0, 200, 200]]);
	});

	it('soma as células de todas as mesclas, e as que cabem continuam', async () => {
		const mesclas = Array.from({ length: 20 }, (_, i) => `<mergeCell ref="A${i * 200 + 1}:GR${i * 200 + 200}"/>`);
		const aba = await primeiraAba(
			`<sheetData/><mergeCells>${mesclas.join('')}<mergeCell ref="A4900:B4900"/></mergeCells>`
		);
		const cobertas = aba.mesclas.reduce((soma, [, , linhas, colunas]) => soma + linhas * colunas, 0);
		expect(cobertas).toBeLessThanOrEqual(CELULAS_MESCLADAS);
		expect(aba.mesclas.at(-1)).toEqual([4899, 0, 1, 2]);
	});

	it('linha repetida e texto sem fim também param no limite', async () => {
		const repetidas = await primeiraAba(`<sheetData>${'<row r="1"/>'.repeat(LINHAS_DA_ABA + 9)}</sheetData>`);
		expect([repetidas.cortada, repetidas.linhas.length]).toEqual([true, LINHAS_DA_ABA]);
		const celula = `<c t="str"><v>${'x'.repeat(2000)}</v></c>`.repeat(100);
		const longa = await primeiraAba(`<sheetData>${`<row>${celula}</row>`.repeat(30)}</sheetData>`);
		expect([longa.cortada, longa.linhas.length]).toEqual([true, 20]);
	});

	it('para de ler no limite de linhas', async () => {
		const linhas = Array.from({ length: LINHAS_DA_ABA + 500 }, (_, i) => `<row r="${i + 1}"><c><v>${i}</v></c></row>`);
		const aba = await primeiraAba(`<sheetData>${linhas.join('')}</sheetData>`);
		expect([aba.cortada, aba.linhas.length]).toEqual([true, LINHAS_DA_ABA]);
	});
});

it('cores do tema, da paleta e clareadas', () => {
	const tema = lerTema('<a:clrScheme><a:dk1><a:sysClr lastClr="111111"/></a:dk1><a:accent1><a:srgbClr val="0B6397"/></a:accent1></a:clrScheme>');
	expect(lerCor('theme="4"', tema)).toBe('#0b6397');
	expect(lerCor('theme="1"', tema)).toBe('#111111');
	expect(lerCor('indexed="10"', tema)).toBe('#ff0000');
	expect(lerCor('rgb="red;background:url(x)"', tema)).toBeUndefined();
	expect([clarear('000000', 0.5), clarear('4472c4', 0.8)]).toEqual(['808080', 'dae3f3']);
});

it('endereços de célula', () => {
	expect([coordenada('A1'), coordenada('$AB$12'), coordenada('x')]).toEqual([[0, 0], [11, 27], [-1, -1]]);
	expect([0, 25, 26, 701, 702].map(letraDaColuna)).toEqual(['A', 'Z', 'AA', 'ZZ', 'AAA']);
});
