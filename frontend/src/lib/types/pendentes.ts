/**
 * Tipos da carga de "Projetos Pendentes" (GET /api/projetos-pendentes).
 *
 * Espelham `_serialize_pending_context` (routes/api/projects.py) e os
 * serializers `serialize_pending_project_row` / `serialize_etapa_card`
 * (routes/api/serializers.py) — a MESMA fonte de verdade da tela Jinja
 * (templates/projects/pendentes.html), respeitando o `orgao_scope`
 * server-side. Os buckets de urgência, o progresso de tarefas e os
 * contadores agregados chegam JÁ calculados no backend; o cliente NÃO os
 * recalcula.
 */

import type { Project } from './entities';
import type { TaskAssignee } from './tasks';

/** Janela de visibilidade ativa (espelha `filtro_periodo` do backend). */
export type PendingPeriodo = 'atrasados' | '7dias' | '14dias' | '21dias';

/**
 * Ordem da lista (`?ordenar=`): maior atraso (padrão), prioridade, quantidade de
 * etapas vencidas ou ID do projeto. Prioridade e vencidas empatam pelo atraso.
 */
export type PendingOrdem = 'atraso' | 'prioridade' | 'vencidas' | 'id';

/**
 * Classificação de uma etapa aberta (valores de `etapa_bucket_map`):
 * `andamento` = já começou e não venceu; `7dias`/`14dias`/`21dias` = início
 * (ou fim, em etapa legada sem início) previsto até o horizonte.
 */
export type EtapaBucket =
	| 'atrasada'
	| 'andamento'
	| '7dias'
	| '14dias'
	| '21dias'
	| 'sem_data'
	| 'futuro';

/**
 * Etapa serializada (serialize_etapa_card). Campos reais de `Etapa`; datas em
 * ISO 8601 (ou `null`). O bucket/progresso vêm à parte (mapas por `id`).
 */
export interface PendingEtapa {
	id: number;
	descricao: string;
	data_inicio: string | null; // ISO 8601
	data_fim: string | null; // ISO 8601
	responsavel: string | null;
	/** Precondição de conclusão (lista nova OU texto legado), computada no backend. */
	tem_responsavel: boolean;
	ordem: number;
	iniciada: boolean;
	done: boolean;
	project_id: number | null;
	entry_type: string | null;
}

/** Progresso de tarefas de uma etapa (`etapa_task_progress[etapaId]`). */
export interface EtapaTaskProgress {
	total: number;
	done: number;
}

/**
 * Uma linha de "Projetos Pendentes" (serialize_pending_project_row):
 * projeto + etapas visíveis/ocultas + contadores agregados da linha.
 */
export interface PendingProjectRow {
	project: Project;
	etapas_visiveis: PendingEtapa[];
	etapas_outras: PendingEtapa[];
	qtd_visiveis: number;
	qtd_outras: number;
	qtd_atrasadas: number;
	qtd_andamento: number;
	qtd_7dias: number;
	qtd_14dias: number;
	qtd_21dias: number;
	qtd_sem_data: number;
	max_overdue_days: number;
}

/** Contadores agregados por bucket (`summary_counts`). */
export interface PendingSummaryCounts {
	total_projects: number;
	atrasada: number;
	andamento: number;
	'7dias': number;
	'14dias': number;
	'21dias': number;
	sem_data: number;
}

/**
 * Opção de órgão para o `<select>` de filtro (serialize_orgao_option).
 * Representa um nó da subárvore de órgãos visível ao usuário. O `value` é o
 * id do órgão como string; `label` cai para `sigla || nome`.
 */
export interface OrgaoOption {
	value: string;
	label: string;
	sigla: string | null;
	nome: string;
	tipo: string | null;
	pai_id: number | null;
	is_user_orgao: boolean;
	is_inactive: boolean;
}

/** Metadados de paginação da listagem (`pagination`). */
export interface PendingPagination {
	page: number;
	per_page: number;
	total_pages: number;
	total: number;
}

/** Uma opção de período (`period_options[i]`), rótulo já vindo do backend. */
export interface PendingPeriodOption {
	value: PendingPeriodo;
	label: string;
}

/** Carga completa de GET /api/projetos-pendentes (já desempacotada). */
export interface PendingData {
	projetos: PendingProjectRow[];
	filtro_periodo: PendingPeriodo;
	/** "Hoje" do servidor (ISO `YYYY-MM-DD`), base dos dias exibidos nas marcas. */
	data_referencia: string;
	/** Rótulo legível do período selecionado (fonte de verdade no backend). */
	periodo_label: string;
	/** Mapa `PendingPeriodo` -> rótulo legível (`period_label_map`). */
	period_label_map: Record<PendingPeriodo, string>;
	/** Opções de período já rotuladas pelo backend (`period_options`). */
	period_options: PendingPeriodOption[];
	selected_responsavel: string;
	/** Prioridade selecionada (ou "" quando sem filtro). */
	selected_priority: string;
	/** Texto de busca aplicado (título/órgão/indicador/ID). */
	search_query: string;
	/** Ordem aplicada. Opcional: backend do release anterior não emite a chave. */
	selected_ordenacao?: PendingOrdem;
	selected_orgao: number | null;
	responsaveis_options: string[];
	/**
	 * Subárvore de órgãos visível ao usuário (reuso de `get_user_orgao_options`),
	 * para popular o `<select>` de filtro de órgão.
	 */
	orgaos_options: OrgaoOption[];
	/** Mapa `etapaId` (string) -> bucket de urgência. */
	etapa_bucket_map: Record<string, EtapaBucket>;
	/**
	 * Mapa `etapaId` (string) -> posição 1-based na lista completa do projeto,
	 * para exibir a numeração "<projeto>.<posição>" do Detalhe. Opcional:
	 * backend do release anterior não emite a chave (rolling deploy).
	 */
	etapa_position_map?: Record<string, number>;
	/** Mapa `etapaId` (string) -> progresso de tarefas. */
	etapa_task_progress: Record<string, EtapaTaskProgress>;
	summary_counts: PendingSummaryCounts;
	pagination: PendingPagination;
}

/** Filtros aceitos pelo endpoint (espelham `?periodo`/`?responsavel`/`?orgao`/`?page`). */
export interface PendingFilters {
	periodo?: PendingPeriodo;
	responsavel?: string;
	prioridade?: string;
	search?: string;
	orgao?: number | null;
	/** Com `orgao`: restringe ao próprio órgão, sem os descendentes. */
	apenas_orgao?: boolean;
	ordenar?: PendingOrdem;
	page?: number;
}

/**
 * Card de tarefa de uma etapa (`_stage_task_card`): card canônico
 * (`serialize_task_card`) + contadores e flags de permissão usados no quick-add.
 */
export interface StageTaskCard {
	id: number;
	descricao: string;
	status: string;
	responsavel: string | null;
	prioridade: string | null;
	tipo_pedido: string | null;
	ordem: number | null;
	project_id: number | null;
	etapa_id: number | null;
	created_by_id: number | null;
	created_at: string | null; // ISO 8601
	is_archived: boolean;
	archived_at: string | null; // ISO 8601
	/** Responsáveis múltiplos (avatares) — vem de `serialize_task_card`. */
	assignees: TaskAssignee[];
	comments_count: number;
	anexos_count: number;
	permissions: {
		can_finalize: boolean;
		can_delete: boolean;
		is_author: boolean;
		can_edit_project: boolean;
	};
}

/** Resposta de GET /api/projetos/<pid>/etapas/<eid>/tarefas (quick-add). */
export interface StageTasksResult {
	tarefas: StageTaskCard[];
	total: number;
	done: number;
}

// Criar/excluir tarefa no drawer da etapa usam os tipos de `$lib/types/tasks`
// (`CreateTarefaInput`/`DeleteTarefaResult`) — mesmos contratos da página de
// tarefas.
