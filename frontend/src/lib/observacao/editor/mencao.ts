/** Menção dentro do texto: guarda tipo e identificador, mostra sempre o nome atual. */

import { Extension, Node, type Editor, type JSONContent, type Range } from '@tiptap/core';
import type { ResolvedPos } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { Suggestion } from '@tiptap/suggestion';
import { primeiraPalavra } from '../documento';
import { iconeDaMencao } from '../icones';
import { acharItem, buscarItens, buscarSei, GRUPOS } from '../itens';
import type { ItemDeMencao, RefDaMencao, TipoDeMencao } from '../tipos';
import { listaDeSugestoes, type PropsDaLista } from './listaDeSugestoes';

type Itens = () => readonly ItemDeMencao[];

interface AtributosDaMencao extends RefDaMencao {
	nome: string;
}

export interface OpcoesDaMencao {
	itens: Itens;
	aoClicar: (ref: RefDaMencao) => void;
	/** Funções que redesenham cada menção na tela, para quando os itens mudam. */
	desenhos: Set<() => void>;
}

const TIPOS = new Set<string>(GRUPOS.map(({ tipo }) => tipo));

/** Só menção inteira: colada pela metade, o servidor recusaria a gravação toda. */
function atributosColados(e: HTMLElement): AtributosDaMencao | false {
	const { tipo = '', id = '', nome = '' } = e.dataset;
	const umaLinha = nome.replace(/\s+/g, ' ').trim().slice(0, 300);
	return TIPOS.has(tipo) && id && umaLinha
		? { tipo: tipo as TipoDeMencao, id, nome: umaLinha }
		: false;
}

const refDe = ({ tipo, id }: Record<string, unknown>): RefDaMencao => ({
	tipo: tipo as TipoDeMencao,
	id: String(id)
});

export const Mencao = Node.create<OpcoesDaMencao>({
	name: 'mencao',
	group: 'inline',
	inline: true,
	atom: true,
	selectable: false,
	addOptions: () => ({ itens: () => [], aoClicar: () => {}, desenhos: new Set() }),
	addAttributes() {
		const atributo = (campo: keyof AtributosDaMencao) => ({
			default: '',
			rendered: false,
			parseHTML: (e: HTMLElement) => (atributosColados(e) || { [campo]: '' })[campo]
		});
		return { tipo: atributo('tipo'), id: atributo('id'), nome: atributo('nome') };
	},
	parseHTML: () => [{ tag: 'span[data-tipo][data-id]', getAttrs: (e) => (atributosColados(e) ? null : false) }],
	renderHTML({ node }) {
		const nome = acharItem(this.options.itens(), refDe(node.attrs))?.nome ?? node.attrs.nome;
		const { tipo, id } = node.attrs;
		return ['span', { 'data-tipo': tipo, 'data-id': id, 'data-nome': nome }, nome];
	},
	renderText({ node }) {
		return acharItem(this.options.itens(), refDe(node.attrs))?.nome ?? node.attrs.nome;
	},
	addNodeView() {
		const { itens, aoClicar, desenhos } = this.options;
		return ({ node }) => {
			const dom = document.createElement('span');
			let atributos = node.attrs;
			const viva = (): boolean => dom.classList.contains('mencao');
			const desenhar = (): void => desenharMencao(dom, atributos, itens());
			dom.spellcheck = false;
			dom.addEventListener('mousedown', (e) => {
				if (viva() && e.button === 0) e.preventDefault();
			});
			dom.addEventListener('click', () => {
				if (viva()) aoClicar(refDe(atributos));
			});
			desenhos.add(desenhar);
			desenhar();
			return {
				dom,
				ignoreMutation: () => true,
				stopEvent: (e: Event) => viva() && /^(mouse|pointer|click)/.test(e.type),
				update: (novo) => {
					if (novo.type !== node.type) return false;
					atributos = novo.attrs;
					desenhar();
					return true;
				},
				destroy: () => void desenhos.delete(desenhar)
			};
		};
	}
});

/** O mesmo desenho de `ObservacaoLeitura`: ícone preso à primeira palavra; sem o item, só o nome. */
function desenharMencao(
	dom: HTMLElement,
	atributos: Record<string, unknown>,
	itens: readonly ItemDeMencao[]
): void {
	const ref = refDe(atributos);
	const item = acharItem(itens, ref);
	// Como na leitura: a tela acha a menção por aqui (a janela do documento nasce dela).
	Object.assign(dom.dataset, { tipo: ref.tipo, id: ref.id });
	dom.className = item ? 'mencao' : '';
	dom.title = item && (item.tipo === 'data' || item.tipo === 'area') ? (item.detalhe ?? '') : '';
	if (!item) {
		dom.removeAttribute('role');
		dom.textContent = String(atributos.nome);
		return;
	}
	const [primeira, resto] = primeiraPalavra(item.nome);
	const junto = document.createElement('span');
	junto.className = 'junto';
	junto.innerHTML = iconeDaMencao(item); // desenho fixo; o nome entra como texto
	junto.append(primeira);
	dom.setAttribute('role', 'link');
	dom.replaceChildren(junto, resto);
}

// --- Quando sugerir -------------------------------------------------------------

const COM_ARROBA = /(?:^|[\s(["'“\ufffc])(@[^@\ufffc]{0,60})$/;
/** "SEI" em maiúsculas basta; "sei" é palavra comum e só vale seguido de número. */
const SEM_ARROBA =
	/(?:^|[\s(["'“\ufffc])(SEI(?:-|[-\s]?\d[\d/.-]*)?|sei[-\s]?\d[\d/.-]*|\d{4}[\d/-]*)$/;
/** O iPhone põe maiúscula na primeira letra sozinho, e a faixa não atrapalha: "sei" vale de todo jeito. */
const SEM_ARROBA_NO_CELULAR = /(?:^|[\s(["'“\ufffc])(SEI(?:-|[-\s]?\d[\d/.-]*)?|\d{4}[\d/-]*)$/i;

export const comArroba = (texto: string): boolean => texto.startsWith('@');

/** O trecho antes do cursor que pede a lista, ou `null`: `gatilhoEm('ver SEI 4300')` → `'SEI 4300'` */
export function gatilhoEm(antes: string, celular = false): string | null {
	const semArroba = celular ? SEM_ARROBA_NO_CELULAR : SEM_ARROBA;
	return (COM_ARROBA.exec(antes) ?? semArroba.exec(antes))?.[1] ?? null;
}

interface EstadoDaSugestao {
	active: boolean;
	range: Range;
}

const chave = new PluginKey<EstadoDaSugestao>('sugestao');
const chaveFechadas = new PluginKey<number[]>('sugestoesFechadas');

/** Fecha a lista e não reabre naquele ponto, como o Esc. */
export function fecharLista(view: EditorView): void {
	if (chave.getState(view.state)?.active) {
		view.dispatch(view.state.tr.setMeta(chave, { exit: true }));
	}
}

/**
 * Pontos em que a pessoa fechou a lista com Esc. O Suggestion esquece isso assim que o cursor sai
 * dali (ou em "SEI 4300", no espaço), e a lista reabriria.
 */
const fechadas = (): Plugin<number[]> =>
	new Plugin<number[]>({
		key: chaveFechadas,
		state: {
			init: () => [],
			apply(tr, antes, velho) {
				const mapeadas = tr.docChanged
					? antes
							.map((ponto) => tr.mapping.mapResult(ponto, 1))
							.filter((r) => !r.deletedAfter)
							.map((r) => r.pos)
					: antes;
				const aberta = tr.getMeta(chave)?.exit ? chave.getState(velho) : undefined;
				return aberta?.active ? [...mapeadas, aberta.range.from] : mapeadas;
			}
		}
	});

export interface OpcoesDaSugestao {
	itens: Itens;
	celular: boolean;
	/** Marca o trecho que está sendo buscado. */
	realce: boolean;
	montar: (caixa: HTMLElement, props: PropsDaLista) => () => void;
}

export const Sugestao = Extension.create<OpcoesDaSugestao>({
	name: 'sugestao',
	priority: 1000,
	addOptions: () => ({
		itens: () => [],
		celular: false,
		realce: true,
		montar: (caixa, props) => props.mount(caixa)
	}),
	addProseMirrorPlugins() {
		const { editor, options } = this;
		const opcoes = (texto: string): ItemDeMencao[] =>
			comArroba(texto)
				? buscarItens(options.itens(), texto.slice(1))
				: buscarSei(options.itens(), texto);
		const acharGatilho = ({ $position: p }: { $position: ResolvedPos }) => {
			if (!p.parent.isTextblock) return null;
			const texto = gatilhoEm(
				p.parent.textBetween(0, p.parentOffset, undefined, '\ufffc'),
				options.celular
			);
			if (!texto || opcoes(texto).length === 0) return null;
			return { range: { from: p.pos - texto.length, to: p.pos }, query: texto, text: texto };
		};
		const sugestao = Suggestion<ItemDeMencao, ItemDeMencao>({
			editor,
			pluginKey: chave,
			char: '@',
			allowSpaces: true,
			findSuggestionMatch: acharGatilho,
			decorationClass: 'buscando',
			allow: ({ state, range }) => !chaveFechadas.getState(state)?.includes(range.from),
			// Só ao escrever: passar o cursor por um "SEI" antigo não abre nada.
			shouldShow: ({ transaction: tr }) =>
				chave.getState(editor.state)?.active === true ||
				(tr.docChanged && editor.isFocused && !tr.getMeta('history$')),
			items: ({ query }) => opcoes(query),
			command: ({ editor: e, range, props: item }) => aceitar(e, range, item),
			render: () =>
				listaDeSugestoes({ celular: options.celular, opcoes, comArroba, montar: options.montar })
		});
		if (!options.realce) delete sugestao.props.decorations;
		return [fechadas(), sugestao];
	}
});

function aceitar(editor: Editor, range: Range, { tipo, id, nome }: ItemDeMencao): void {
	const $fim = editor.state.doc.resolve(range.to);
	const { parent, parentOffset } = $fim;
	const depois = parent.textBetween(parentOffset, parent.content.size, undefined, '\ufffc');
	const novo: JSONContent[] = [{ type: 'mencao', attrs: { tipo, id, nome } }];
	if (!/^[\s.,;:!?)]/.test(depois)) novo.push({ type: 'text', text: ' ' });
	editor.chain().focus(undefined, { scrollIntoView: false }).insertContentAt(range, novo).run();
}

/** Botão "Mencionar": põe um "@" no cursor, com espaço antes se preciso (ele só abre no começo de palavra). */
export function mencionar(editor: Editor): void {
	editor
		.chain()
		.focus(undefined, { scrollIntoView: false })
		.command(({ tr, state }) => {
			const { to } = state.selection;
			const $p = state.doc.resolve(to);
			const antes = $p.parent.textBetween(0, $p.parentOffset, undefined, ' ');
			if (antes.endsWith('@')) tr.delete(to - 1, to); // já havia um "@" solto: usa o mesmo lugar
			const base = antes.replace(/@$/, '');
			tr.insertText(`${/\S$/.test(base) ? ' ' : ''}@`, tr.mapping.map(to));
			return true;
		})
		.run();
}
