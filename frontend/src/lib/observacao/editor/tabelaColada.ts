/**
 * Tabela colada do Excel, do Word, do Google ou de uma página, antes de o editor ler o HTML: desfaz
 * as células mescladas e deixa cada célula com uma linha só de texto, sem perder nada.
 */

import { COLUNAS_MAX, LINHAS_MAX } from '../tabela';

/** `null`: lugar coberto por uma célula mesclada. */
type Grade = (HTMLTableCellElement | null)[][];

const BLOCOS =
	'p,div,ul,ol,li,h1,h2,h3,h4,h5,h6,blockquote,pre,dl,dt,dd,section,article,header,footer,center,figure';
const MESCLA_MAX = 1000;

/** Troca os blocos de dentro por quebras: uma entre dois textos, nenhuma nas pontas. */
function semBlocos(celula: HTMLElement): void {
	const pagina = celula.ownerDocument;
	const marca = (): HTMLElement => {
		const quebra = pagina.createElement('br');
		quebra.dataset.bloco = '';
		return quebra;
	};
	[...celula.querySelectorAll(BLOCOS)]
		.reverse()
		.forEach((bloco) => bloco.replaceWith(marca(), ...bloco.childNodes, marca()));

	const nos = pagina.createTreeWalker(celula, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
	const sobrando: HTMLElement[] = [];
	let vao: HTMLElement[] = [];
	let temTexto = false;
	while (nos.nextNode()) {
		const no = nos.currentNode;
		if (no.nodeName === 'BR') vao.push(no as HTMLElement);
		else if (no.nodeType === Node.TEXT_NODE && /\S/.test(no.textContent ?? '')) {
			const escritas = vao.filter((quebra) => quebra.dataset.bloco === undefined).length;
			const ficam = temTexto ? Math.max(escritas, Math.min(vao.length, 1)) : 0;
			sobrando.push(...vao.slice(ficam));
			vao = [];
			temTexto = true;
		}
	}
	[...sobrando, ...vao].forEach((quebra) => quebra.remove());
	if (!temTexto) celula.replaceChildren();
}

const mescla = (valor: number, maximo: number): number => Math.min(Math.max(valor, 1), maximo);

/** Cada célula no canto de cima, à esquerda, do espaço que ocupava. */
function montarGrade(linhas: readonly HTMLTableRowElement[]): Grade {
	const grade: Grade = linhas.map(() => []);
	linhas.forEach((linha, y) => {
		let x = 0;
		for (const celula of linha.cells) {
			while (grade[y][x] !== undefined) x++;
			const alto = mescla(celula.rowSpan, linhas.length - y);
			const largo = mescla(celula.colSpan, MESCLA_MAX);
			for (let dy = 0; dy < alto; dy++) {
				for (let dx = 0; dx < largo; dx++) grade[y + dy][x + dx] = null;
			}
			grade[y][x] = celula;
			x += largo;
		}
	});
	return grade;
}

/** Sem as linhas e colunas em que nenhuma célula começa: só existiam por causa da mesclagem. */
function enxugar(grade: Grade): Grade {
	const largura = Math.max(0, ...grade.map((linha) => linha.length));
	const colunas = Array.from({ length: largura }, (_, x) => x).filter((x) =>
		grade.some((linha) => linha[x])
	);
	return grade
		.filter((linha) => linha.some(Boolean))
		.map((linha) => colunas.map((x) => linha[x] ?? null));
}

function paragrafoCom(pagina: Document, celulas: Grade[number]): HTMLElement {
	const paragrafo = pagina.createElement('p');
	celulas.forEach((celula, i) => {
		if (i > 0) paragrafo.append(' | ');
		paragrafo.append(...(celula?.childNodes ?? []));
	});
	return paragrafo;
}

function tabelaCom(pagina: Document, grade: Grade): HTMLElement {
	const tabela = pagina.createElement('table');
	const comTitulos = grade[0].every((celula) => !celula || celula.tagName === 'TH');
	grade.forEach((celulas, y) => {
		const linha = tabela.insertRow();
		celulas.forEach((celula) => {
			const nova = pagina.createElement(y === 0 && comTitulos ? 'th' : 'td');
			nova.append(...(celula?.childNodes ?? []));
			// O Google Planilhas põe o negrito e o itálico na célula.
			nova.style.fontWeight = celula?.style.fontWeight ?? '';
			nova.style.fontStyle = celula?.style.fontStyle ?? '';
			linha.append(nova);
		});
	});
	return tabela;
}

function refazer(tabela: HTMLTableElement, aninhada: boolean): void {
	const pagina = tabela.ownerDocument;
	// O Excel manda uma linha escondida só com as larguras.
	const linhas = [...tabela.rows].filter((linha) => linha.style.display !== 'none');
	const grade = enxugar(montarGrade(linhas));
	grade.flat().forEach((celula) => celula && semBlocos(celula));
	const legenda = tabela.caption?.textContent?.trim();
	if (legenda) tabela.before(Object.assign(pagina.createElement('p'), { textContent: legenda }));
	if (grade.length === 0) return tabela.remove();
	const umaCelula = grade.length === 1 && grade[0].length === 1;
	const grande = grade.length > LINHAS_MAX || grade[0].length > COLUNAS_MAX;
	if (aninhada || umaCelula || grande) {
		tabela.replaceWith(...grade.map((celulas) => paragrafoCom(pagina, celulas)));
	} else tabela.replaceWith(tabelaCom(pagina, grade));
}

/** Uma célula só vira texto; tabela dentro de célula, ou acima do limite, vira uma linha por linha. */
export function prepararTabelas(pagina: Document): void {
	[...pagina.querySelectorAll<HTMLTableElement>('table table')]
		.reverse()
		.forEach((tabela) => refazer(tabela, true));
	pagina.querySelectorAll('table').forEach((tabela) => refazer(tabela, false));
}
