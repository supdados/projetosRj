import { get, writable, type Writable } from 'svelte/store';
import { afterEach, describe, expect, it } from 'vitest';
import { confirmRequest, resolveConfirm } from '$lib/stores/confirm';
import type { TaskDrawerState } from '$lib/types/taskDrawerStore';
import { confirmDeleteAttachment } from './attachmentDelete';

/** Store mínima: registra os ids pedidos e responde o que o teste mandar. */
class FakeAttachmentStore {
	deletedIds: number[] = [];
	private readonly state: Writable<TaskDrawerState>;

	constructor(
		private readonly succeeds: boolean,
		error: string | null = null
	) {
		this.state = writable({ error } as TaskDrawerState);
	}

	subscribe = (run: (value: TaskDrawerState) => void): (() => void) => this.state.subscribe(run);

	deleteAttachment = async (anexoId: number): Promise<boolean> => {
		this.deletedIds.push(anexoId);
		return this.succeeds;
	};
}

const ANEXO = { id: 7, filename: 'relatorio.pdf' };

afterEach(() => resolveConfirm(false));

describe('confirmDeleteAttachment', () => {
	it('pergunta antes e só exclui quando a pessoa confirma', async () => {
		const store = new FakeAttachmentStore(true);
		const result = confirmDeleteAttachment(store, ANEXO);

		const request = get(confirmRequest);
		expect(request?.title).toBe('Excluir anexo?');
		expect(request?.description).toContain('relatorio.pdf');
		expect(store.deletedIds).toEqual([]);

		await request?.run?.();
		resolveConfirm(true);
		await expect(result).resolves.toBe(true);
		expect(store.deletedIds).toEqual([7]);
	});

	it('cancelar não exclui nada', async () => {
		const store = new FakeAttachmentStore(true);
		const result = confirmDeleteAttachment(store, ANEXO);
		resolveConfirm(false);
		await expect(result).resolves.toBe(false);
		expect(store.deletedIds).toEqual([]);
	});

	it('falha do servidor vira a mensagem do diálogo', async () => {
		const store = new FakeAttachmentStore(false, 'Somente o autor pode excluir anexos.');
		void confirmDeleteAttachment(store, ANEXO);
		await expect(get(confirmRequest)?.run?.()).rejects.toThrow(
			'Somente o autor pode excluir anexos.'
		);
	});
});
