/**
 * Tabela da Observação: bloco solto no texto (fora de lista), com um parágrafo por célula e sem
 * mesclagem. O motor é o `prosemirror-tables`, que já vem no `@tiptap/pm`.
 */

import { Extension, Node, type Editor } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { CellSelection, goToNextCell, isInTable, tableEditing, type TableRole } from '@tiptap/pm/tables';
import {
	apagarSeInteira,
	descer,
	incluirLinhaNoFim,
	normalizarTabelas,
	paragrafoNaBorda,
	tabelasCabem,
	type Borda
} from './acoesDaTabela';
import { colarNaCelula } from './colarNaCelula';

const PAPEIS: Record<string, TableRole> = {
	table: 'table',
	tableRow: 'row',
	tableCell: 'cell',
	tableHeader: 'header_cell'
};

/** Sem `group`: só `Documento` e `Coluna` a aceitam, e ela nunca entra em lista nem em célula. */
export const Tabela = Node.create({
	name: 'table',
	content: 'tableRow+',
	isolating: true,
	parseHTML: () => [{ tag: 'table' }],
	renderHTML: () => ['div', { class: 'tabela' }, ['table', ['tbody', 0]]]
});

export const LinhaDaTabela = Node.create({
	name: 'tableRow',
	content: '(tableCell | tableHeader)+',
	parseHTML: () => [{ tag: 'tr' }],
	renderHTML: () => ['tr', 0]
});

/** O motor lê `colspan` e `rowspan` de toda célula; aqui são sempre 1 e não vão para o servidor. */
const semMescla = { default: 1, rendered: false, parseHTML: () => 1 };

export const Celula = Node.create({
	name: 'tableCell',
	content: 'paragraph',
	isolating: true,
	addAttributes: () => ({ colspan: semMescla, rowspan: semMescla }),
	parseHTML: () => [{ tag: 'td' }],
	renderHTML: () => ['td', 0]
});

export const CelulaDeTitulo = Celula.extend({
	name: 'tableHeader',
	parseHTML: () => [{ tag: 'th' }],
	renderHTML: () => ['th', { scope: 'col' }, 0]
});

/** Tab na última célula cria uma linha; nas pontas, a tecla não sai do texto. */
function andar(editor: Editor, sentido: 1 | -1): boolean {
	const { state, view } = editor;
	if (!isInTable(state)) return false;
	if (goToNextCell(sentido)(state, view.dispatch)) return true;
	if (sentido === 1) incluirLinhaNoFim(state, view.dispatch);
	return true;
}

/** O que se escreve na linha nova é outro passo do Desfazer. */
function enter({ state, view }: Editor): boolean {
	const desceu = descer(state, view.dispatch);
	if (view.state.doc !== state.doc) view.dispatch(closeHistory(view.state.tr));
	return desceu;
}

/** Shift+Enter quebra a linha dentro da célula. */
function quebrarLinha(editor: Editor): boolean {
	const { selection } = editor.state;
	if (!isInTable(editor.state)) return false;
	if (selection instanceof CellSelection) return true;
	return selection.$from.sameParent(selection.$to) && editor.commands.setHardBreak();
}

export const ComportamentoTabela = Extension.create<{ expandida: () => boolean; celular: boolean }>({
	name: 'comportamentoTabela',
	priority: 850,
	addOptions: () => ({ expandida: () => false, celular: false }),
	extendNodeSchema: ({ name }) => ({ tableRole: PAPEIS[name] }),
	addKeyboardShortcuts() {
		const { editor, options } = this;
		const sair = (borda: Borda) => (): boolean =>
			paragrafoNaBorda(editor.view, borda, options.expandida());
		const apagar = (): boolean => apagarSeInteira(editor.state, editor.view.dispatch);
		return {
			Tab: () => andar(editor, 1),
			'Shift-Tab': () => andar(editor, -1),
			Enter: () => enter(editor),
			// O iPhone liga a maiúscula sozinho na célula vazia, e o retorno dele chega como Shift+Enter.
			'Shift-Enter': () => (options.celular ? enter(editor) : quebrarLinha(editor)),
			ArrowUp: sair('up'),
			ArrowLeft: sair('left'),
			ArrowDown: sair('down'),
			Backspace: apagar,
			Delete: apagar
		};
	},
	addProseMirrorPlugins: () => [
		new Plugin({
			key: new PluginKey('comportamentoTabela'),
			props: { handlePaste: colarNaCelula },
			filterTransaction: (tr) => !tr.docChanged || tabelasCabem(tr.doc),
			appendTransaction: (transacoes, _, novo) =>
				transacoes.some((t) => t.docChanged) ? normalizarTabelas(novo) : null
		}),
		tableEditing()
	]
});
