import { get } from 'svelte/store';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Resposta de `/api/me` usada no boot da sessão. */
const USUARIO_FALSO = { id: 7, name: 'Denys Lessa', username: 'denys', is_admin: false };

vi.mock('$lib/api/client', async (original) => ({
	...(await original<typeof import('$lib/api/client')>()),
	get: vi.fn(async () => USUARIO_FALSO)
}));

describe('definirNomeDoUsuario', () => {
	beforeEach(() => vi.resetModules());

	it('troca só o nome do usuário da sessão', async () => {
		const { auth, definirNomeDoUsuario, loadCurrentUser } = await import('./auth');
		await loadCurrentUser();
		definirNomeDoUsuario('Denys L.');
		expect(get(auth).user).toEqual({ ...USUARIO_FALSO, name: 'Denys L.' });
	});

	it('sem sessão carregada não cria usuário', async () => {
		const { auth, definirNomeDoUsuario } = await import('./auth');
		definirNomeDoUsuario('Denys L.');
		expect(get(auth).user).toBeNull();
	});
});
