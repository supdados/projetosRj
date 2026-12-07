/**
 * Testes dos grupos da página Notificações do celular: "Não lidas N" e
 * "Lidas N" enquanto houver novas; um cartão só, sem título, quando não há.
 */
import { describe, expect, it } from 'vitest';
import type { Notificacao } from '$lib/types/notifications';
import { secoesDasNotificacoes } from './notificacoesMobile';

function notificacao(id: number, novas: readonly number[]): Notificacao {
	return {
		id,
		event_type: 'project_edit',
		title: `Atualização ${id}`,
		message: 'Editou o projeto',
		created_at: '2026-12-07T11:00:00Z',
		actor_name: 'Beatriz Gomes',
		is_unread: novas.includes(id),
		target_url: `/project/${id}`
	};
}

function lista(ids: readonly number[], novas: readonly number[] = []): Notificacao[] {
	return ids.map((id) => notificacao(id, novas));
}

describe('secoesDasNotificacoes', () => {
	it('separa as que eram novas das lidas, mantendo a ordem da API', () => {
		const secoes = secoesDasNotificacoes(lista([5, 4, 3, 2, 1], [5, 4, 2]));
		expect(secoes.map((s) => [s.chave, s.rotulo, s.itens.map((i) => i.id)])).toEqual([
			['nao-lidas', 'Não lidas', [5, 4, 2]],
			['lidas', 'Lidas', [3, 1]]
		]);
	});

	it('sem nenhuma nova (a volta seguinte): um cartão só, sem título', () => {
		const secoes = secoesDasNotificacoes(lista([3, 2, 1]));
		expect(secoes).toHaveLength(1);
		expect(secoes[0].chave).toBe('todas');
		expect(secoes[0].rotulo).toBeNull();
		expect(secoes[0].itens.map((i) => i.id)).toEqual([3, 2, 1]);
	});

	it('todas novas: só o grupo "Não lidas"', () => {
		const secoes = secoesDasNotificacoes(lista([2, 1], [2, 1]));
		expect(secoes.map((s) => s.chave)).toEqual(['nao-lidas']);
	});

	it('lista vazia: nenhum grupo (a página mostra o vazio)', () => {
		expect(secoesDasNotificacoes([])).toEqual([]);
	});
});
