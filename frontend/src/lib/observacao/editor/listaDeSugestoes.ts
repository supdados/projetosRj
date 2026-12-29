/** A lista de menções que aparece ao escrever "@", "SEI" ou um número de processo. */

import type { SuggestionProps, SuggestionOptions } from '@tiptap/suggestion';
import { iconeDaMencao } from '../icones';
import { GRUPOS } from '../itens';
import type { ItemDeMencao } from '../tipos';

export type PropsDaLista = SuggestionProps<ItemDeMencao, ItemDeMencao>;

export interface OpcoesDaLista {
	celular: boolean;
	opcoes: (texto: string) => ItemDeMencao[];
	comArroba: (texto: string) => boolean;
	/** Põe a caixa na tela e devolve como tirá-la. */
	montar: (caixa: HTMLElement, props: PropsDaLista) => () => void;
}

const ID = 'obs-sugestoes';
const idDaOpcao = (n: number): string => `${ID}-${n}`;

function criarOpcao(item: ItemDeMencao, n: number): HTMLElement {
	const opcao = document.createElement('div');
	opcao.setAttribute('role', 'option');
	opcao.id = idDaOpcao(n);
	opcao.dataset.n = String(n);
	opcao.innerHTML = iconeDaMencao(item); // desenho fixo; os textos entram como texto
	const nome = document.createElement('span');
	nome.textContent = item.nome;
	opcao.append(nome);
	if (item.detalhe) {
		const detalhe = document.createElement('small');
		detalhe.textContent = item.detalhe;
		opcao.append(detalhe);
	}
	return opcao;
}

function criarGrupos(itens: readonly ItemDeMencao[]): HTMLElement[] {
	return GRUPOS.flatMap(({ tipo, titulo }) => {
		const doGrupo = itens.flatMap((item, n) => (item.tipo === tipo ? [criarOpcao(item, n)] : []));
		if (doGrupo.length === 0) return [];
		const grupo = document.createElement('div');
		grupo.setAttribute('role', 'group');
		grupo.setAttribute('aria-label', titulo);
		const cabeca = document.createElement('div');
		cabeca.className = 'grupo';
		cabeca.setAttribute('aria-hidden', 'true');
		cabeca.textContent = titulo;
		grupo.append(cabeca, ...doGrupo);
		return [grupo];
	});
}

/** Rola só a lista: `scrollIntoView` levaria a página junto. */
function rolarAte(caixa: HTMLElement, opcao: Element): void {
	const o = opcao.getBoundingClientRect();
	const c = caixa.getBoundingClientRect();
	if (o.top < c.top + 30) caixa.scrollTop -= c.top + 30 - o.top;
	else if (o.bottom > c.bottom - 5) caixa.scrollTop += o.bottom - c.bottom + 5;
}

type Desenhista = ReturnType<
	NonNullable<SuggestionOptions<ItemDeMencao, ItemDeMencao>['render']>
>;

export function listaDeSugestoes(op: OpcoesDaLista): Desenhista {
	let caixa: HTMLElement | null = null;
	let soltar: (() => void) | null = null;
	let atual: PropsDaLista;
	let itens: ItemDeMencao[] = [];
	/** Sem "@" nada nasce escolhido: Enter só quebra a linha. */
	let escolhido = -1;

	function marcar(n: number): void {
		escolhido = n;
		const { dom } = atual.editor.view;
		if (n < 0) dom.removeAttribute('aria-activedescendant');
		else dom.setAttribute('aria-activedescendant', idDaOpcao(n));
		caixa?.querySelectorAll<HTMLElement>('[role=option]').forEach((opcao) => {
			const ehEla = opcao.dataset.n === String(n);
			opcao.setAttribute('aria-selected', String(ehEla));
			if (ehEla && caixa) rolarAte(caixa, opcao);
		});
	}

	function desenhar(): void {
		itens = op.opcoes(atual.query);
		caixa?.replaceChildren(...criarGrupos(itens));
		if (caixa) caixa.scrollTop = 0;
		marcar(op.comArroba(atual.query) ? 0 : -1);
	}

	function aceitar(n: number): boolean {
		const item = itens[n];
		if (item) atual.command(item);
		return true;
	}

	function criarCaixa(): HTMLElement {
		const nova = document.createElement('div');
		nova.className = 'obs-sugestoes';
		nova.classList.toggle('celular', op.celular);
		nova.classList.toggle('faixa', op.celular && !op.comArroba(atual.query));
		nova.id = ID;
		nova.setAttribute('role', 'listbox');
		nova.setAttribute('aria-label', 'Mencionar');
		nova.addEventListener('mousedown', (e) => e.preventDefault()); // o cursor continua no texto
		nova.addEventListener('click', (e) => {
			const opcao = (e.target as Element).closest<HTMLElement>('[data-n]');
			if (opcao) aceitar(Number(opcao.dataset.n));
		});
		return nova;
	}

	return {
		onStart(props) {
			atual = props;
			caixa = criarCaixa();
			props.editor.view.dom.setAttribute('aria-controls', ID);
			desenhar();
			soltar = op.montar(caixa, props);
		},
		onUpdate(props) {
			const mudou = props.query !== atual.query;
			atual = props;
			if (mudou) desenhar();
		},
		onKeyDown({ event }) {
			const ultimo = itens.length - 1;
			if (event.key === 'ArrowDown') {
				marcar(escolhido >= ultimo ? 0 : escolhido + 1);
				return true;
			}
			if (event.key === 'ArrowUp') {
				if (escolhido < 0) return false;
				if (escolhido > 0) marcar(escolhido - 1);
				else marcar(op.comArroba(atual.query) ? ultimo : -1);
				return true;
			}
			if (event.shiftKey) return false;
			if (event.key === 'Tab') return aceitar(Math.max(escolhido, 0));
			return event.key === 'Enter' && escolhido >= 0 ? aceitar(escolhido) : false;
		},
		onExit(props) {
			const { dom } = props.editor.view;
			dom.removeAttribute('aria-controls');
			dom.removeAttribute('aria-activedescendant');
			soltar?.();
			caixa?.remove();
			caixa = soltar = null;
		}
	};
}
