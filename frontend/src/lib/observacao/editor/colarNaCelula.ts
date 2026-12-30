/** Colar com o cursor numa tabela: células preenchem células; o resto vira linhas dentro da célula. */

import {
	DOMParser as LeitorDoHtml,
	Fragment,
	Slice,
	type Node as NoDoTexto,
	type Schema
} from '@tiptap/pm/model';
import { Selection } from '@tiptap/pm/state';
import { CellSelection, handlePaste, isInTable } from '@tiptap/pm/tables';
import type { EditorView } from '@tiptap/pm/view';
import { prepararColado } from './htmlColado';

const emBranco = (no: NoDoTexto): boolean =>
	no.isTextblock && no.children.every((filho) => filho.isText && !filho.text?.trim());

/** Só células, com ou sem linha em branco em volta (o Word manda uma); senão, `null`. */
export function soCelulas(colado: Fragment): Slice | null {
	const cheios = colado.content.filter((no) => !emBranco(no));
	return cheios.length === 1 && cheios[0].type.name === 'table'
		? new Slice(Fragment.from(cheios[0]), 0, 0)
		: null;
}

/** Texto de vários blocos numa linha só de nós, com quebra entre eles. */
export function emLinhas(colado: Fragment, schema: Schema): Fragment {
	const linhas: NoDoTexto[][] = [[]];
	const percorrer = (no: NoDoTexto): void => {
		if (no.isInline) linhas[linhas.length - 1].push(no);
		else if (no.isTextblock) linhas.push([...no.children]);
		else if (no.type.name === 'tableRow') linhas.push(celulasEmLinha(no, schema));
		else no.forEach(percorrer);
	};
	colado.forEach(percorrer);
	while (linhas.length > 0 && linhas[0].length === 0) linhas.shift();
	while (linhas.length > 0 && linhas[linhas.length - 1].length === 0) linhas.pop();
	return Fragment.from(
		linhas.flatMap((nos, i) => (i === 0 ? nos : [schema.nodes.hardBreak.create(), ...nos]))
	);
}

const celulasEmLinha = (linha: NoDoTexto, schema: Schema): NoDoTexto[] =>
	linha.children.flatMap((celula, i) => {
		const nos = [...(celula.firstChild?.children ?? [])];
		return i === 0 ? nos : [schema.text(' | '), ...nos];
	});

/**
 * O que veio da área de transferência, lido sem o contexto da célula: com ele, o editor põe o segundo
 * parágrafo colado numa célula nova, e o texto ia parar em cima das vizinhas.
 */
function lerColado(evento: ClipboardEvent, schema: Schema): Fragment {
	const html = evento.clipboardData?.getData('text/html');
	if (html) {
		const { body } = new DOMParser().parseFromString(prepararColado(html), 'text/html');
		// O que saiu deste editor guarda os espaços repetidos.
		const preserveWhitespace = html.includes('data-pm-slice');
		return LeitorDoHtml.fromSchema(schema).parseSlice(body, { preserveWhitespace }).content;
	}
	const linhas = (evento.clipboardData?.getData('text/plain') ?? '').split(/\r\n?|\n/);
	const { paragraph } = schema.nodes;
	return Fragment.from(linhas.map((l) => paragraph.create(null, l ? schema.text(l) : null)));
}

/** O motor deixa selecionado o que colou, e a próxima letra apagaria tudo: o cursor vai para o fim. */
function cursorNoFimDoColado(view: EditorView): void {
	const { selection, tr } = view.state;
	if (!(selection instanceof CellSelection)) return;
	const { pos, nodeAfter } = selection.$headCell;
	const fim = tr.doc.resolve(pos + (nodeAfter?.nodeSize ?? 2) - 1);
	view.dispatch(tr.setSelection(Selection.near(fim, -1)).scrollIntoView());
}

export function colarNaCelula(view: EditorView, evento: ClipboardEvent, slice: Slice): boolean {
	const { state } = view;
	if (!isInTable(state) || slice.size === 0) return false;
	const { schema, selection, tr } = state;
	const colado = lerColado(evento, schema);
	const celulas = soCelulas(colado);
	if (!celulas && !(selection instanceof CellSelection)) {
		if (!selection.$from.sameParent(selection.$to)) return false;
		const linhas = new Slice(emLinhas(colado, schema), 0, 0);
		view.dispatch(tr.replaceSelection(linhas).scrollIntoView().setMeta('paste', true));
		return true;
	}
	const umaCelula = (): Slice =>
		new Slice(
			Fragment.from(
				schema.nodes.tableCell.create(null, schema.nodes.paragraph.create(null, emLinhas(colado, schema)))
			),
			0,
			0
		);
	const colou = handlePaste(view, evento, celulas ?? umaCelula());
	if (colou) cursorNoFimDoColado(view);
	return colou;
}
