/**
 * Regras do Histórico do projeto no celular (`/projetos/<id>/historico`,
 * `components/historico-mobile/`). Espelham o drawer do desktop
 * (`components/ProjectHistoryDrawer.svelte`): os mesmos rótulos de evento, os
 * mesmos filtros client-side (busca livre, tipo de evento, período) e o mesmo
 * agrupamento por dia (Hoje/Ontem/dd/mm/aaaa).
 *
 * A descrição do evento e a busca são as mesmas nos dois (o drawer importa daqui).
 * Os rótulos estão COPIADOS do drawer (e não importados) porque o drawer
 * guarda os dele dentro do componente e o desktop não muda nesta tela; quem
 * mexer num lado mexe no outro.
 *
 * Exemplo:
 *   const filtrados = filtrarEventos(historico, { busca: 'subcom', tipo: 'stage', periodo: '30d' }, new Date());
 *   agruparEventosPorDia(filtrados, new Date()); // → [{ chave: 'Hoje-0', rotulo: 'Hoje', eventos: […] }, …]
 */

import type { HistoryEntry } from '$lib/types/history';
import { prioridadeLabel } from './taskLabels';
import { MSG_PROJETO_INACESSIVEL, accessErrorKind, accessErrorMessage } from './accessErrorMessages';

/** Categoria do evento: o filtro "Tipo de evento" do desktop. */
export type CategoriaDoEvento = 'project' | 'stage' | 'system';
export type TipoDoFiltro = 'all' | CategoriaDoEvento;
export type PeriodoDoFiltro = 'all' | '7d' | '30d' | '90d';

export interface FiltrosDoHistorico {
	busca: string;
	tipo: TipoDoFiltro;
	periodo: PeriodoDoFiltro;
}

export interface OpcaoDoFiltro<T extends string> {
	valor: T;
	rotulo: string;
}

export interface GrupoDoDia {
	/** Única na lista (o rótulo pode repetir se as datas vierem fora de ordem). */
	chave: string;
	rotulo: string;
	eventos: HistoryEntry[];
}

/** Falha ao carregar: o texto do drawer e se "Tentar novamente" faz sentido. */
export interface ErroDoHistorico {
	mensagem: string;
	/** 404/403 não se resolvem repetindo o pedido (contrato S5, §6.3). */
	podeTentar: boolean;
}

export const FILTROS_SEM_ESCOLHA: Readonly<FiltrosDoHistorico> = { busca: '', tipo: 'all', periodo: 'all' };

/** Quantos eventos entram na tela por vez (o histórico chega inteiro; a lista cresce ao rolar). */
export const EVENTOS_POR_VEZ = 40;

const ROTULOS_DE_PROJETO: Readonly<Record<string, string>> = {
	create: 'Criação de projeto',
	edit: 'Edição de projeto',
	delete: 'Exclusão de projeto',
	finalize: 'Conclusão de projeto',
	reactivate: 'Reativação de projeto',
	edit_observacao: 'Edição de observação',
	add_documento: 'Novo documento',
	delete_documento: 'Exclusão de documento',
	restore_documento: 'Restauração de documento'
};

const ROTULOS_DE_ETAPA: Readonly<Record<string, string>> = {
	add_etapa: 'Nova etapa',
	add_google_meeting: 'Nova reunião Google',
	edit_google_meeting: 'Edição de reunião Google',
	edit_etapa: 'Edição de etapa',
	edit_etapa_inline: 'Edição rápida de etapa',
	reschedule_google_meeting: 'Reagendamento de reunião',
	delete_etapa: 'Exclusão de etapa',
	delete_google_meeting: 'Exclusão de reunião',
	toggle_iniciada: 'Mudança de início da etapa',
	toggle_done: 'Mudança de conclusão da etapa',
	import_model: 'Importação de modelo',
	edit_etapa_comentario: 'Comentário de etapa',
	reorder_etapas: 'Reordenação de etapas',
	cascade_update: 'Cascata de datas'
};

/** Opções da folha "Tipo de evento" (o select do desktop, com o "Todos" dele). */
export const OPCOES_DE_TIPO: readonly OpcaoDoFiltro<TipoDoFiltro>[] = [
	{ valor: 'all', rotulo: 'Todos' },
	{ valor: 'project', rotulo: 'Projeto' },
	{ valor: 'stage', rotulo: 'Etapas' },
	{ valor: 'system', rotulo: 'Sistema' }
];

/** Opções da folha "Período" (o select do desktop, com o "Todo período" dele). */
export const OPCOES_DE_PERIODO: readonly OpcaoDoFiltro<PeriodoDoFiltro>[] = [
	{ valor: 'all', rotulo: 'Todo período' },
	{ valor: '7d', rotulo: '7 dias' },
	{ valor: '30d', rotulo: '30 dias' },
	{ valor: '90d', rotulo: '90 dias' }
];

const DIAS_DO_PERIODO: Readonly<Record<Exclude<PeriodoDoFiltro, 'all'>, number>> = { '7d': 7, '30d': 30, '90d': 90 };
const UM_DIA_MS = 24 * 60 * 60 * 1000;

/** Só chaves do próprio mapa: `toString` & cia. não viram rótulo. */
function rotuloDoMapa(mapa: Readonly<Record<string, string>>, tipoDaAcao: string): string | undefined {
	return Object.prototype.hasOwnProperty.call(mapa, tipoDaAcao) ? mapa[tipoDaAcao] : undefined;
}

/** Categoria do `action_type`; o que o drawer não conhece é "Sistema". */
export function categoriaDoEvento(tipoDaAcao: string): CategoriaDoEvento {
	if (rotuloDoMapa(ROTULOS_DE_PROJETO, tipoDaAcao)) return 'project';
	if (rotuloDoMapa(ROTULOS_DE_ETAPA, tipoDaAcao)) return 'stage';
	return 'system';
}

/** Rótulo do evento ("Edição rápida de etapa"); desconhecido = "Evento de sistema". */
export function rotuloDoEvento(tipoDaAcao: string): string {
	return rotuloDoMapa(ROTULOS_DE_PROJETO, tipoDaAcao) ?? rotuloDoMapa(ROTULOS_DE_ETAPA, tipoDaAcao) ?? 'Evento de sistema';
}

/** Quem fez: o nome do autor, ou "Sistema" sem autor (como o "por …" do desktop). */
export function autorDoEvento(evento: HistoryEntry): string {
	return evento.user ? evento.user.name : 'Sistema';
}

function dataValida(iso: string | null): Date | null {
	if (!iso) return null;
	const data = new Date(iso);
	return Number.isNaN(data.getTime()) ? null : data;
}

/** Dentro da janela do período? Sem data ou data inválida passa, como no desktop. */
export function eventoNoPeriodo(iso: string | null, periodo: PeriodoDoFiltro, agora: Date): boolean {
	if (periodo === 'all') return true;
	const data = dataValida(iso);
	if (!data) return true;
	return data.getTime() >= agora.getTime() - DIAS_DO_PERIODO[periodo] * UM_DIA_MS;
}

/**
 * O trecho da prioridade como `apply_project_inline_changes` o grava: um item
 * inteiro da lista de mudanças, logo após "alterou " ou após as aspas do item
 * anterior, e seguido do fim ou do próximo item. Título ou órgão que cite a mesma
 * frase fica dentro das próprias aspas e não casa. (Sem lookbehind: o Safari
 * anterior ao 16.4 não abriria a página.)
 */
const TROCA_DE_PRIORIDADE =
	/(^Editou o projeto(?: \(inline\))?: alterou |", )prioridade de "([^"]*)" para "([^"]*)"(?=$|, [^",]+ de ")/g;

/**
 * Descrição do evento como aparece na tela: a prioridade gravada ("media") ganha
 * o nome das outras telas ("Média"). Só esse trecho muda; na dúvida, nada muda.
 *
 * Exemplo:
 *   descricaoDoEvento({ …, action_description: 'Editou o projeto: alterou prioridade de "media" para "alta"' })
 *   // → 'Editou o projeto: alterou prioridade de "Média" para "Alta"'
 */
export function descricaoDoEvento(evento: Pick<HistoryEntry, 'action_type' | 'action_description'>): string {
	const gravada = evento.action_description ?? '';
	if (evento.action_type !== 'edit') return gravada;
	if ([...gravada.matchAll(TROCA_DE_PRIORIDADE)].length !== 1) return gravada;
	const nome = (valor: string): string => prioridadeLabel(valor) ?? valor;
	return gravada.replace(
		TROCA_DE_PRIORIDADE,
		(_trecho, inicio: string, antes: string, depois: string) =>
			`${inicio}prioridade de "${nome(antes)}" para "${nome(depois)}"`
	);
}

/**
 * A busca livre: descrição, autor, antes e depois, sem caixa. A descrição entra
 * como aparece ("Média") e como foi gravada ("media"), que já se buscava assim.
 */
export function eventoTemOTermo(evento: HistoryEntry, termo: string): boolean {
	const procurado = termo.trim().toLowerCase();
	if (!procurado) return true;
	const texto = [
		descricaoDoEvento(evento),
		evento.action_description ?? '',
		autorDoEvento(evento),
		evento.old_value ?? '',
		evento.new_value ?? ''
	]
		.join(' ')
		.toLowerCase();
	return texto.includes(procurado);
}

/** Aplica os três filtros do desktop, mantendo a ordem do backend (mais recente primeiro). */
export function filtrarEventos(eventos: readonly HistoryEntry[], filtros: FiltrosDoHistorico, agora: Date): HistoryEntry[] {
	return eventos.filter(
		(evento) =>
			(filtros.tipo === 'all' || categoriaDoEvento(evento.action_type) === filtros.tipo) &&
			eventoTemOTermo(evento, filtros.busca) &&
			eventoNoPeriodo(evento.timestamp, filtros.periodo, agora)
	);
}

/** Algum filtro escolhido (busca com texto, tipo ou período)? */
export function temFiltroNoHistorico(filtros: FiltrosDoHistorico): boolean {
	return filtros.busca.trim() !== '' || filtros.tipo !== 'all' || filtros.periodo !== 'all';
}

function mesmoDia(a: Date, b: Date): boolean {
	return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** "Hoje", "Ontem" ou dd/mm/aaaa no fuso do aparelho; "Sem data" sem data válida. */
export function rotuloDoDia(iso: string | null, hoje: Date): string {
	const data = dataValida(iso);
	if (!data) return 'Sem data';
	const ontem = new Date(hoje);
	ontem.setDate(hoje.getDate() - 1);
	if (mesmoDia(data, hoje)) return 'Hoje';
	if (mesmoDia(data, ontem)) return 'Ontem';
	return data.toLocaleDateString('pt-BR');
}

/** Agrupa eventos SEGUIDOS do mesmo dia (a lista já vem do mais novo ao mais antigo). */
export function agruparEventosPorDia(eventos: readonly HistoryEntry[], hoje: Date): GrupoDoDia[] {
	const grupos: GrupoDoDia[] = [];
	for (const evento of eventos) {
		const rotulo = rotuloDoDia(evento.timestamp, hoje);
		const ultimo = grupos[grupos.length - 1];
		if (ultimo && ultimo.rotulo === rotulo) ultimo.eventos.push(evento);
		else grupos.push({ chave: `${rotulo}-${grupos.length}`, rotulo, eventos: [evento] });
	}
	return grupos;
}

/** Hora "14:05" no fuso do aparelho; vazio sem data válida. */
export function horaDoEvento(iso: string | null): string {
	const data = dataValida(iso);
	if (!data) return '';
	return data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

/** A contagem do cabeçalho do desktop: "1 evento", "207 eventos". */
export function textoDaContagemDeEventos(total: number): string {
	return `${total} ${total === 1 ? 'evento' : 'eventos'}`;
}

/** Pílula do tipo: o nome do filtro sem escolha; com escolha, a opção ("Etapas"). */
export function rotuloDaPilulaDeTipo(tipo: TipoDoFiltro): string {
	if (tipo === 'all') return 'Tipo de evento';
	return OPCOES_DE_TIPO.find((opcao) => opcao.valor === tipo)?.rotulo ?? 'Tipo de evento';
}

/** Pílula do período: "Período" sem escolha; com escolha, a opção ("30 dias"). */
export function rotuloDaPilulaDePeriodo(periodo: PeriodoDoFiltro): string {
	if (periodo === 'all') return 'Período';
	return OPCOES_DE_PERIODO.find((opcao) => opcao.valor === periodo)?.rotulo ?? 'Período';
}

/** Próximo tamanho da lista na tela ao chegar no fim (nunca passa do total). */
export function proximoLimiteDeEventos(limite: number, total: number): number {
	return Math.min(limite + EVENTOS_POR_VEZ, Math.max(total, EVENTOS_POR_VEZ));
}

/**
 * O "voltar" pode usar o histórico do navegador? Só quando a tela veio do
 * detalhe do MESMO projeto (o "⋯" de lá): voltar devolve a pessoa à mesma
 * aba e rolagem, sem empilhar outra entrada. Link direto (`enter`) ou outra
 * origem → o voltar troca a URL pelo detalhe.
 *
 * Exemplo: `voltaPeloHistorico('/projetos/7', 'link', 7, '')` → `true`.
 */
export function voltaPeloHistorico(caminhoDeOrigem: string | null, tipo: string, projetoId: number, base: string): boolean {
	if (tipo === 'enter' || caminhoDeOrigem === null) return false;
	return caminhoDeOrigem === `${base}/projetos/${projetoId}`;
}

/** O erro do drawer: projeto inacessível (sem repetir) ou a falha genérica. */
export function erroDoHistorico(falha: unknown): ErroDoHistorico {
	return {
		mensagem: accessErrorMessage(falha, MSG_PROJETO_INACESSIVEL, 'Falha ao carregar o histórico do projeto.'),
		podeTentar: accessErrorKind(falha) === 'generic'
	};
}
