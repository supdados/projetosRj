/**
 * Regras PURAS das telas de tarefa do app mobile (aba Tarefas do projeto,
 * detalhe da tarefa, folha de situação e Nova tarefa).
 *
 * Nada aqui decide permissão: o servidor é autoritativo
 * (`routes/tasks/permissions.py::_can_transition_task_to_status`). As funções
 * só escolhem o que mostrar a partir do que a API devolve (`can_finalize`).
 *
 * Exemplo:
 *   proximoPassoDaTarefa('em_andamento', false) // → { rotulo: 'Pedir validação', destino: 'para_validacao' }
 *   separarPorConclusao(tarefas).abertas.length
 */

import {
	STATUS_LABELS,
	TASK_STATUS_ORDER,
	canItemMoveToStatus,
	normalizeStatus,
	type TaskStatus
} from '$lib/utils/taskStatus';
import { formatIsoDateBRLocalTz } from '$lib/utils/dateFormat';
import { prioridadeLabel } from '$lib/utils/taskLabels';
import type { TaskAssignee, TaskCard, TaskHubData } from '$lib/types/tasks';

/** Opção de escolha única (chips e folhas): valor real do backend + rótulo. */
export interface OpcaoDeTarefa<T extends string = string> {
	valor: T;
	rotulo: string;
}

/** Campos que o detalhe da tarefa deixa mudar (cada um abre a sua folha). */
export type CampoDaTarefa = 'responsaveis' | 'prioridade' | 'tipo' | 'etapa';

/** Opção de uma folha de escolha única; `valor: null` = "nenhuma" (ex.: Etapa "Nenhuma"). */
export interface OpcaoDaFolha {
	valor: string | null;
	rotulo: string;
	/** Código da etapa ("114.3", o da tabela do desktop); só na folha Etapa. */
	numero?: string;
}

/** Prioridades aceitas pelo backend (`VALID_PRIORIDADES`), na ordem do desenho. */
export const PRIORIDADES_DA_TAREFA: readonly OpcaoDeTarefa[] = [
	{ valor: 'baixa', rotulo: 'Baixa' },
	{ valor: 'media', rotulo: 'Média' },
	{ valor: 'alta', rotulo: 'Alta' },
	{ valor: 'urgente', rotulo: 'Urgente' }
];

/** Tipos aceitos pelo backend (`VALID_TIPOS`; o legado `implementacao` não é oferecido). */
export const TIPOS_DA_TAREFA: readonly OpcaoDeTarefa[] = [
	{ valor: 'bug', rotulo: 'Bug' },
	{ valor: 'melhoria', rotulo: 'Melhoria' },
	{ valor: 'duvida', rotulo: 'Dúvida' },
	{ valor: 'outros', rotulo: 'Outros' }
];

/** Mensagem do backend quando quem não criou tenta finalizar (`FINALIZE_DENIED_MESSAGE`). */
export const MENSAGEM_SO_O_CRIADOR_FINALIZA =
	'Apenas o criador da tarefa pode movê-la para Finalizada.';

/** Próximo passo da tarefa: o botão fixo do rodapé, acima do campo de comentário. */
export interface ProximoPasso {
	rotulo: string;
	destino: TaskStatus;
}

/**
 * Próximo passo real da tarefa no fluxo do sistema (ou `null` quando não há).
 *
 * - Não iniciada → "Iniciar" (Em andamento);
 * - Em andamento / Para ajustes → "Finalizar" para quem pode finalizar
 *   (o criador ou admin), senão "Pedir validação" (Para validação);
 * - Para validação → "Finalizar" só para quem pode; os demais esperam;
 * - Finalizada → nada.
 */
export function proximoPassoDaTarefa(
	status: string | null | undefined,
	podeFinalizar: boolean
): ProximoPasso | null {
	const atual = normalizeStatus(status);
	const finalizar: ProximoPasso = { rotulo: 'Finalizar', destino: 'finalizada' };
	if (atual === 'nao_iniciada') return { rotulo: 'Iniciar', destino: 'em_andamento' };
	if (atual === 'finalizada') return null;
	if (podeFinalizar) return finalizar;
	if (atual === 'para_validacao') return null;
	return { rotulo: 'Pedir validação', destino: 'para_validacao' };
}

/** Uma linha da folha "Situação da tarefa". */
export interface OpcaoDeSituacao {
	valor: TaskStatus;
	rotulo: string;
	marcada: boolean;
	/** Finalizada para quem não pode finalizar: desativada, com cadeado. */
	bloqueada: boolean;
}

/** As 5 situações na ordem do sistema, com a atual marcada e Finalizada bloqueada se preciso. */
export function opcoesDeSituacao(
	statusAtual: string | null | undefined,
	podeFinalizar: boolean
): OpcaoDeSituacao[] {
	const atual = normalizeStatus(statusAtual);
	const item = { status: atual, can_finalize: podeFinalizar };
	return TASK_STATUS_ORDER.map((valor) => ({
		valor,
		rotulo: STATUS_LABELS[valor],
		marcada: valor === atual,
		bloqueada: !canItemMoveToStatus(item, valor, atual)
	}));
}

/** Tarefas do projeto no payload do hub (`GET /api/tarefas?project=<id>`). */
export function tarefasDoProjeto(hub: TaskHubData | null, projetoId: number): TaskCard[] {
	if (!hub) return [];
	return hub.groups
		.filter((grupo) => grupo.project_id === projetoId)
		.flatMap((grupo) => grupo.tasks);
}

/** Abertas (qualquer status antes de Finalizada) × Concluídas (Finalizada), na ordem recebida. */
export function separarPorConclusao<T extends { status: string }>(
	tarefas: readonly T[]
): { abertas: T[]; concluidas: T[] } {
	const abertas: T[] = [];
	const concluidas: T[] = [];
	for (const tarefa of tarefas) {
		(normalizeStatus(tarefa.status) === 'finalizada' ? concluidas : abertas).push(tarefa);
	}
	return { abertas, concluidas };
}

/** Prioridade que vai em vermelho (Alta e Urgente — regra do desenho). */
export function prioridadeEmDestaque(prioridade: string | null | undefined): boolean {
	return prioridade === 'alta' || prioridade === 'urgente';
}

/** Segunda linha da tarefa na lista: "Em andamento · Alta". */
export interface LinhaDeSituacao {
	situacao: string;
	prioridade: string | null;
	prioridadeEmDestaque: boolean;
}

export function linhaDeSituacao(
	status: string | null | undefined,
	prioridade: string | null | undefined
): LinhaDeSituacao {
	return {
		situacao: STATUS_LABELS[normalizeStatus(status)],
		prioridade: prioridadeLabel(prioridade ?? null),
		prioridadeEmDestaque: prioridadeEmDestaque(prioridade)
	};
}

/** Um avatar + "+N" (convenção do usuário): o primeiro responsável e quantos sobram. */
export function resumoDosResponsaveis(responsaveis: readonly TaskAssignee[]): {
	primeiro: TaskAssignee | null;
	extras: number;
} {
	return { primeiro: responsaveis[0] ?? null, extras: Math.max(0, responsaveis.length - 1) };
}

/** Rótulo da linha: "Responsável" com até um, "Responsáveis" com mais. */
export function rotuloDosResponsaveis(quantidade: number): string {
	return quantidade > 1 ? 'Responsáveis' : 'Responsável';
}

/**
 * Valor de "Arquivada em" na grade da tarefa; `null` = não arquivada (sem a
 * célula). Arquivada sem data gravada mostra "—", como "Criada em".
 *
 * Exemplo: `dataDoArquivamento({ is_archived: true, archived_at: '2026-12-11T15:00:00Z' })`
 *          → `'11/12/2026'`
 */
export function dataDoArquivamento(tarefa: {
	is_archived: boolean;
	archived_at: string | null;
}): string | null {
	if (!tarefa.is_archived) return null;
	return formatIsoDateBRLocalTz(tarefa.archived_at) ?? '—';
}

/** Texto sem acento e em minúsculas, para a busca de pessoas. */
function semAcento(texto: string): string {
	return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Filtra candidatos por nome ou linha secundária (órgão/@usuário), sem ligar para acentos. */
export function filtrarPessoas<T extends { name: string; subtitle?: string }>(
	pessoas: readonly T[],
	busca: string
): T[] {
	const termo = semAcento(busca.trim());
	if (!termo) return [...pessoas];
	return pessoas.filter(
		(p) => semAcento(p.name || '').includes(termo) || semAcento(p.subtitle || '').includes(termo)
	);
}

/** Liga/desliga uma pessoa na seleção múltipla, preservando a ordem de escolha. */
export function alternarPessoa(selecionados: readonly number[], id: number): number[] {
	return selecionados.includes(id)
		? selecionados.filter((x) => x !== id)
		: [...selecionados, id];
}

/** O botão de enviar comentário acende só com texto (e fora de um envio). */
export function podeEnviarComentario(texto: string, enviando: boolean): boolean {
	return !enviando && texto.trim() !== '';
}

/** Escolha única que também desmarca: tocar no chip já escolhido volta a "sem valor". */
export function alternarEscolha(atual: string | null, tocado: string): string | null {
	return atual === tocado ? null : tocado;
}

/** Extensões aceitas pelo upload de anexo (`ALLOWED_EXTENSIONS` do backend). */
export const ACEITA_NO_ANEXO = '.png,.jpg,.jpeg,.gif,.webp,.pdf,.doc,.docx,.xls,.xlsx,.txt';

/** Limite do backend (`MAX_CONTENT_LENGTH` = 10MB). */
export const LIMITE_DO_ANEXO_BYTES = 10 * 1024 * 1024;

/** Mensagem do limite, conferida antes de enviar (o backend responderia 413). */
export function erroDeTamanhoDoAnexo(bytes: number): string | null {
	if (bytes <= LIMITE_DO_ANEXO_BYTES) return null;
	const mb = (bytes / (1024 * 1024)).toFixed(1).replace('.', ',');
	return `O arquivo tem ${mb} MB; o limite é 10 MB.`;
}

/** Botão do próximo passo no rodapé (`BotaoAcaoRodape`, 50) + a folga acima dele (12). */
const ALTURA_DO_PASSO_NO_RODAPE_PX = 50 + 12;

/**
 * Altura (px) que o botão do próximo passo ocupa no rodapé do detalhe da
 * tarefa, acima de `--menu-base`. A tela soma isso ao respiro do fim da
 * página e à base do aviso; sem passo não há nada fixo embaixo.
 *
 * Exemplo:
 *   alturaDoPassoNoRodape(true)  // → 62 (botão 50 + folga 12)
 *   alturaDoPassoNoRodape(false) // → 0
 */
export function alturaDoPassoNoRodape(temPasso: boolean): number {
	return temPasso ? ALTURA_DO_PASSO_NO_RODAPE_PX : 0;
}

/**
 * Começo da descrição da tarefa numa linha só (quebras e espaços repetidos
 * viram um espaço), para a linha de contexto das folhas; o corte com "…" é do CSS.
 *
 * Exemplo:
 *   contextoDaTarefa('Revisar edital\n\ncom o jurídico') // → 'Revisar edital com o jurídico'
 */
export function contextoDaTarefa(descricao: string): string {
	return descricao.replace(/\s+/g, ' ').trim();
}
