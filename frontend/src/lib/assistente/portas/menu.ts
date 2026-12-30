/**
 * Porta `menu`: abre e escolhe nos seletores da página pela mesma via do clique, e desenha a lista,
 * o calendário e o campo das linhas de rascunho, que não são da página.
 */

import { mount, unmount } from 'svelte';
import DatePickerPanel from '$lib/components/DatePickerPanel.svelte';
import { $$, aparece } from './base';
import { fecharMenu, gatilhoAberto, painelDoMenu } from './camadas';
import ListaFlutuante, { type OpcaoDaLista } from './ListaFlutuante.svelte';
import { naPagina } from './tela';

/** Há uma lista, um menu ou um calendário aberto? */
export const listaAberta = (): boolean => gatilhoAberto() !== null;
export const fecharLista = fecharMenu;

/** O nome que a pessoa lê: sem as iniciais do avatar, o caminho da área nem o cargo. */
export function nomeDaOpcao(opcao: Element): string {
	const nome = opcao.querySelector('.font-medium') ?? opcao.querySelector('.truncate') ?? opcao;
	return (nome.textContent ?? '').replace(/\s+/g, ' ').trim();
}

const OPCOES = '[role="option"], [role="menuitem"]';

function opcaoDita(achar: (nomes: string[]) => number): HTMLElement | undefined {
	const painel = painelDoMenu(gatilhoAberto());
	if (!painel || !listaAberta()) return undefined;
	const opcoes = $$(OPCOES, painel).filter(
		(el) => aparece(el) && el.getAttribute('aria-disabled') !== 'true'
	);
	return opcoes[achar(opcoes.map(nomeDaOpcao))];
}

/** O nome da opção que a pessoa disse, sem escolher: `achar(nomes)` devolve o índice. */
export function opcaoNoMenu(achar: (nomes: string[]) => number): string | null {
	const escolhida = opcaoDita(achar);
	return escolhida ? nomeDaOpcao(escolhida) : null;
}

/** Escolhe no menu aberto pelo clique. Diz se escolheu. */
export function escolherNoMenu(achar: (nomes: string[]) => number): boolean {
	const escolhida = opcaoDita(achar);
	if (!escolhida) return false;
	// No seletor de pessoas quem recebe o clique é o botão de dentro da opção.
	(escolhida.querySelector<HTMLElement>(':scope > button') ?? escolhida).click();
	return true;
}

// --- Abrir um campo da página ----------------------------------------------------------

const QUEM_ABRE = [
	'[aria-haspopup="listbox"]',
	'.editable-field',
	'.ph-edit-pen',
	'.ph-add-description',
	'.etapa-comentario-display',
	'.etapa-comentario-placeholder',
	'button[title="Editar descrição"]'
].join();

/** O botão que abre este campo: a lista, o calendário ou o texto. `null` quando ele só mostra. */
export function gatilhoDe(ref: string): HTMLElement | null {
	const campo = naPagina(ref) ?? $$(`[data-ref="${CSS.escape(ref)}"]`).find(aparece);
	const botoes = campo ? $$<HTMLButtonElement>(QUEM_ABRE, campo) : [];
	return botoes.find((botao) => aparece(botao) && !botao.disabled) ?? null;
}

// --- Rascunho -----------------------------------------------------------------------------

let solta: { ancora: HTMLElement; tirar: () => void } | null = null;
let proximo = 0;

function soltar(): void {
	const { ancora, tirar } = solta ?? {};
	solta = null;
	tirar?.();
	ancora?.setAttribute('aria-expanded', 'false');
	ancora?.removeAttribute('aria-controls');
}

function prender(ancora: HTMLElement, tirar: () => void, id = ''): void {
	ancora.setAttribute('aria-haspopup', 'listbox');
	ancora.setAttribute('aria-expanded', 'true');
	if (id) ancora.setAttribute('aria-controls', id);
	solta = { ancora, tirar };
}

/** Clicar de novo no mesmo campo só fecha. */
function fechouAMesma(ancora: HTMLElement): boolean {
	const mesma = solta?.ancora === ancora;
	soltar();
	return mesma;
}

export function abrirMenu(
	ancora: HTMLElement,
	opcoes: readonly OpcaoDaLista[],
	marcado: string | null,
	escolher: (valor: string) => void
): void {
	if (fechouAMesma(ancora)) return;
	const id = `lista-do-rascunho-${++proximo}`;
	const onEscolher = (valor: string): void => {
		soltar();
		escolher(valor);
	};
	const props = { id, ancora, opcoes, marcado, onEscolher, onFechar: soltar };
	const lista = mount(ListaFlutuante, { target: document.body, props });
	prender(ancora, () => void unmount(lista), id);
}

function escolherData(ancora: HTMLElement, rotulo: string, salvar: (valor?: string) => void): void {
	if (fechouAMesma(ancora)) return;
	const onPick = (iso: string): void => {
		soltar();
		salvar(iso);
	};
	const props = { anchor: ancora, value: null, ariaLabel: rotulo, onPick, onClose: soltar };
	const calendario = mount(DatePickerPanel, { target: document.body, props });
	prender(ancora, () => void unmount(calendario));
}

/** Troca o conteúdo do elemento por um campo. Enter ou sair salva; Esc desiste. */
function escrever(
	el: HTMLElement,
	valor: string,
	{ rotulo, dica }: { rotulo: string; dica: string },
	salvar: (valor?: string) => void
): void {
	const antes = [...el.childNodes];
	const campo = document.createElement('input');
	Object.assign(campo, { type: 'text', value: valor, placeholder: dica, className: 'campo-do-rascunho' });
	campo.setAttribute('aria-label', rotulo);
	el.classList.add('escrevendo');
	el.replaceChildren(campo);
	campo.focus({ preventScroll: true });
	let saiu = false;
	const sair = (gravar: boolean): void => {
		if (saiu) return;
		saiu = true;
		el.classList.remove('escrevendo');
		el.replaceChildren(...antes);
		const novo = campo.value.trim();
		salvar(gravar && novo !== valor ? novo : undefined);
	};
	campo.addEventListener('blur', () => sair(true));
	campo.addEventListener('keydown', (evento) => {
		if (evento.key !== 'Enter' && evento.key !== 'Escape') return;
		evento.preventDefault();
		evento.stopPropagation();
		sair(evento.key === 'Enter');
	});
}

export interface OpcoesDoCampo {
	tipo?: 'text' | 'date';
	rotulo?: string;
	dica?: string;
}

/** `salvar(undefined)`: a pessoa desistiu ou não mudou nada. */
export function editar(
	el: HTMLElement,
	valor: string | null,
	salvar: (valor?: string) => void,
	{ tipo = 'text', rotulo = '', dica = '' }: OpcoesDoCampo = {}
): void {
	if (el.classList.contains('escrevendo')) return;
	if (tipo === 'date') escolherData(el, rotulo, salvar);
	else escrever(el, valor ?? '', { rotulo, dica }, salvar);
}
