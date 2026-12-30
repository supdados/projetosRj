/** O que se faz com a tabela da Observação, sobre `EditorState`: inserir, incluir, apagar e acertar. */

import { closeHistory } from '@tiptap/pm/history';
import type { Node as NoDoTexto, NodeType, Schema } from '@tiptap/pm/model';
import {
	Selection,
	TextSelection,
	type Command,
	type EditorState,
	type Transaction
} from '@tiptap/pm/state';
import {
	addColumn,
	addRow,
	CellSelection,
	deleteColumn,
	deleteRow,
	isInTable,
	rowIsHeader,
	selectedRect,
	TableMap,
	type TableRect
} from '@tiptap/pm/tables';
import type { EditorView } from '@tiptap/pm/view';
import {
	COLUNAS_MAX,
	LINHAS_MAX,
	podeNaTabela,
	type AcaoDaTabela,
	type TamanhoDaTabela
} from '../tabela';

interface TabelaNoTexto {
	no: NoDoTexto;
	pos: number;
	/** O documento ou a coluna em que ela está. */
	dentroDe: NoDoTexto;
	indice: number;
	/** A outra coluna continua o texto depois desta. */
	temColunaDepois: boolean;
}

function tabelasDo(doc: NoDoTexto): TabelaNoTexto[] {
	const achadas: TabelaNoTexto[] = [];
	const procurar = (dentroDe: NoDoTexto, inicio: number, temColunaDepois: boolean): void =>
		dentroDe.forEach((no, desvio, indice) => {
			const pos = inicio + desvio;
			if (no.type.name === 'table') achadas.push({ no, pos, dentroDe, indice, temColunaDepois });
			if (no.type.name === 'colunas') procurar(no, pos + 1, false);
			if (no.type.name === 'coluna') procurar(no, pos + 1, indice < dentroDe.childCount - 1);
		});
	procurar(doc, 0, false);
	return achadas;
}

export const tabelasCabem = (doc: NoDoTexto): boolean =>
	tabelasDo(doc).every(
		({ no }) => no.childCount <= LINHAS_MAX && (no.firstChild?.childCount ?? 0) <= COLUNAS_MAX
	);

export function tamanhoDaTabela(estado: EditorState): TamanhoDaTabela | null {
	if (!isInTable(estado)) return null;
	const { map } = selectedRect(estado);
	return { linhas: map.height, colunas: map.width };
}

const linhaDe = (schema: Schema, tipo: NodeType, colunas: number): NoDoTexto =>
	schema.nodes.tableRow.create(
		null,
		Array.from({ length: colunas }, () => tipo.create(null, schema.nodes.paragraph.create()))
	);

function novaTabela(schema: Schema, { linhas, colunas }: TamanhoDaTabela): NoDoTexto {
	const { table, tableHeader, tableCell } = schema.nodes;
	return table.create(
		null,
		Array.from({ length: linhas }, (_, i) =>
			linhaDe(schema, i === 0 ? tableHeader : tableCell, colunas)
		)
	);
}

/** Depois do bloco do cursor (da lista inteira, se ele está numa); linha em branco dá lugar a ela. */
export const inserirTabela =
	(tamanho: TamanhoDaTabela): Command =>
	(estado, dispatch) => {
		if (isInTable(estado)) return false;
		const { doc, schema, selection, tr } = estado;
		const nivel = doc.firstChild?.type.name === 'colunas' ? 3 : 1;
		const $p = selection.$to.depth >= nivel ? selection.$to : Selection.atEnd(doc).$to;
		const bloco = $p.node(nivel);
		const emBranco = bloco.type.name === 'paragraph' && bloco.content.size === 0;
		const inicio = emBranco ? $p.before(nivel) : $p.after(nivel);
		tr.replaceWith(inicio, $p.after(nivel), novaTabela(schema, tamanho));
		tr.setSelection(Selection.near(tr.doc.resolve(inicio + 1)));
		dispatch?.(closeHistory(tr).scrollIntoView());
		return true;
	};

function trocarTipo(tr: Transaction, linha: NoDoTexto, pos: number, tipo: NodeType): void {
	linha.forEach((celula, desvio) => {
		if (celula.type !== tipo) tr.setNodeMarkup(pos + 1 + desvio, tipo);
	});
}

function cursorNaCelula(tr: Transaction, { tableStart }: TableRect, linha: number, coluna: number): Transaction {
	const tabela = tr.doc.nodeAt(tableStart - 1);
	if (!tabela) return tr;
	const celula = tableStart + TableMap.get(tabela).positionAt(linha, coluna, tabela);
	return tr.setSelection(Selection.near(tr.doc.resolve(celula + 1)));
}

/** Acima dos títulos, a linha nova passa a ser a de títulos: só a primeira pode ser. */
function incluirAcima(tr: Transaction, rect: TableRect): Transaction {
	const { map, table, tableStart, top, left } = rect;
	const { tableHeader, tableCell } = table.type.schema.nodes;
	if (top === 0 && rowIsHeader(map, table, 0)) {
		trocarTipo(tr, table.child(0), tableStart, tableCell);
		tr.insert(tableStart, linhaDe(table.type.schema, tableHeader, map.width));
	} else addRow(tr, rect, top);
	return cursorNaCelula(tr, rect, top, left);
}

const incluir: Partial<Record<AcaoDaTabela, (tr: Transaction, rect: TableRect) => Transaction>> = {
	linhaAcima: incluirAcima,
	linhaAbaixo: (tr, rect) =>
		cursorNaCelula(addRow(tr, rect, rect.bottom), rect, rect.bottom, rect.left),
	colunaEsquerda: (tr, rect) =>
		cursorNaCelula(addColumn(tr, rect, rect.left), rect, rect.top, rect.left),
	colunaDireita: (tr, rect) =>
		cursorNaCelula(addColumn(tr, rect, rect.right), rect, rect.top, rect.right)
};

const apagarTabela: Command = (estado, dispatch) => {
	if (!isInTable(estado)) return false;
	const { tr, schema } = estado;
	const { table, tableStart } = selectedRect(estado);
	const inicio = tableStart - 1;
	const sozinha = tr.doc.resolve(inicio).parent.childCount === 1;
	tr.replaceWith(inicio, inicio + table.nodeSize, sozinha ? schema.nodes.paragraph.create() : []);
	tr.setSelection(Selection.near(tr.doc.resolve(inicio)));
	dispatch?.(tr.scrollIntoView());
	return true;
};

/** Apagar a última linha ou coluna apaga a tabela. */
const apagar: Partial<Record<AcaoDaTabela, Command>> = {
	apagarLinha: (estado, dispatch) => deleteRow(estado, dispatch) || apagarTabela(estado, dispatch),
	apagarColuna: (estado, dispatch) =>
		deleteColumn(estado, dispatch) || apagarTabela(estado, dispatch),
	apagarTabela
};

export const mudarTabela =
	(acao: AcaoDaTabela): Command =>
	(estado, dispatch) => {
		if (!podeNaTabela(tamanhoDaTabela(estado), acao)) return false;
		const passo = (tr: Transaction): void => dispatch?.(closeHistory(tr).scrollIntoView());
		const mudar = incluir[acao];
		if (!mudar) return apagar[acao]?.(estado, passo) ?? false;
		passo(mudar(estado.tr, selectedRect(estado)));
		return true;
	};

/** Tab na última célula. */
export const incluirLinhaNoFim: Command = (estado, dispatch) => {
	const rect = selectedRect(estado);
	const { height } = rect.map;
	if (height >= LINHAS_MAX) return false;
	dispatch?.(cursorNaCelula(addRow(estado.tr, rect, height), rect, height, 0).scrollIntoView());
	return true;
};

const linhaVazia = (linha: NoDoTexto): boolean =>
	linha.children.every((celula) => celula.firstChild?.content.size === 0);

/** O cursor vai para o texto depois da tabela; coluna que acaba nela ganha uma linha. */
function sairDaTabela(tr: Transaction, tableStart: number): Transaction {
	const tabela = tr.doc.nodeAt(tableStart - 1);
	const fim = tableStart - 1 + (tabela?.nodeSize ?? 0);
	if (!tr.doc.resolve(fim).nodeAfter) tr.insert(fim, tr.doc.type.schema.nodes.paragraph.create());
	return tr.setSelection(Selection.near(tr.doc.resolve(fim)));
}

/**
 * Enter: a célula de baixo. Na última linha, cria outra; se ela está vazia, some, e o cursor sai da
 * tabela. A única linha além dos títulos fica.
 */
export const descer: Command = (estado, dispatch) => {
	const { selection, tr } = estado;
	if (!isInTable(estado)) return false;
	if (!(selection instanceof CellSelection) && !selection.$from.sameParent(selection.$to)) return false;
	const rect = selectedRect(estado);
	const { map, table, tableStart, bottom, left } = rect;
	if (bottom < map.height) {
		dispatch?.(cursorNaCelula(tr, rect, bottom, left).scrollIntoView());
		return true;
	}
	const ultima = table.child(map.height - 1);
	const vazia = linhaVazia(ultima);
	if (!vazia && map.height >= LINHAS_MAX) return true;
	if (!vazia) cursorNaCelula(addRow(tr, rect, bottom), rect, bottom, left);
	else {
		const fica = map.height === 1 || (map.height === 2 && rowIsHeader(map, table, 0));
		const fim = tableStart + table.content.size;
		if (!fica) tr.delete(fim - ultima.nodeSize, fim);
		sairDaTabela(tr, tableStart);
	}
	dispatch?.((tr.docChanged ? closeHistory(tr) : tr).scrollIntoView());
	return true;
};

/** Com todas as células selecionadas, apagar leva a tabela, e não só o texto dela. */
export const apagarSeInteira: Command = (estado, dispatch) => {
	const { selection } = estado;
	const inteira =
		selection instanceof CellSelection && selection.isColSelection() && selection.isRowSelection();
	return inteira && apagarTabela(estado, dispatch);
};

export type Borda = 'up' | 'left' | 'down';

/** Um parágrafo novo encostado na tabela, com o cursor nele. */
export function paragrafoEm(estado: EditorState, pos: number): Transaction {
	const tr = estado.tr.insert(pos, estado.schema.nodes.paragraph.create());
	return tr.setSelection(TextSelection.create(tr.doc, pos + 1)).scrollIntoView();
}

/**
 * Seta para fora de uma tabela que não tem nada daquele lado: cria a linha em que escrever. Fora do
 * expandido as colunas aparecem empilhadas, e a seta segue para a outra.
 */
export function paragrafoNaBorda(view: EditorView, borda: Borda, expandida: boolean): boolean {
	const { state } = view;
	const { selection } = state;
	if (!(selection instanceof TextSelection) || !selection.empty || !isInTable(state)) return false;
	const { top, left, bottom, map, table, tableStart } = selectedRect(state);
	const naPonta =
		borda === 'down' ? bottom === map.height : top === 0 && (borda === 'up' || left === 0);
	if (!naPonta || !view.endOfTextblock(borda)) return false;
	const $antes = state.doc.resolve(tableStart - 1);
	const pos = borda === 'down' ? $antes.pos + table.nodeSize : $antes.pos;
	const $p = state.doc.resolve(pos);
	const outraColuna =
		$p.depth > 0 && (borda === 'down' ? $p.indexAfter(1) < $p.node(1).childCount : $p.index(1) > 0);
	if ((borda === 'down' ? $p.nodeAfter : $p.nodeBefore) || (outraColuna && !expandida)) return false;
	view.dispatch(paragrafoEm(state, pos));
	return true;
}

/**
 * Títulos só na primeira linha, e nela todos ou nenhum. Depois da tabela há sempre onde escrever: no
 * fim do texto e entre duas tabelas entra uma linha em branco.
 */
export function normalizarTabelas(estado: EditorState): Transaction | null {
	const { tr, schema } = estado;
	const { tableHeader, tableCell, paragraph } = schema.nodes;
	const semLinhaDepois: number[] = [];
	for (const { no, pos, dentroDe, indice, temColunaDepois } of tabelasDo(estado.doc)) {
		no.forEach((linha, desvio, i) => {
			const comTitulo = i === 0 && linha.children.some(({ type }) => type === tableHeader);
			trocarTipo(tr, linha, pos + 1 + desvio, comTitulo ? tableHeader : tableCell);
		});
		const seguinte = dentroDe.maybeChild(indice + 1);
		if (seguinte ? seguinte.type === no.type : !temColunaDepois) {
			semLinhaDepois.push(pos + no.nodeSize);
		}
	}
	semLinhaDepois.reverse().forEach((pos) => tr.insert(pos, paragraph.create()));
	return tr.docChanged ? tr : null;
}

/** Tabela larga: traz a célula do cursor para dentro do espaço dela. */
export function mostrarCelula(view: EditorView): void {
	const { node } = view.domAtPos(view.state.selection.head);
	const celula = (node instanceof Element ? node : node.parentElement)?.closest('td,th');
	const caixa = celula?.closest('.tabela');
	if (!celula || !caixa) return;
	const [c, espaco] = [celula.getBoundingClientRect(), caixa.getBoundingClientRect()];
	if (c.left < espaco.left) caixa.scrollLeft -= espaco.left - c.left;
	else if (c.right > espaco.right) caixa.scrollLeft += c.right - espaco.right;
}
