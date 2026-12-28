import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('$lib/api/client', async (original) => ({
	...(await original<typeof import('$lib/api/client')>()),
	get: vi.fn()
}));

import { get } from '$lib/api/client';
import { fetchColecaoProjetos } from '$lib/api/collections';
import { fetchProjects, invalidateProjects } from '$lib/api/projects';
import { cabecalhoConhecido } from './cabecalhoDoProjeto';

const projetoDaLista = (titulo: string) => ({ id: 3, titulo, orgao: 'DEGASE', orgao_sigla: 'SUPDADOS' });

beforeEach(() => invalidateProjects());

describe('cabecalhoConhecido', () => {
	it('sem nenhuma lista com o projeto: null', () => {
		expect(cabecalhoConhecido(3)).toBeNull();
	});

	it('usa a lista carregada por último, com qualquer filtro', async () => {
		vi.mocked(get).mockResolvedValueOnce({ projetos: [projetoDaLista('Nome antigo')] });
		await fetchProjects({ q: 'painel' });
		vi.mocked(get).mockResolvedValueOnce({ projetos: [projetoDaLista('Painel DEGASE')] });
		await fetchProjects({ page: 2 });
		expect(cabecalhoConhecido(3)).toEqual({ titulo: 'Painel DEGASE', area: 'SUPDADOS' });
		vi.mocked(get).mockResolvedValueOnce({ projetos: [projetoDaLista('Nome novo')] });
		await fetchProjects({ q: 'painel' });
		expect(cabecalhoConhecido(3)?.titulo).toBe('Nome novo');
	});

	it('sem a lista, o nome vem da coleção aberta', async () => {
		vi.mocked(get).mockResolvedValueOnce({ projetos: [{ id: 47, nome: 'Chatbot', orgao_sigla: null }] });
		await fetchColecaoProjetos(9);
		expect(cabecalhoConhecido(47)).toEqual({ titulo: 'Chatbot', area: '' });
	});
});
