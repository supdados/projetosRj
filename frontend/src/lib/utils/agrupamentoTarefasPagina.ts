/**
 * Agrupamento da lista da página Tarefas no celular (desenho 10A + o modo por
 * projeto da proposta B-1): POR SITUAÇÃO (padrão: Para validação, Para
 * ajustes, Em andamento, Não iniciada) ou POR PROJETO (um grupo por projeto,
 * o com mais tarefas abertas primeiro). Nos dois, as finalizadas saem à parte
 * para o grupo recolhido "Concluídas N ›". Funções puras: a página filtra e
 * busca antes (`tarefasPaginaMobile.ts`) e só então agrupa.
 *
 * Exemplo:
 *   const lista = agruparTarefasDaPagina(filtradas, 'projeto');
 *   // → { modo: 'projeto', grupos: [{ projetoId: 3, titulo: 'Painel EEGD', sigla: 'SETD', tarefas }], concluidas }
 */

import { normalizeStatus, STATUS_LABELS, type TaskStatus } from '$lib/utils/taskStatus';
import { priorityRank } from '$lib/utils/taskPriority';

/** Ordem dos grupos da lista (desenho 10A): o que espera alguém vem antes. */
export const ORDEM_DOS_GRUPOS: readonly TaskStatus[] = [
	'para_validacao',
	'para_ajustes',
	'em_andamento',
	'nao_iniciada'
];

export interface GrupoDeSituacao<T> {
	situacao: TaskStatus;
	rotulo: string;
	tarefas: T[];
}

/** O mínimo que o agrupamento lê de uma tarefa. */
type TarefaAgrupavel = { status: string; prioridade: string | null };

/** Cópia por prioridade (Urgente primeiro); empate mantém a ordem recebida. */
function porPrioridade<T extends TarefaAgrupavel>(tarefas: readonly T[]): T[] {
	return [...tarefas].sort((a, b) => priorityRank(a.prioridade) - priorityRank(b.prioridade));
}

function ehFinalizada(tarefa: TarefaAgrupavel): boolean {
	return normalizeStatus(tarefa.status) === 'finalizada';
}

/**
 * Grupos por situação na ordem do desenho (grupo vazio não aparece), cada um
 * por prioridade (Urgente primeiro; empate mantém a ordem do hub), e as
 * finalizadas à parte (o grupo recolhido "Concluídas N ›").
 *
 * Exemplo: `agruparPorSituacao([{ status: 'para_ajustes' }, { status: 'finalizada' }])`
 *          → `{ grupos: [{ situacao: 'para_ajustes', … }], concluidas: [{ status: 'finalizada' }] }`
 */
export function agruparPorSituacao<T extends TarefaAgrupavel>(
	tarefas: readonly T[]
): { grupos: GrupoDeSituacao<T>[]; concluidas: T[] } {
	const ordenadas = porPrioridade(tarefas);
	const daSituacao = (s: TaskStatus): T[] => ordenadas.filter((t) => normalizeStatus(t.status) === s);
	const grupos = ORDEM_DOS_GRUPOS.map((situacao) => ({
		situacao,
		rotulo: STATUS_LABELS[situacao],
		tarefas: daSituacao(situacao)
	})).filter((grupo) => grupo.tarefas.length > 0);
	return { grupos, concluidas: daSituacao('finalizada') };
}

/**
 * Abertas na ordem do agrupamento por situação (Para validação → Não
 * iniciada) e, dentro da situação, por prioridade. Finalizadas vão para o fim.
 *
 * Exemplo: `ordenarPorSituacaoEPrioridade([naoIniciadaUrgente, paraValidacaoBaixa])`
 *          → `[paraValidacaoBaixa, naoIniciadaUrgente]`
 */
export function ordenarPorSituacaoEPrioridade<T extends TarefaAgrupavel>(tarefas: readonly T[]): T[] {
	const posicao = (t: T): number => {
		const indice = ORDEM_DOS_GRUPOS.indexOf(normalizeStatus(t.status));
		return indice === -1 ? ORDEM_DOS_GRUPOS.length : indice;
	};
	return porPrioridade(tarefas).sort((a, b) => posicao(a) - posicao(b));
}

/** Grupo do agrupamento por projeto: o cabeçalho abre o projeto. */
export interface GrupoDeProjeto<T> {
	projetoId: number;
	titulo: string;
	/** Sigla da área, na linha cinza sob o nome; `null` = a linha some. */
	sigla: string | null;
	tarefas: T[];
}

/** Tarefa com o projeto achatado (`TarefaDaPagina` de `tarefasPaginaMobile`). */
type TarefaComProjeto = TarefaAgrupavel & {
	project_id: number;
	projeto_titulo: string;
	projeto_orgao_sigla: string | null;
};

/** Mais tarefas abertas primeiro; empate pelo nome (pt-BR), depois pelo id. */
function compararGruposDeProjeto<T>(a: GrupoDeProjeto<T>, b: GrupoDeProjeto<T>): number {
	return (
		b.tarefas.length - a.tarefas.length ||
		a.titulo.localeCompare(b.titulo, 'pt-BR') ||
		a.projetoId - b.projetoId
	);
}

function grupoDoProjeto<T extends TarefaComProjeto>(tarefa: T): GrupoDeProjeto<T> {
	return {
		projetoId: tarefa.project_id,
		titulo: tarefa.projeto_titulo.trim() || 'Projeto sem nome',
		sigla: tarefa.projeto_orgao_sigla?.trim() || null,
		tarefas: []
	};
}

/**
 * Um grupo por projeto com as tarefas ABERTAS dele (todas, na ordem de
 * `ordenarPorSituacaoEPrioridade`), o projeto com mais abertas primeiro
 * (empate: nome). As finalizadas ficam à parte, por prioridade, para o
 * "Concluídas N ›" — projeto só com finalizadas não ganha grupo.
 *
 * Exemplo: `agruparPorProjeto([{ project_id: 3, status: 'em_andamento', … }, { project_id: 4, status: 'finalizada', … }])`
 *          → `{ grupos: [{ projetoId: 3, … }], concluidas: [{ project_id: 4, … }] }`
 */
export function agruparPorProjeto<T extends TarefaComProjeto>(
	tarefas: readonly T[]
): { grupos: GrupoDeProjeto<T>[]; concluidas: T[] } {
	const porId = new Map<number, GrupoDeProjeto<T>>();
	for (const tarefa of ordenarPorSituacaoEPrioridade(tarefas.filter((t) => !ehFinalizada(t)))) {
		const grupo = porId.get(tarefa.project_id) ?? grupoDoProjeto(tarefa);
		grupo.tarefas.push(tarefa);
		porId.set(tarefa.project_id, grupo);
	}
	const grupos = [...porId.values()].sort(compararGruposDeProjeto);
	return { grupos, concluidas: porPrioridade(tarefas).filter(ehFinalizada) };
}

/** Como a lista da página se agrupa: por situação (padrão) ou por projeto. */
export type AgrupamentoDaPagina = 'situacao' | 'projeto';

/** Nome de cada agrupamento (seção "Agrupar por" da folha Filtros). */
export const ROTULOS_DO_AGRUPAMENTO: Readonly<Record<AgrupamentoDaPagina, string>> = {
	situacao: 'Situação',
	projeto: 'Projeto'
};

/**
 * Opções do controle segmentado "Agrupar por" da folha Filtros, na ordem
 * (o padrão primeiro). Mesmo formato do `ItemSegmentado` do kit mobile.
 *
 * Exemplo: `ITENS_DO_AGRUPAMENTO[0]` → `{ valor: 'situacao', rotulo: 'Situação' }`
 */
export const ITENS_DO_AGRUPAMENTO: readonly { valor: AgrupamentoDaPagina; rotulo: string }[] = (
	['situacao', 'projeto'] as const
).map((valor) => ({ valor, rotulo: ROTULOS_DO_AGRUPAMENTO[valor] }));

/** A lista pronta para a tela, no agrupamento escolhido (as concluídas sempre à parte). */
export type ListaAgrupada<T> =
	| { modo: 'situacao'; grupos: GrupoDeSituacao<T>[]; concluidas: T[] }
	| { modo: 'projeto'; grupos: GrupoDeProjeto<T>[]; concluidas: T[] };

/**
 * Agrupa as tarefas já filtradas no modo escolhido.
 *
 * Exemplo: `agruparTarefasDaPagina(filtradas, 'projeto')` → `{ modo: 'projeto', grupos, concluidas }`
 */
export function agruparTarefasDaPagina<T extends TarefaComProjeto>(
	tarefas: readonly T[],
	modo: AgrupamentoDaPagina
): ListaAgrupada<T> {
	if (modo === 'projeto') return { modo, ...agruparPorProjeto(tarefas) };
	return { modo, ...agruparPorSituacao(tarefas) };
}
