/**
 * Duas colunas: o documento é uma sequência de blocos ou um par de colunas. Fora do expandido o CSS
 * empilha as duas, na mesma ordem.
 */

import { Extension, Node, type Editor } from '@tiptap/core';
import { Document } from '@tiptap/extension-document';
import { closeHistory } from '@tiptap/pm/history';
import { NodeRange, Slice, type Node as NoDoTexto } from '@tiptap/pm/model';
import { Plugin, PluginKey, TextSelection, type Transaction } from '@tiptap/pm/state';
import { ReplaceAroundStep } from '@tiptap/pm/transform';

/** Mudança feita pela tela, não pela pessoa: não conta como edição nem vai para o servidor. */
export const AUTOMATICA = 'observacaoAutomatica';
/** Mudança nas próprias colunas: o plugin não a corrige. */
export const NAS_COLUNAS = 'colunas';

export const Documento = Document.extend({ content: '((block | table)+ | colunas)' });

/** Sem parseHTML: texto copiado das colunas é colado como blocos comuns. */
export const Colunas = Node.create({
	name: 'colunas',
	content: 'coluna+',
	renderHTML: () => ['div', { class: 'colunas' }, 0]
});
export const Coluna = Node.create({
	name: 'coluna',
	content: '(block | table)+',
	isolating: true,
	renderHTML: () => ['div', { class: 'coluna' }, 0]
});

export const temColunas = (doc: NoDoTexto): boolean => doc.firstChild?.type.name === 'colunas';

const paragrafoVazio = (no: NoDoTexto): boolean =>
	no.type.name === 'paragraph' && no.content.size === 0;

const semNada = (coluna: NoDoTexto): boolean =>
	coluna.childCount === 1 && paragrafoVazio(coluna.child(0));

export function ladoVazio(doc: NoDoTexto): 'esquerda' | 'direita' | null {
	if (!temColunas(doc)) return null;
	const par = doc.child(0);
	if (semNada(par.child(par.childCount - 1))) return 'direita';
	return semNada(par.child(0)) ? 'esquerda' : null;
}

/**
 * Envolve o documento num par de colunas, com `n` blocos na esquerda. Os passos só envolvem ou
 * soltam: o conteúdo não é trocado, então cursor e Desfazer continuam valendo.
 */
export function separar(tr: Transaction, n: number, tudoNaDireita = false): Transaction {
	const { doc } = tr;
	const { colunas, coluna, paragraph } = doc.type.schema.nodes;
	const tamanho = doc.content.size;
	const vazia = (): NoDoTexto => coluna.create(null, paragraph.create());
	let corte = 2;
	for (let i = 0; i < n && i < doc.childCount; i++) corte += doc.child(i).nodeSize;
	tr.wrap(new NodeRange(doc.resolve(0), doc.resolve(tamanho), 0), [
		{ type: colunas },
		{ type: coluna }
	]);
	if (tudoNaDireita) return tr.insert(1, vazia());
	return n >= doc.childCount ? tr.insert(tamanho + 3, vazia()) : tr.split(corte, 1);
}

/** Solta as colunas: a direita continua depois da esquerda. Coluna vazia some. */
export function juntar(tr: Transaction): Transaction {
	const par = tr.doc.child(0);
	const esquerda = par.child(0);
	const direita = par.maybeChild(1);
	const meio = 1 + esquerda.nodeSize;
	if (direita) {
		if (semNada(direita)) tr.delete(meio, meio + direita.nodeSize);
		else if (semNada(esquerda)) tr.delete(1, meio);
		else tr.join(meio);
	}
	const fim = tr.doc.content.size;
	return tr.step(new ReplaceAroundStep(0, fim, 2, fim - 2, Slice.empty, 0, true));
}

export interface BlocoMedido {
	alto: number;
	vazio: boolean;
	/** Pertence ao que vem depois: não pode ficar sozinho no pé da esquerda. */
	rotulo: boolean;
}

/**
 * Onde cortar: colunas equilibradas, de preferência numa linha em branco ou antes de um título.
 * Devolve quantos blocos ficam na esquerda; todos, quando são poucas linhas.
 */
export function ondeCortar(blocos: readonly BlocoMedido[], linha: number): number {
	const soma = (lista: readonly BlocoMedido[]): number => lista.reduce((s, b) => s + b.alto, 0);
	const total = soma(blocos);
	let melhor = blocos.length;
	let custo = Infinity;
	if (total <= linha * 5) return melhor; // poucas linhas não rendem duas colunas
	for (let i = 1; i < blocos.length; i++) {
		const anterior = blocos.slice(0, i).findLast((b) => !b.vazio);
		if (blocos[i].vazio || !anterior || anterior.rotulo) continue;
		const natural = blocos[i - 1].vazio || blocos[i].rotulo;
		const desequilibrio = Math.abs(total - 2 * soma(blocos.slice(0, i)));
		const este = desequilibrio + (natural ? 0 : linha * 4);
		if (este < custo) {
			custo = este;
			melhor = i;
		}
	}
	return melhor;
}

/** Título, linha toda em negrito e linha que termina em ":" pertencem ao que vem depois. */
export function ehRotulo(no: NoDoTexto): boolean {
	if (no.content.size === 0) return false;
	if (no.type.name === 'heading') return true;
	if (no.type.name !== 'paragraph') return false;
	let negrito = true;
	no.forEach((filho) => {
		if (!filho.marks.some((marca) => marca.type.name === 'bold')) negrito = false;
	});
	return negrito || /:\s*$/.test(no.textContent);
}

/** Mede os blocos numa cópia escondida com a largura de uma coluna. */
function medir(editor: Editor): number {
	const { dom } = editor.view;
	const copia = dom.cloneNode(true) as HTMLElement;
	const caixa = document.createElement('div');
	copia.removeAttribute('contenteditable');
	caixa.className = 'obs-medida';
	caixa.append(copia);
	(dom.parentElement ?? document.body).append(caixa);
	const altos = [...copia.children].map((e) => e.getBoundingClientRect().height);
	const linha = parseFloat(getComputedStyle(copia).lineHeight);
	caixa.remove();
	const blocos: BlocoMedido[] = [];
	editor.state.doc.forEach((no, _, i) =>
		blocos.push({ alto: altos[i] ?? 0, vazio: paragrafoVazio(no), rotulo: ehRotulo(no) })
	);
	return ondeCortar(blocos, linha);
}

const enviar = (editor: Editor, tr: Transaction, automatica: boolean): void => {
	tr.setMeta(NAS_COLUNAS, true);
	editor.view.dispatch(
		automatica ? tr.setMeta('addToHistory', false).setMeta(AUTOMATICA, true) : closeHistory(tr)
	);
};

/** Passa para duas colunas. `lado`: tudo fica nesse lado, sem dividir. */
export function dividir(
	editor: Editor,
	{ lado, automatica }: { lado?: 'esquerda' | 'direita'; automatica: boolean }
): void {
	const { doc, tr } = editor.state;
	if (temColunas(doc)) return;
	enviar(editor, separar(tr, lado ? doc.childCount : medir(editor), lado === 'direita'), automatica);
}

export function unir(editor: Editor, { automatica }: { automatica: boolean }): void {
	const { doc, tr } = editor.state;
	if (temColunas(doc)) enviar(editor, juntar(tr), automatica);
}

/** A transação que emenda o primeiro bloco da direita no fim da esquerda; `null` fora da borda. */
function emendar(tr: Transaction, paraTras: boolean): Transaction | null {
	const { $from, empty } = tr.selection;
	if (!empty || $from.depth !== 3 || $from.node(1).type.name !== 'colunas') return null;
	const naBorda = paraTras
		? $from.index(1) === 1 && $from.index(2) === 0 && $from.parentOffset === 0
		: $from.index(1) === 0 &&
			$from.indexAfter(2) === $from.node(2).childCount &&
			$from.parentOffset === $from.parent.content.size;
	const direita = $from.node(1).maybeChild(1);
	if (!naBorda || !direita) return null;
	if (direita.childCount === 1) return juntar(tr);
	const meio = 1 + $from.node(1).child(0).nodeSize;
	const primeiro = direita.child(0);
	tr.delete(meio + 1, meio + 1 + primeiro.nodeSize).insert(meio - 1, primeiro);
	return tr.setSelection(TextSelection.create(tr.doc, paraTras ? meio : $from.pos));
}

export const ComportamentoColunas = Extension.create<{ expandida: () => boolean }>({
	name: 'comportamentoColunas',
	priority: 900,
	addOptions: () => ({ expandida: () => false }),
	addKeyboardShortcuts() {
		// No tamanho normal não se vê a divisão: apagar entre a última linha da esquerda e a primeira
		// da direita tem que emendar as duas, como em qualquer texto.
		const apagar = (paraTras: boolean) => (): boolean => {
			if (this.options.expandida()) return false;
			const tr = emendar(this.editor.state.tr, paraTras);
			if (!tr) return false;
			this.editor.view.dispatch(tr.setMeta(NAS_COLUNAS, true));
			const { commands } = this.editor;
			return paraTras ? commands.joinBackward() : commands.joinForward();
		};
		return { Backspace: apagar(true), Delete: apagar(false) };
	},
	addProseMirrorPlugins() {
		const { expandida } = this.options;
		const intocada = (t: Transaction): boolean =>
			Boolean(t.getMeta(NAS_COLUNAS)) ||
			Boolean(t.getMeta('history$')) ||
			t.getMeta('preventUpdate') !== undefined;
		return [
			new Plugin({
				key: new PluginKey('comportamentoColunas'),
				// Apagar uma seleção que atravessa as colunas pode levar uma delas; no expandido, ela
				// volta vazia.
				appendTransaction(transacoes, velho, novo) {
					if (!transacoes.some((t) => t.docChanged) || transacoes.some(intocada)) return null;
					if (!temColunas(novo.doc)) {
						return expandida() && temColunas(velho.doc)
							? separar(novo.tr, novo.doc.childCount)
							: null;
					}
					if (novo.doc.child(0).childCount !== 1) return null;
					if (!expandida()) return juntar(novo.tr);
					const vazia = novo.schema.nodes.coluna.createAndFill();
					return vazia && novo.tr.insert(novo.doc.content.size - 1, vazia);
				}
			})
		];
	}
});
