/**
 * O editor da Observação, para o computador e o celular. Só entra por `import()`
 * (`carregarEditor`): o Tiptap não pesa em quem apenas lê.
 *
 * Exemplo:
 *   const { criarEditor } = await carregarEditor();
 *   const editor = criarEditor({ elemento, doc: viva.doc, editavel: true, atributos, itens: () => itens,
 *     aoMudar: (doc) => viva.mudar(doc), aoClicarMencao: onMencao });
 */

import { Editor, Extension, type ChainedCommands } from '@tiptap/core';
import { closeHistory, redoDepth, undoDepth } from '@tiptap/pm/history';
import type { ResolvedPos } from '@tiptap/pm/model';
import { EditorState, TextSelection } from '@tiptap/pm/state';
import '../observacao.css';
import type { AcaoDoTexto } from '../comandos';
import { documentoVazio, inicioDaLista } from '../documento';
import { acharItem } from '../itens';
import type {
	DocObservacao,
	ItemDeMencao,
	NomeDeCor,
	NomeDeMarca,
	NoObservacao,
	RefDaMencao
} from '../tipos';
import type { AcaoDaTabela, TamanhoDaTabela } from '../tabela';
import {
	inserirTabela,
	mostrarCelula,
	mudarTabela,
	paragrafoEm,
	tamanhoDaTabela
} from './acoesDaTabela';
import { AUTOMATICA, dividir, ladoVazio, NAS_COLUNAS, temColunas, unir } from './colunas';
import { extensoes } from './extensoes';
import { alternarTitulo } from './formatos';
import { prepararColado } from './htmlColado';
import { comArroba, fecharLista, mencionar } from './mencao';

export type { AcaoDoTexto } from '../comandos';

export interface EstadoDoTexto {
	titulo: boolean;
	negrito: boolean;
	italico: boolean;
	lista: boolean;
	numerada: boolean;
	caixinhas: boolean;
	cor: NomeDeCor | null;
	marca: NomeDeMarca | null;
	podeDesfazer: boolean;
	podeRefazer: boolean;
	duasColunas: boolean;
	/** O tamanho da tabela em que o cursor está. */
	tabela: TamanhoDaTabela | null;
	vazio: boolean;
	ladoVazio: 'esquerda' | 'direita' | null;
	/** Há texto selecionado (a barra flutuante do computador). */
	temSelecao: boolean;
}

export interface OpcoesDoEditor {
	elemento: HTMLElement;
	doc: DocObservacao | null;
	editavel: boolean;
	/** role, aria-*, autocapitalize… */
	atributos: Record<string, string>;
	itens: () => readonly ItemDeMencao[];
	/** Padrão: false. */
	expandida?: () => boolean;
	/** No celular, "sei" minúsculo também abre a lista. */
	gatilho?: 'computador' | 'celular';
	/** Põe a lista na tela e devolve como tirar. Padrão: flutua junto do cursor. */
	montarSugestoes?: (
		caixa: HTMLElement,
		info: { comArroba: boolean; fechar: () => void }
	) => () => void;
	/** Marca o trecho buscado. Padrão: true. */
	realcarBusca?: boolean;
	/** Só por edição da pessoa. */
	aoMudar: (doc: DocObservacao | null, info: { textoMudou: boolean }) => void;
	aoClicarMencao: (ref: RefDaMencao) => void;
	/** A cada transação, e uma vez ao criar. */
	aoEstado?: (estado: EstadoDoTexto) => void;
	aoFocar?: () => void;
	aoDesfocar?: () => void;
	/** Esc que a lista de menções não usou; `true` consome a tecla. */
	aoEsc?: () => boolean;
	/** Leva o cursor à vista; `true` dispensa a rolagem do navegador. */
	aoRolarAteCursor?: () => boolean;
}

export interface EditorDaObservacao {
	readonly dom: HTMLElement;
	readonly focado: boolean;
	executar(acao: AcaoDoTexto): void;
	/** Só com o cursor fora de tabela; a primeira linha é a de títulos. */
	criarTabela(tamanho: TamanhoDaTabela): void;
	/** Só com o cursor numa tabela. */
	mudarTabela(acao: AcaoDaTabela): void;
	pintar(marca: 'corTexto' | 'marcaTexto', cor: string): void;
	tirarCor(): void;
	/** `inicio`: com uma tabela no alto do texto, cria a linha acima dela. */
	focar(onde?: 'inicio' | 'fim' | 'atual' | { x: number; y: number }): void;
	desfocar(): void;
	dividir(op: { lado?: 'esquerda' | 'direita'; automatica: boolean }): void;
	unir(op: { automatica: boolean }): void;
	trocar(doc: DocObservacao | null, op?: { desfazivel?: boolean }): void;
	itensMudaram(): void;
	definirEditavel(sim: boolean): void;
	coordenadasDoCursor(): { top: number; bottom: number };
	coordenadasDaSelecao(): { inicio: DOMRect; fim: DOMRect };
	fecharSugestoes(): void;
	destruir(): void;
}

const VAZIO: DocObservacao = { type: 'doc', content: [{ type: 'paragraph' }] };

/**
 * O JSON a gravar: vazio é `null`, nenhuma lista sai com início que o servidor recusa e as células
 * saem sem os atributos de mesclagem, que ele descarta.
 */
function documentoDe(editor: Editor): DocObservacao | null {
	const doc = editor.getJSON() as DocObservacao;
	if (documentoVazio(doc)) return null;
	const acertar = (no: NoObservacao): void => {
		if (no.type === 'orderedList') no.attrs = { start: inicioDaLista(no.attrs?.start) };
		if (no.type === 'tableCell' || no.type === 'tableHeader') delete no.attrs;
		no.content?.forEach(acertar);
	};
	acertar(doc);
	return doc;
}

/** Em lista dentro de lista, vale a mais próxima do cursor. */
function listaAtual($p: ResolvedPos): string {
	for (let d = $p.depth; d > 0; d--) {
		const { name } = $p.node(d).type;
		if (name.endsWith('List')) return name;
	}
	return '';
}

function lerEstado(editor: Editor): EstadoDoTexto {
	const { state } = editor;
	const { from, to, empty, $from } = state.selection;
	const lista = listaAtual($from);
	return {
		titulo: editor.isActive('heading'),
		negrito: editor.isActive('bold'),
		italico: editor.isActive('italic'),
		lista: lista === 'bulletList',
		numerada: lista === 'orderedList',
		caixinhas: lista === 'taskList',
		cor: editor.getAttributes('corTexto').cor ?? null,
		marca: editor.getAttributes('marcaTexto').cor ?? null,
		podeDesfazer: undoDepth(state) > 0,
		podeRefazer: redoDepth(state) > 0,
		duasColunas: temColunas(state.doc),
		tabela: tamanhoDaTabela(state),
		vazio: documentoVazio(state.doc.toJSON() as DocObservacao),
		ladoVazio: ladoVazio(state.doc),
		temSelecao: !empty && state.doc.textBetween(from, to, '', 'x').trim() !== ''
	};
}

/** Guarda o último nome de cada item, para o texto continuar certo se ele for excluído. */
function atualizarNomes(editor: Editor, itens: readonly ItemDeMencao[]): void {
	const { tr, doc } = editor.state;
	doc.descendants((no, pos) => {
		if (no.type.name !== 'mencao') return;
		const { tipo, id, nome } = no.attrs;
		const item = acharItem(itens, { tipo, id });
		if (item && item.nome !== nome) tr.setNodeAttribute(pos, 'nome', item.nome);
	});
	if (tr.docChanged) {
		editor.view.dispatch(tr.setMeta('addToHistory', false).setMeta(AUTOMATICA, true));
	}
}

/** Espaço em branco de uma coluna: escreve no fim dela, abaixo da tabela se ela for a última. */
function cursorNoFimDaColuna(editor: Editor, evento: MouseEvent): boolean {
	const alvo = evento.target;
	if (!(alvo instanceof HTMLElement) || !alvo.matches('.coluna') || evento.button !== 0) return false;
	if (!editor.isEditable) return false;
	evento.preventDefault();
	const fim = editor.view.posAtDOM(alvo, alvo.childNodes.length);
	const { state } = editor;
	if (state.doc.resolve(fim).nodeBefore?.type.name === 'table') {
		editor.view.dispatch(paragrafoEm(state, fim));
	}
	editor
		.chain()
		.focus(undefined, { scrollIntoView: false })
		.setTextSelection(editor.view.posAtDOM(alvo, alvo.childNodes.length) - 1)
		.run();
	return true;
}

/** Clique logo acima de uma tabela que abre o texto: cria a linha em que escrever. */
function cursorAcimaDaTabela(editor: Editor, evento: MouseEvent): boolean {
	const tabela = editor.view.dom.querySelector(':scope > .tabela:first-child > table');
	if (!tabela || !editor.isEditable || evento.button !== 0) return false;
	if (evento.clientY >= tabela.getBoundingClientRect().top) return false;
	evento.preventDefault();
	focarNoInicio(editor);
	return true;
}

/** Com uma tabela no alto do texto, cria a linha acima dela. */
function focarNoInicio(editor: Editor): void {
	const comTabela = editor.state.doc.firstChild?.type.name === 'table';
	if (comTabela) editor.view.dispatch(paragrafoEm(editor.state, 0));
	editor.commands.focus('start', { scrollIntoView: false });
}

/** Marcar uma caixinha enquanto se lê não põe o cursor no texto nem chama o teclado. */
function marcarSemFoco(editor: Editor, evento: Event): void {
	const caixinha = evento.target;
	if (editor.isFocused || !editor.isEditable) return;
	if (!(caixinha instanceof HTMLInputElement) || caixinha.type !== 'checkbox') return;
	const conteudo = caixinha.closest('li')?.querySelector('div');
	if (!conteudo) return;
	evento.stopPropagation();
	const { state, view } = editor;
	const $p = state.doc.resolve(view.posAtDOM(conteudo, 0));
	for (let d = $p.depth; d > 0; d--) {
		if ($p.node(d).type.name !== 'taskItem') continue;
		view.dispatch(state.tr.setNodeAttribute($p.before(d), 'checked', caixinha.checked));
		return;
	}
}

function acoesDo(editor: Editor, foco: () => ChainedCommands, celular: boolean): Record<AcaoDoTexto, () => void> {
	// No celular, desfazer enquanto se lê não chama o teclado.
	const historico = (): ChainedCommands => (celular ? editor.chain() : foco());
	/** Célula não tem título nem lista. */
	const noBloco = (mudar: () => void) => (): void => {
		if (!tamanhoDaTabela(editor.state)) mudar();
	};
	return {
		titulo: noBloco(() => alternarTitulo(foco(), editor).run()),
		negrito: () => foco().toggleBold().run(),
		italico: () => foco().toggleItalic().run(),
		lista: noBloco(() => foco().toggleBulletList().run()),
		numerada: noBloco(() => foco().toggleOrderedList().run()),
		caixinhas: noBloco(() => foco().toggleTaskList().run()),
		mencionar: () => mencionar(editor),
		desfazer: () => historico().undo().run(),
		refazer: () => historico().redo().run()
	};
}

export function criarEditor(op: OpcoesDoEditor): EditorDaObservacao {
	const celular = op.gatilho === 'celular';
	const desenhos = new Set<() => void>();
	const { montarSugestoes } = op;

	const editor: Editor = new Editor({
		element: op.elemento,
		injectCSS: false,
		content: op.doc ?? VAZIO,
		// Documento que este editor não entende é erro, nunca texto vazio: vazio seria gravado por cima.
		enableContentCheck: true,
		editable: op.editavel,
		extensions: [
			...extensoes({
				itens: op.itens,
				expandida: op.expandida ?? (() => false),
				mencao: { aoClicar: op.aoClicarMencao, desenhos },
				sugestao: {
					celular,
					realce: op.realcarBusca ?? true,
					...(montarSugestoes && {
						montar: (caixa: HTMLElement, { query }: { query: string }) =>
							montarSugestoes(caixa, {
								comArroba: comArroba(query),
								fechar: () => fecharLista(editor.view)
							})
					})
				}
			}),
			// Prioridade mínima: o Esc é antes da lista de menções.
			Extension.create({
				name: 'esc',
				priority: 1,
				addKeyboardShortcuts: () => ({ Escape: () => op.aoEsc?.() ?? false })
			})
		],
		editorProps: {
			attributes: { ...op.atributos, class: `obs-rica ${op.atributos.class ?? ''}`.trim() },
			transformPastedHTML: prepararColado,
			handleScrollToSelection: (view) => {
				mostrarCelula(view);
				return op.aoRolarAteCursor?.() ?? false;
			},
			handleDOMEvents: {
				mousedown: (_, evento) =>
					cursorNoFimDaColuna(editor, evento) || cursorAcimaDaTabela(editor, evento)
			}
		},
		onUpdate: ({ transaction }) => {
			if (transaction.getMeta(AUTOMATICA)) return;
			op.aoMudar(documentoDe(editor), {
				textoMudou: transaction.before.textContent !== editor.state.doc.textContent
			});
		},
		onTransaction: () => op.aoEstado?.(lerEstado(editor)),
		onFocus: () => op.aoFocar?.(),
		onBlur: () => op.aoDesfocar?.()
	});

	const foco = (): ChainedCommands =>
		editor.chain().focus(undefined, { scrollIntoView: false });
	const acoes = acoesDo(editor, foco, celular);
	const aoMarcar = (evento: Event): void => marcarSemFoco(editor, evento);
	// Na captura: antes do ouvinte da própria caixinha, que poria o foco no texto.
	op.elemento.addEventListener('change', aoMarcar, true);
	atualizarNomes(editor, op.itens());
	op.aoEstado?.(lerEstado(editor));

	/** Texto de outra pessoa: começa uma história nova, senão o Desfazer mexeria no texto dela. */
	function trocarSemVolta(doc: DocObservacao): void {
		const { state, view, schema } = editor;
		const novo = schema.nodeFromJSON(doc);
		novo.check();
		const cursor = Math.min(state.selection.from, novo.content.size);
		view.updateState(
			EditorState.create({
				doc: novo,
				plugins: state.plugins,
				selection: TextSelection.near(novo.resolve(cursor))
			})
		);
	}

	function trocarComVolta(doc: DocObservacao): void {
		const { state, view, schema } = editor;
		const novo = schema.nodeFromJSON(doc);
		novo.check();
		const antigo = state.doc.content;
		const de = antigo.findDiffStart(novo.content);
		const fim = antigo.findDiffEnd(novo.content);
		if (de === null || !fim) return;
		// Só o trecho que mudou: o cursor de quem está escrevendo em outro lugar fica onde estava.
		const repetido = Math.max(0, de - Math.min(fim.a, fim.b));
		const tr = state.tr.replace(de, fim.a + repetido, novo.slice(de, fim.b + repetido));
		view.dispatch(closeHistory(tr).setMeta(NAS_COLUNAS, true).setMeta(AUTOMATICA, true));
	}

	return {
		get dom() {
			return editor.view.dom;
		},
		get focado() {
			return editor.isFocused;
		},
		executar: (acao) => acoes[acao](),
		criarTabela(tamanho) {
			foco().run();
			inserirTabela(tamanho)(editor.state, editor.view.dispatch);
			// Um Desfazer para o que se escrever nela, outro para ela.
			editor.view.dispatch(closeHistory(editor.state.tr));
		},
		mudarTabela(acao) {
			foco().run();
			mudarTabela(acao)(editor.state, editor.view.dispatch);
		},
		pintar: (marca, cor) => void foco().setMark(marca, { cor }).run(),
		tirarCor: () => void foco().unsetMark('corTexto').unsetMark('marcaTexto').run(),
		focar(onde = 'atual') {
			if (onde === 'atual') return void foco().run();
			if (onde === 'inicio') return focarNoInicio(editor);
			const ponto = onde === 'fim' ? null : editor.view.posAtCoords({ left: onde.x, top: onde.y });
			if (!ponto) return void editor.commands.focus('end', { scrollIntoView: false });
			editor.commands.focus(ponto.pos, { scrollIntoView: false });
		},
		desfocar: () => void editor.commands.blur(),
		dividir(opcoes) {
			if (!opcoes.automatica) foco().run();
			dividir(editor, opcoes);
		},
		unir(opcoes) {
			if (!opcoes.automatica) foco().run();
			unir(editor, opcoes);
		},
		trocar(doc, { desfazivel = false } = {}) {
			if (desfazivel) trocarComVolta(doc ?? VAZIO);
			else trocarSemVolta(doc ?? VAZIO);
			atualizarNomes(editor, op.itens());
			op.aoEstado?.(lerEstado(editor));
		},
		itensMudaram() {
			atualizarNomes(editor, op.itens());
			desenhos.forEach((desenhar) => desenhar());
		},
		definirEditavel: (sim) => editor.setEditable(sim, false),
		coordenadasDoCursor() {
			const { top, bottom } = editor.view.coordsAtPos(editor.state.selection.head);
			return { top, bottom };
		},
		coordenadasDaSelecao() {
			const { from, to } = editor.state.selection;
			const [inicio, fim] = [from, to].map((pos) => {
				const { left, right, top, bottom } = editor.view.coordsAtPos(pos);
				return new DOMRect(left, top, right - left, bottom - top);
			});
			return { inicio, fim };
		},
		fecharSugestoes: () => fecharLista(editor.view),
		destruir() {
			op.elemento.removeEventListener('change', aoMarcar, true);
			editor.destroy();
		}
	};
}
