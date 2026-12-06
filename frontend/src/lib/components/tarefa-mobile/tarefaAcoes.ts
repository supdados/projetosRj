/**
 * Gravações do detalhe da tarefa no app mobile, pelos MESMOS endpoints do
 * desktop. Cada função devolve `null` em sucesso ou a mensagem do servidor
 * (ex.: `FINALIZE_DENIED_MESSAGE` no 403) para a tela mostrar; em sucesso o
 * detalhe aberto na store é atualizado com a resposta do servidor.
 *
 * Exemplo:
 *   const erro = await gravarSituacao(store, 538, 'para_validacao');
 *   if (erro) mostrar(erro);
 */

import { codigosDasEtapas } from '$lib/utils/etapasMobile';
import { ApiClientError } from '$lib/api/client';
import { updateTaskStatus } from '$lib/api/board';
import { getTaskDetail, saveFields } from '$lib/api/taskDrawer';
import { fetchProjectDetail, peekProjectDetail } from '$lib/api/projectDetail';
import { fetchTaskCandidates, saveTaskAssignees } from '$lib/api/tasks';
import { loadAssigneeCandidates } from '$lib/utils/assigneeCandidates';
import type { TaskDrawerStore } from '$lib/stores/taskDrawer';
import type { TaskDrawerPayload, TaskFieldEdits } from '$lib/types/taskDrawer';
import type { TaskAssignee } from '$lib/types/tasks';
import type { TaskStatus } from '$lib/utils/taskStatus';
import type { OpcaoDaFolha } from '$lib/utils/tarefaMobile';

/** Mensagem do servidor, ou a genérica da ação. */
function mensagemDoErro(falha: unknown, generica: string): string {
	return falha instanceof ApiClientError ? falha.message : generica;
}

/** `POST /api/tarefas/<id>/status` e recarrega o detalhe (a transição é do servidor). */
export async function gravarSituacao(
	store: TaskDrawerStore,
	tarefaId: number,
	destino: TaskStatus
): Promise<string | null> {
	try {
		await updateTaskStatus(tarefaId, destino);
		store.applyExternalPayload(await getTaskDetail(tarefaId));
		return null;
	} catch (falha) {
		return mensagemDoErro(falha, 'Não foi possível mudar a situação da tarefa.');
	}
}

/** `POST /api/tarefas/<id>/campos` (prioridade/tipo); 403 quando não é autor/admin. */
export async function gravarCampos(
	store: TaskDrawerStore,
	tarefaId: number,
	campos: TaskFieldEdits
): Promise<string | null> {
	try {
		store.applyExternalPayload(await saveFields(tarefaId, campos));
		return null;
	} catch (falha) {
		return mensagemDoErro(falha, 'Não foi possível salvar a tarefa.');
	}
}

/** `POST /api/tarefas/<id>/responsaveis` (notifica quem entrou). */
export async function gravarResponsaveis(
	store: TaskDrawerStore,
	tarefaId: number,
	ids: number[]
): Promise<string | null> {
	try {
		// Mesmo envelope {task, detail} dos outros saves do drawer (cast do desktop).
		const resposta = await saveTaskAssignees(tarefaId, ids);
		store.applyExternalPayload(resposta as unknown as TaskDrawerPayload);
		return null;
	} catch (falha) {
		return mensagemDoErro(falha, 'Não foi possível salvar os responsáveis.');
	}
}

/** Candidatos a responsável da tarefa (cache compartilhado com o desktop). */
export function candidatosDaTarefa(tarefaId: number): Promise<TaskAssignee[]> {
	return loadAssigneeCandidates(`t${tarefaId}`, () =>
		fetchTaskCandidates(tarefaId).then((r) => r.users)
	);
}

/**
 * Etapas que podem receber a tarefa: as do projeto, sem reuniões Google e sem
 * as concluídas (o backend recusa tarefa NOVA em etapa concluída).
 */
export async function etapasQueRecebemTarefa(projetoId: number): Promise<OpcaoDaFolha[]> {
	const detalhe = peekProjectDetail(projetoId) ?? (await fetchProjectDetail(projetoId));
	const codigos = codigosDasEtapas(projetoId, detalhe.etapas);
	return detalhe.etapas
		.filter((etapa) => !etapa.is_google_meeting && !etapa.done)
		.map((etapa) => ({
			valor: String(etapa.id),
			rotulo: etapa.descricao ?? `Etapa ${etapa.id}`,
			numero: codigos.get(etapa.id)
		}));
}
