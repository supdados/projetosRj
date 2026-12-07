/**
 * Regras PURAS do Início no celular (`components/inicio/*`): saudação, avatar,
 * situação dos projetos vigentes da área, atalhos e o carrossel de Coleções.
 * Sem Svelte e sem rede — o que vem do backend já chega contado; aqui só se
 * decide como mostrar.
 *
 * Exemplo:
 *   situacaoDosVigentes(777, 249) // → { total: 777, noPrazo: 528, comAtraso: 249 }
 */

import type { ColecaoResumo } from '$lib/types/collections';
import type { User } from '$lib/types/entities';
import { plural, rotuloAreas } from '$lib/utils/colecaoCapa';
import {
	escolhasDePendentesSaoAsPadrao,
	type EscolhasDePendentes
} from '$lib/utils/pendentesMobile';

/** Números do cartão "Projetos vigentes": vigentes = no prazo + com atraso. */
export interface SituacaoDosVigentes {
	total: number;
	noPrazo: number;
	comAtraso: number;
}

const FORMATO_CONTAGEM = new Intl.NumberFormat('pt-BR');

/** Junta espaços repetidos e apara as pontas (" Jose  Hudson " → "Jose Hudson"). */
function semEspacosSobrando(texto: string | null | undefined): string {
	return (texto ?? '').trim().split(/\s+/).filter(Boolean).join(' ');
}

/** Primeiro nome para a saudação ("Jose Hudson" → "Jose"); vazio quando não há nome. */
export function primeiroNome(nome: string | null | undefined): string {
	return semEspacosSobrando(nome).split(' ')[0] ?? '';
}

/**
 * Iniciais do avatar com a MESMA regra do backend (`assignee_initials` em
 * `routes/tasks/queries.py`): 1ª letra do 1º e do último nome; nome único dá
 * as duas primeiras letras; vazio dá "?".
 *
 * Exemplo: `iniciaisDoNome('Jose Hudson')` → `"JH"`.
 */
export function iniciaisDoNome(nome: string | null | undefined): string {
	const partes = semEspacosSobrando(nome).split(' ').filter(Boolean);
	if (partes.length === 0) return '?';
	if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
	return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

/**
 * Nome com que o filtro `?responsavel=` de `/api/tarefas` acha as tarefas da
 * pessoa: o backend compara com `coalesce(nome, username)` por trecho
 * (`task_assignee_criterion`), depois de juntar espaços repetidos.
 */
export function nomeDeResponsavel(usuario: Pick<User, 'name' | 'username'>): string {
	return semEspacosSobrando(usuario.name) || semEspacosSobrando(usuario.username);
}

/** Link de "Minhas tarefas": a tela de Tarefas já lê `?responsavel=` da URL. */
export function hrefMinhasTarefas(base: string, nome: string): string {
	return `${base}/tarefas?responsavel=${encodeURIComponent(nome)}`;
}

/**
 * Caixa "Total" do cartão de vigentes: a lista de Projetos já abre nos
 * vigentes (`status` ausente = Vigente) e no escopo de área do Início.
 */
export function hrefProjetosVigentes(base: string): string {
	return `${base}/projetos`;
}

/**
 * Caixa "Com atraso": a lista já filtrada por atraso (`?atraso=atrasado`, o
 * valor que `GET /api/projetos` aceita em `routes/projects/list_filters.py`).
 */
export function hrefProjetosComAtraso(base: string): string {
	return `${base}/projetos?atraso=atrasado`;
}

/**
 * Abertas = não arquivadas menos as finalizadas. A lista "ativas" do hub
 * (`?modo=ativas`) inclui as finalizadas ainda não arquivadas, daí a conta.
 */
export function tarefasAbertas(totalAtivas: number, totalFinalizadas: number): number {
	return Math.max(0, totalAtivas - totalFinalizadas);
}

/**
 * "No prazo" é o resto dos vigentes depois dos atrasados (o backend conta os
 * atrasados DENTRO dos vigentes, `routes/dashboard.py`). Nunca negativo.
 */
export function situacaoDosVigentes(vigentes: number, emAtraso: number): SituacaoDosVigentes {
	const total = Math.max(0, vigentes);
	const comAtraso = Math.min(Math.max(0, emAtraso), total);
	return { total, noPrazo: total - comAtraso, comAtraso };
}

/** Contagem com separador de milhar brasileiro (1542 → "1.542"). */
export function formatarContagem(valor: number): string {
	return FORMATO_CONTAGEM.format(valor);
}

/** O que o Início já tem em mãos para numerar o atalho "Pendentes" (nenhuma chamada nova). */
export interface FontesDaContagemDePendentes {
	/** Escolhas com que a tela Pendentes vai abrir (as lembradas na sessão). */
	escolhas: EscolhasDePendentes;
	/** `projetos_em_atraso` do painel JÁ na área atual; `null` enquanto carrega ou se falhou. */
	atrasadosDoPainel: number | null;
	/** `summary_counts.total_projects` da mesma consulta no cache da tela Pendentes, ou `null`. */
	totalEmCache: number | null;
}

/**
 * Número do atalho "Pendentes": quantos projetos a tela lista ao tocar (o
 * `summary_counts.total_projects` dela, que no desktop é o "N projetos no
 * foco"; no celular são os grupos da lista até o fim da rolagem). Nas
 * escolhas padrão (janela Atrasados, sem filtro) é o `projetos_em_atraso` do
 * painel, que o Início já recebe; com outra janela ou filtro lembrado na
 * sessão, só o total que a tela deixou no cache. Sem nenhum dos dois, `null`:
 * o atalho fica sem número, nunca com um 0 provisório.
 *
 * Exemplo:
 *   contagemDePendentes({ escolhas: padrao, atrasadosDoPainel: 249, totalEmCache: null }) // → 249
 */
export function contagemDePendentes(fontes: FontesDaContagemDePendentes): number | null {
	const { escolhas, atrasadosDoPainel, totalEmCache } = fontes;
	if (atrasadosDoPainel !== null && escolhasDePendentesSaoAsPadrao(escolhas)) {
		return Math.max(0, atrasadosDoPainel);
	}
	return totalEmCache;
}

/** A coleção de sistema "Favoritos" (uma por pessoa), ou `null` antes de carregar. */
export function colecaoFavoritos(colecoes: readonly ColecaoResumo[]): ColecaoResumo | null {
	return colecoes.find((colecao) => colecao.tipo === 'favoritos') ?? null;
}

/** O carrossel mostra as coleções de verdade; Favoritos já tem lugar nos atalhos. */
export function colecoesDoCarrossel(colecoes: readonly ColecaoResumo[]): ColecaoResumo[] {
	return colecoes.filter((colecao) => colecao.tipo !== 'favoritos');
}

/**
 * Linha de dados da capa: "9 projetos · 3 áreas". Coleção vazia não tem área
 * para contar, então fica só "0 projetos".
 */
export function dadoDaCapa(colecao: Pick<ColecaoResumo, 'projetos' | 'areas'>): string {
	const projetos = plural(colecao.projetos, 'projeto');
	if (colecao.areas.length === 0) return projetos;
	return `${projetos} · ${rotuloAreas(colecao.areas)}`;
}
