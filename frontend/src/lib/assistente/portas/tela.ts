/**
 * Porta `tela`: acha na página real os itens de que o cérebro fala. Os elementos trazem `data-ref`:
 * `e12`, `e12.status`, `t34.prioridade`, `d5`, `link:github`, e os campos do projeto com
 * `projeto.` na frente (`projeto.titulo`); para o cérebro, estes são só `titulo`.
 */

import { tick } from 'svelte';
import { ponteAtual } from '../ponte/atual';
import type { PonteDoProjeto } from '../ponte/tipos';
import { $$, aparece, calmo, visivel } from './base';
import { camadas, fecharCamada, gatilhoAberto, janelas, temTextoAberto } from './camadas';
import { aoMudar, atual, etapaDaTarefa, idReal, tab } from './loja';

/** Abrir a gaveta nunca segura o pedido: passado isto, a seta fica na pílula da etapa. */
const ESPERA_DA_GAVETA_MS = 1500;
/** Respiro entre o item e a borda da área que rola. */
const FOLGA = 12;

const ITEM = /^[etd]\d+$/;

// --- O último item mexido -------------------------------------------------------

let ultimo: string | null = null;
export const ultimoMexido = (): string | null => ultimo;
export const marcarMexido = (ref: string | null): void => {
	ultimo = ref;
};

// --- Achar ------------------------------------------------------------------------

const comRef = (ref: string): HTMLElement[] =>
	$$(`[data-ref="${CSS.escape(ref)}"]`).filter(aparece);

const APELIDOS: Record<string, string> = {
	projeto: 'projeto.titulo',
	link: 'link:novo'
};

/** O elemento da própria coisa, se ela está à mostra agora. O de uma janela aberta vem primeiro. */
export function exato(ref: string): HTMLElement | null {
	const real = idReal(ref);
	const nome = real.startsWith('SEI') ? 'projeto.sei' : (APELIDOS[real] ?? real);
	const achados = [...comRef(nome), ...comRef(`projeto.${nome}`)];
	const janela = janelas().at(-1)?.el;
	return achados.find((el) => janela?.contains(el)) ?? achados[0] ?? null;
}

/** Com a gaveta da etapa aberta, quem a representa é o título da gaveta, e não a linha coberta. */
function naGaveta(etapa: string, campo?: string): HTMLElement | null {
	const aberta = ponteAtual()?.tela.gavetaAberta();
	if (aberta == null || `e${aberta}` !== etapa || !janelas().some((j) => j.nome === 'tarefas')) return null;
	return (campo === 'inicio' || campo === 'fim' ? exato(`${etapa}.datas`) : null) ?? exato(etapa);
}

/** A menção a este documento que se vê agora no texto da observação. */
export function mencaoAVista(ref: string): HTMLElement | null {
	const id = idReal(ref).slice(1);
	const mencoes = $$(`.mencao[data-tipo="documento"][data-id="${CSS.escape(id)}"]`);
	return mencoes.find((el) => aparece(el) && noVao(el)) ?? null;
}

/** Onde a coisa mora quando ela não está à mostra: a tarefa, na pílula; o documento, no botão. */
function lugarDe(ref: string): HTMLElement | null {
	const [id] = ref.split('.');
	if (id[0] === 't' && ITEM.test(id)) {
		const etapa = etapaDaTarefa(id)?.id;
		if (!etapa) return null;
		// Acabou de nascer: enquanto a lista não chega, o lugar dela é a linha de criar.
		const nascendo = naGaveta(etapa) && exato(`${etapa}.nova-tarefa`);
		return nascendo ?? naGaveta(etapa) ?? exato(`${etapa}.tarefas`) ?? exato(etapa);
	}
	if (id[0] === 'd' && ITEM.test(id)) return mencaoAVista(id) ?? exato('documentos');
	if (ref !== id) return exato(id) ?? lugarDe(id);
	if (id[0] === 'e' && ITEM.test(id)) return exato('nova'); // etapa que ainda não chegou à tabela
	if (ref.startsWith('link:')) return exato('link:novo');
	if (ref === 'nova') return document.getElementById('project-stages-title');
	return ref === 'concluir' ? exato('titulo') : null;
}

/**
 * Elemento de um item da tela; na falta dele, o lugar onde ele mora. Aceita `css:` + seletor.
 *
 * Exemplo: `elemento('e12.fim')`, `elemento('t34')`, `elemento('css:.rascunho')`
 */
export function elemento(ref: string | null | undefined): HTMLElement | null {
	if (!ref) return null;
	if (ref.startsWith('css:')) return visivel(ref.slice(4));
	const nome = idReal(ref);
	const [id, campo] = nome.split('.');
	return (id[0] === 'e' && ITEM.test(id) && naGaveta(id, campo)) || exato(nome) || lugarDe(nome);
}

/** A linha ou célula da tabela, mesmo com a gaveta por cima: é nela que se clica. */
export function naPagina(ref: string): HTMLElement | null {
	const nome = idReal(ref);
	const achados = [...comRef(nome), ...comRef(`projeto.${nome}`)];
	return achados.find((el) => !el.closest('[role="dialog"]')) ?? null;
}

// --- De quem é este elemento ------------------------------------------------------------

/** Botões que não são item nem campo: apontar para eles não diz de que se fala. */
const SEM_DONO = new Set(['nova', 'opcoes', 'relacionados', 'importar', 'concluir', 'documentos', 'link:novo']);

/** A menção no texto também é o item. */
function refDaMencao(el: Element): string | null {
	const no = el.closest<HTMLElement>('.mencao[data-tipo][data-id]');
	if (!no) return null;
	const { tipo = '', id = '' } = no.dataset;
	const letra = { etapa: 'e', tarefa: 't', documento: 'd' }[tipo];
	if (letra) return letra + id;
	const data = /^(inicio|fim)-(\d+)$/.exec(id);
	if (tipo === 'data') return data ? `e${data[2]}.${data[1]}` : 'datas';
	return tipo === 'link' && !id.startsWith('url:') ? `link:${id}` : null;
}

/** De que item ou campo é este elemento: `e12.status`, `titulo`; `null` fora de qualquer um. */
export function refDe(el: Element | null | undefined): string | null {
	if (!el) return null;
	const mencao = refDaMencao(el);
	if (mencao) return mencao;
	const ref = el.closest<HTMLElement>('[data-ref]')?.dataset.ref?.replace(/^projeto\./, '');
	if (!ref || SEM_DONO.has(ref)) return null;
	return ref[0] === 'd' && ITEM.test(ref) && el.closest('.excluir') ? `${ref}.lixeira` : ref;
}

/** O que está debaixo do ponto (x, y). */
export const refEm = (x: number, y: number): string | null => refDe(document.elementFromPoint(x, y));

/** O campo de quem é o menu aberto: `{ campo: 'responsaveis', dono: 'e12' }`; do projeto, dono nulo. */
export function campoDoMenu(): { campo: string; dono: string | null } | null {
	const ref = refDe(gatilhoAberto());
	if (!ref) return null;
	const [id, campo] = ref.split('.');
	return ITEM.test(id) ? { campo: campo ?? 'nome', dono: id } : { campo: ref, dono: null };
}

// --- A área que rola ------------------------------------------------------------------------

export const pagina = (): HTMLElement =>
	ponteAtual()?.tela.rolagem ?? document.querySelector('main') ?? document.documentElement;

export interface Area {
	rolo: HTMLElement;
	/** Onde ela começa a ser vista agora, descontado o resumo do projeto. */
	topo: number;
	/** O mesmo depois de rolar: descendo a página, o resumo aparece. */
	topoDepois: number;
	fim: number;
}

const RESUMO = '.project-compact-header';

function areaDaPagina(el: Element | null): Area {
	const rolo = pagina();
	const { top, bottom } = rolo.getBoundingClientRect();
	const resumo = document.querySelector<HTMLElement>(RESUMO);
	const doCabecalho = !!el?.closest('.project-header');
	const base = resumo ? resumo.offsetTop + resumo.offsetHeight : top;
	const topo = resumo?.matches('.is-visible') ? Math.max(top, base) : top;
	return { rolo, topo, topoDepois: doCabecalho ? top : Math.max(top, base), fim: bottom };
}

const rolaDeCima = (el: Element): boolean =>
	/auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 2;

/** Quem rola para mostrar este elemento; `null` se ele está preso à janela (gaveta, prévia). */
export function areaDe(el: Element): Area | null {
	const raiz = pagina();
	for (let no = el.parentElement; no && no !== document.body; no = no.parentElement) {
		if (no === raiz) return areaDaPagina(el);
		if (rolaDeCima(no)) {
			const { top, bottom } = no.getBoundingClientRect();
			return { rolo: no as HTMLElement, topo: top, topoDepois: top, fim: bottom };
		}
		if (getComputedStyle(no).position === 'fixed') return null;
	}
	return null;
}

/** A tabela de etapas rola para o lado em janela estreita. */
export function mostrarDeLado(el: Element): void {
	const r = el.getBoundingClientRect();
	for (let no = el.parentElement; no && no !== pagina(); no = no.parentElement) {
		if (no.scrollWidth <= no.clientWidth + 2 || !/auto|scroll/.test(getComputedStyle(no).overflowX)) continue;
		const area = no.getBoundingClientRect();
		if (r.width > area.width) no.scrollLeft = 0;
		else if (r.left < area.left) no.scrollLeft += r.left - area.left - FOLGA;
		else if (r.right > area.right) no.scrollLeft += r.right - area.right + FOLGA;
		return;
	}
}

/** O meio do item aparece agora, sem nada por cima? O que só tem o lugar à mostra não conta. */
export function aVista(ref: string): boolean {
	const el = exato(ref);
	return el ? noVao(el) : ref[0] === 'd' && mencaoAVista(ref) !== null;
}

/** O meio do elemento está no pedaço da área que se vê. */
function noVao(el: Element): boolean {
	const { top, bottom, height } = el.getBoundingClientRect();
	const meio = (top + bottom) / 2;
	const { topo, fim } = areaDe(el) ?? { topo: 0, fim: innerHeight };
	return height > 0 && meio > topo && meio < Math.min(fim, innerHeight);
}

/** Tira da frente as janelas que tapam o item. Texto da pessoa por gravar segura a janela. */
export function descobrir(el: Element): void {
	for (const camada of camadas().reverse()) {
		if (camada.el.contains(el) || !camada.janela || temTextoAberto(camada)) return;
		fecharCamada(camada);
	}
}

// --- Tarefas: a gaveta mostra uma etapa por vez ---------------------------------------------

const etapaAberta = (): string | null => {
	const id = ponteAtual()?.tela.gavetaAberta();
	return id == null ? null : `e${id}`;
};

/** As etapas com as tarefas à mostra, como o cérebro as conhece: um conjunto, aqui de uma só. */
export const tarefasAbertas = {
	has: (id: string): boolean => id === etapaAberta(),
	get size(): number {
		return etapaAberta() ? 1 : 0;
	},
	delete(id: string): void {
		if (id === etapaAberta()) this.clear();
	},
	/** Fecha pelo botão da gaveta: com uma tarefa digitada, é ela quem pergunta se descarta. */
	clear(): void {
		const gaveta = camadas().find((c) => c.nome === 'tarefas');
		if (gaveta) fecharCamada(gaveta);
	},
	*[Symbol.iterator](): Generator<string> {
		const id = etapaAberta();
		if (id) yield id;
	}
};

const pausa = (ms: number): Promise<false> => new Promise((ok) => setTimeout(() => ok(false), ms));

/** Por que a gaveta desta etapa não abre; `null` quando ela abre. Quem só lê não tem a pílula. */
export const motivoParaNaoAbrir = (etapa: string): string | null =>
	naPagina(`${etapa}.tarefas`)?.querySelector('.etapa-task-pill')
		? null
		: 'As tarefas não abrem em projeto somente leitura.';

/** Abre a gaveta da etapa (ou da etapa da tarefa) e espera as linhas; diz se elas estão à mostra. */
export async function abrirTarefas(ref: string): Promise<boolean> {
	const ponte = ponteAtual();
	const etapa = ref[0] === 't' ? etapaDaTarefa(ref) : tab.etapas[ref];
	if (!ponte || !etapa) return false;
	if (tarefasAbertas.has(etapa.id)) return true;
	if (motivoParaNaoAbrir(etapa.id)) return false;
	const abriu = ponte.tela.abrirGaveta(Number(etapa.id.slice(1))).then(() => true);
	return Promise.race([abriu, pausa(ESPERA_DA_GAVETA_MS)]);
}

// --- SEI ---------------------------------------------------------------------------------------

const botaoDoSei = (): HTMLElement | null => document.getElementById('project-sei');

export const seisAbertos = (): boolean => botaoDoSei()?.getAttribute('aria-expanded') === 'true';

/** Com um número só, ou nenhum, não há lista: o campo já mostra tudo. */
export function abrirSeis(sim: boolean): void {
	if (sim === seisAbertos() || (sim && !atual()?.sei.length)) return;
	botaoDoSei()?.click();
}

// --- Vida ----------------------------------------------------------------------------------------

/** A página já mostra o que mudou nos dados. `pintou` é o sinal que o rascunho espera. */
export function mostrar(): void {
	void tick().then(() => document.dispatchEvent(new Event('pintou')));
}

/** Liga a porta à página; devolve como soltar. */
export function iniciarTela(ponte: PonteDoProjeto | null = ponteAtual()): () => void {
	const parar = ponte?.aoMudar(mostrar);
	const pararDaLoja = aoMudar(mostrar);
	mostrar();
	return () => {
		parar?.();
		pararDaLoja();
		ultimo = null;
	};
}

const ROLAGEM_MS = 240;
let quadro = 0;

/** Rola com o mesmo passo da seta; devolve `false` se já estava lá. */
export function rolarAte(rolo: HTMLElement, y: number, ms = ROLAGEM_MS): boolean {
	cancelAnimationFrame(quadro);
	const de = rolo.scrollTop;
	const para = Math.max(0, Math.min(y, rolo.scrollHeight - rolo.clientHeight));
	if (Math.abs(para - de) < 2) return false;
	if (calmo() || ms <= 0) {
		rolo.scrollTop = para;
		return true;
	}
	const comeco = performance.now() - 16;
	const passo = (): void => {
		const k = Math.min(1, (performance.now() - comeco) / ms);
		rolo.scrollTop = de + (para - de) * (1 - (1 - k) ** 3);
		if (k < 1) quadro = requestAnimationFrame(passo);
	};
	passo();
	return true;
}
