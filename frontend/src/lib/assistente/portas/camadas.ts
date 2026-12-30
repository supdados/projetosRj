/**
 * O que está aberto por cima da página, de baixo para cima. É a ordem em que "fecha" fecha, "desce"
 * rola e a prioridade conta as janelas; o modo Desenvolvedor lê os mesmos nomes.
 *
 * Tudo é lido da página: nada aqui guarda estado que possa envelhecer.
 */

import { ponteAtual } from '../ponte/atual';
import { $$, aparece, visivel } from './base';

export type NomeDaCamada =
	| 'observacao'
	| 'previa'
	| 'tarefas'
	| 'historico'
	| 'relacionados'
	| 'compartilhar'
	| 'importar'
	| 'reuniao'
	| 'documento'
	| 'arquivar'
	| 'tarefa'
	| 'anexos'
	| 'janela'
	| 'sei'
	| 'menu'
	| 'confirmacao';

export interface Camada {
	nome: NomeDaCamada;
	el: HTMLElement;
	/** Conta como janela: o que está atrás dela não é visto nem apontado. */
	janela: boolean;
}

/** Como a pessoa a conhece, para a IA e para o modo Desenvolvedor. */
export const NOMES_DAS_CAMADAS: Record<NomeDaCamada, string> = {
	observacao: 'Observação expandida',
	previa: 'Prévia dos documentos',
	tarefas: 'Tarefas da etapa',
	historico: 'Histórico',
	relacionados: 'Projetos relacionados',
	compartilhar: 'Compartilhar',
	importar: 'Importar modelo',
	reuniao: 'Reunião',
	documento: 'Documento aberto',
	arquivar: 'Arquivar concluídas',
	tarefa: 'Detalhe da tarefa',
	anexos: 'Anexos da tarefa',
	janela: 'Janela',
	sei: 'Processos SEI',
	menu: 'Menu aberto',
	confirmacao: 'Confirmação'
};

/** Os diálogos do app, na ordem em que um pode ficar por cima do outro. */
export const DIALOGOS: readonly [NomeDaCamada, string][] = [
	['previa', '.previa.aberta'],
	['tarefas', '[aria-labelledby="stage-quick-add-title"]'],
	['historico', '[aria-labelledby="project-history-title"]'],
	['relacionados', '[aria-labelledby="projetos-relacionados-title"]'],
	['compartilhar', '[aria-labelledby="compartilhar-titulo"]'],
	['importar', '[aria-labelledby="import-model-title"]'],
	['reuniao', '[aria-labelledby="calendar-event-title"]'],
	['documento', '.janela.aberta'],
	['arquivar', '[aria-labelledby="archive-finalizadas-title"]'],
	['tarefa', '[aria-labelledby="task-drawer-title"]'],
	['anexos', '[role="dialog"][aria-label^="Anexos"]']
];

const DO_ASSISTENTE = '.assistente, .marcas, #desenvolvedor, body > .confirma';
const LISTA_DO_SEI = '[role="group"][aria-label="Processos SEI do projeto"]';

/** Quem abriu a lista, o menu ou o calendário que está à mostra. */
export const GATILHO_ABERTO = [
	'[aria-haspopup="listbox"][aria-expanded="true"]',
	'[aria-haspopup="menu"][aria-expanded="true"]',
	'.editable-field[aria-expanded="true"]',
	'.composer-date-trigger[aria-expanded="true"]',
	'#import-model-start[aria-expanded="true"]',
	'.comandos .cor > [aria-expanded="true"]'
].join();

export const gatilhoAberto = (): HTMLElement | null =>
	$$(GATILHO_ABERTO).find((el) => aparece(el) && !el.closest(DO_ASSISTENTE)) ?? null;

/** O painel que o gatilho abriu: a lista, o calendário ou o menu. */
export function painelDoMenu(gatilho = gatilhoAberto()): HTMLElement | null {
	const controla = gatilho?.getAttribute('aria-controls');
	const daLista = controla ? document.getElementById(controla) : null;
	if (aparece(daLista)) return daLista;
	return visivel(
		'.arp-panel, .datepick-panel, .z-dropdown[role="listbox"], .opcoes [role="menu"], .date-context-menu, .comandos .cor > .menu'
	);
}

/** Uma gaveta que está indo embora continua na página até a animação acabar: o Svelte a põe `inert`. */
const ficando = (el: HTMLElement): boolean => aparece(el) && !el.inert;

function dialogos(): Camada[] {
	const conhecidos = DIALOGOS.flatMap(([nome, seletor]) =>
		$$(seletor)
			.filter(ficando)
			.map((el) => ({ nome, el, janela: true }))
	);
	const outros = $$('[role="dialog"]')
		.filter((el) => ficando(el) && !el.matches('.datepick-panel') && !el.closest(DO_ASSISTENTE))
		.filter((el) => !conhecidos.some((c) => c.el === el || el.matches('.previa, .janela')))
		.map((el) => ({ nome: 'janela' as const, el, janela: true }));
	return [...conhecidos, ...outros];
}

/** De baixo para cima; vazio quando só há a página. */
export function camadas(): Camada[] {
	const lista: Camada[] = [];
	const obs = visivel('[data-ref="projeto.observacao"]');
	if (obs && ponteAtual()?.tela.observacao.expandida()) {
		lista.push({ nome: 'observacao', el: obs, janela: false });
	}
	lista.push(...dialogos());
	const sei = visivel(LISTA_DO_SEI);
	if (sei) lista.push({ nome: 'sei', el: sei, janela: false });
	const gatilho = gatilhoAberto();
	const solto = visivel('.date-context-menu');
	const menu = gatilho ? (painelDoMenu(gatilho) ?? gatilho) : solto;
	if (menu) lista.push({ nome: 'menu', el: menu, janela: false });
	$$('[role="alertdialog"]')
		.filter((el) => ficando(el) && !el.closest(DO_ASSISTENTE))
		.forEach((el) => lista.push({ nome: 'confirmacao', el, janela: true }));
	return lista;
}

export const camadaDeCima = (): Camada | null => camadas().at(-1) ?? null;

/** As janelas abertas, na ordem em que cobrem a página. */
export const janelas = (): Camada[] => camadas().filter((c) => c.janela);

/** Fecha a lista, o menu ou o calendário aberto, pelo mesmo clique da pessoa. */
export function fecharMenu(): boolean {
	const gatilho = gatilhoAberto();
	if (gatilho instanceof HTMLInputElement) {
		gatilho.blur(); // o combo da EEGD vira um campo enquanto está aberto, e fecha ao perder o foco
		return true;
	}
	const fundo = visivel('.date-menu-backdrop');
	(gatilho ?? fundo)?.click();
	return !!(gatilho ?? fundo);
}

/** Fecha como a pessoa fecharia: pelo botão da própria camada. */
export function fecharCamada({ nome, el }: Camada): void {
	const tela = ponteAtual()?.tela;
	if (nome === 'menu') return void fecharMenu();
	if (nome === 'sei') return void document.getElementById('project-sei')?.click();
	if (nome === 'observacao') return void tela?.observacao.encolher();
	if (nome === 'previa' || nome === 'documento') return tela?.documentos.fechar();
	const botao =
		nome === 'confirmacao'
			? el.querySelector('button') // "Cancelar" é sempre o primeiro
			: visivel('[aria-label^="Fechar"]', el);
	if (botao) return botao.click();
	el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
}

const CAMPO_DE_TEXTO = 'input, textarea, [contenteditable="true"]';

/** A pessoa está com texto por gravar dentro dela? Então ela não é fechada para mostrar outra coisa. */
export function temTextoAberto({ el }: Camada): boolean {
	const campo = document.activeElement;
	if (!(campo instanceof HTMLElement) || !el.contains(campo) || !campo.matches(CAMPO_DE_TEXTO)) {
		return false;
	}
	const texto = 'value' in campo ? String(campo.value) : campo.textContent;
	return !!texto?.trim();
}
