/**
 * Confirmação + exclusão de um anexo de tarefa, compartilhada pelo painel do
 * drawer (`AttachmentsPanel`) e pelo visualizador da lista (`AttachmentLightbox`,
 * aberto por `TaskHubTaskRow`): mesmo texto e mesmo tratamento de falha.
 *
 * Exemplo:
 *   const excluiu = await confirmDeleteAttachment(store, anexo);
 */

import { get } from 'svelte/store';
import { confirmAction } from '$lib/stores/confirm';
import type { TaskDrawerStore } from '$lib/stores/taskDrawer';
import type { TaskAttachment } from '$lib/types/taskDrawer';

/** Resolve `true` só quando o servidor excluiu; `false` se a pessoa cancelou. */
export function confirmDeleteAttachment(
	store: Pick<TaskDrawerStore, 'subscribe' | 'deleteAttachment'>,
	anexo: Pick<TaskAttachment, 'id' | 'filename'>
): Promise<boolean> {
	return confirmAction({
		title: 'Excluir anexo?',
		description: `"${anexo.filename}" será removido desta tarefa. Esta ação não pode ser desfeita.`,
		tone: 'danger',
		icon: 'trash',
		confirmLabel: 'Excluir anexo',
		busyLabel: 'Excluindo…',
		// `run` mantém o diálogo aberto e mostra a mensagem do servidor na falha.
		run: async () => {
			const ok = await store.deleteAttachment(anexo.id);
			if (!ok) throw new Error(get(store).error ?? 'Não foi possível excluir o anexo.');
		}
	});
}
