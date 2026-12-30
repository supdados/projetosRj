import { afterEach, expect, it, vi } from 'vitest';
import { baixarArquivo } from './abrirConteudo';

afterEach(() => vi.unstubAllGlobals());

it.each([
	[401, 'sessao'],
	[404, 'indisponivel'],
	[500, 'rede']
])('HTTP %i → %s', async (status, motivo) => {
	vi.stubGlobal('fetch', async () => new Response('', { status }));
	await expect(baixarArquivo('/x', new AbortController().signal)).rejects.toMatchObject({ motivo });
});

it('sem rede é "rede"; cancelado continua cancelado', async () => {
	vi.stubGlobal('fetch', async () => Promise.reject(new TypeError('Failed to fetch')));
	await expect(baixarArquivo('/x', new AbortController().signal)).rejects.toMatchObject({ motivo: 'rede' });
	await expect(baixarArquivo('/x', AbortSignal.abort())).rejects.toBeInstanceOf(TypeError);
});
