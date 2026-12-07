/**
 * Testes das regras da lista de notificações (sino do desktop e página do
 * celular): nome do ator sem repetir (defeito 41), título de reserva, tempo
 * relativo, linha de convites e a abertura (listar + marcar lidas).
 */
import { describe, expect, it } from 'vitest';
import type {
	NotificacaoListResult,
	NotificacaoMarcarLidasResult
} from '$lib/types/notifications';
import {
	abrirNotificacoes,
	hrefDosConvites,
	rotuloDosConvites,
	tempoRelativoDaNotificacao,
	textoDaNotificacao,
	tituloDaNotificacao,
	type AcessoANotificacoes
} from './notificacoesLista';

describe('textoDaNotificacao (defeito 41: nome do ator duplicado)', () => {
	it('tira o nome do começo da mensagem quando ela já começa com ele', () => {
		expect(
			textoDaNotificacao(
				'Madalena Alves dos Santos',
				'Madalena Alves dos Santos alterou o status da tarefa "chatbot" de Em andamento para Finalizada.'
			)
		).toEqual({
			ator: 'Madalena Alves dos Santos',
			mensagem: 'alterou o status da tarefa "chatbot" de Em andamento para Finalizada.'
		});
	});

	it('mantém a mensagem de projeto, que não traz o nome', () => {
		expect(textoDaNotificacao('Beatriz Gomes', 'Alterou data de fim da etapa "Definir etapas"')).toEqual({
			ator: 'Beatriz Gomes',
			mensagem: 'Alterou data de fim da etapa "Definir etapas"'
		});
	});

	it('só tira o nome INTEIRO, nunca o começo de outro nome', () => {
		expect(textoDaNotificacao('Ana', 'Anabela finalizou a tarefa "X".').mensagem).toBe(
			'Anabela finalizou a tarefa "X".'
		);
	});

	it('ignora maiúsculas e espaços repetidos, mas não acento', () => {
		expect(textoDaNotificacao('Jose  Hudson', 'jose hudson excluiu "X".').mensagem).toBe('excluiu "X".');
		expect(textoDaNotificacao('José Hudson', 'Jose Hudson excluiu "X".').mensagem).toBe(
			'Jose Hudson excluiu "X".'
		);
	});

	it('sem ator, a mensagem fica inteira; mensagem que é só o nome fica vazia', () => {
		expect(textoDaNotificacao('', 'Seu acesso é de leitor.')).toEqual({
			ator: '',
			mensagem: 'Seu acesso é de leitor.'
		});
		expect(textoDaNotificacao('Ana Lima', 'Ana Lima')).toEqual({ ator: 'Ana Lima', mensagem: '' });
	});
});

describe('tituloDaNotificacao', () => {
	it('usa o título gravado e, vazio, "Atualização"', () => {
		expect(tituloDaNotificacao('Status atualizado')).toBe('Status atualizado');
		expect(tituloDaNotificacao('  ')).toBe('Atualização');
		expect(tituloDaNotificacao(null)).toBe('Atualização');
	});
});

describe('tempoRelativoDaNotificacao', () => {
	const agora = Date.parse('2026-12-07T12:00:00Z');
	const antes = (segundos: number): string => new Date(agora - segundos * 1000).toISOString();

	it.each([
		[10, 'agora mesmo'],
		[5 * 60, 'há 5 min'],
		[3 * 3600, 'há 3 h'],
		[86_400, 'há 1 dia'],
		[3 * 86_400, 'há 3 dias'],
		[14 * 86_400, 'há 2 semanas'],
		[112 * 86_400, 'há 4 meses'],
		[40 * 86_400, 'há 1 mês'],
		[400 * 86_400, 'há 1 ano'],
		[800 * 86_400, 'há 2 anos']
	])('%i s atrás → %s', (segundos, esperado) => {
		expect(tempoRelativoDaNotificacao(antes(segundos), agora)).toBe(esperado);
	});

	it('data ausente ou inválida não mostra nada', () => {
		expect(tempoRelativoDaNotificacao(null, agora)).toBe('');
		expect(tempoRelativoDaNotificacao('ontem', agora)).toBe('');
	});
});

describe('linha dos convites pendentes', () => {
	it('texto no singular e no plural (o do desktop)', () => {
		expect(rotuloDosConvites(1)).toBe('1 convite aguardando resposta');
		expect(rotuloDosConvites(3)).toBe('3 convites aguardando resposta');
	});

	it('um convite abre a coleção; vários, o índice de coleções', () => {
		expect(hrefDosConvites([{ collection_id: 7, nome: 'A' }], '')).toBe('/colecoes/7');
		expect(
			hrefDosConvites(
				[
					{ collection_id: 7, nome: 'A' },
					{ collection_id: 9, nome: 'B' }
				],
				'/app'
			)
		).toBe('/app/colecoes');
	});
});

/** API falsa: devolve a lista dada e conta as chamadas; `marcarFalha` simula erro ao marcar. */
class AcessoFalsoANotificacoes implements AcessoANotificacoes {
	readonly chamadas: string[] = [];
	constructor(
		private readonly lista: NotificacaoListResult,
		private readonly marcarFalha = false,
		private readonly listarFalha = false
	) {}
	async listar(): Promise<NotificacaoListResult> {
		this.chamadas.push('listar');
		if (this.listarFalha) throw new Error('rede');
		return this.lista;
	}
	async marcarLidas(): Promise<NotificacaoMarcarLidasResult> {
		this.chamadas.push('marcar');
		if (this.marcarFalha) throw new Error('rede');
		return { marked: this.lista.unread_count, unread_count: 0 };
	}
}

const LISTA: NotificacaoListResult = {
	unread_count: 2,
	items: [
		{
			id: 1,
			event_type: 'task_finalized',
			title: 'Tarefa finalizada',
			message: 'Ana finalizou a tarefa "X".',
			created_at: '2026-12-07T11:00:00Z',
			actor_name: 'Ana',
			is_unread: true,
			target_url: '/tarefas/1'
		}
	]
};

describe('abrirNotificacoes', () => {
	it('lista, entrega a lista (com is_unread de antes) e então marca como lidas', async () => {
		const acesso = new AcessoFalsoANotificacoes(LISTA);
		const entregues: NotificacaoListResult[] = [];
		const naoLidas = await abrirNotificacoes(acesso, { aoListar: (lista) => entregues.push(lista) });
		expect(acesso.chamadas).toEqual(['listar', 'marcar']);
		expect(entregues).toEqual([LISTA]);
		expect(entregues[0].items[0].is_unread).toBe(true);
		expect(naoLidas).toBe(0);
	});

	it('falha ao marcar não perde a lista: sobram as não lidas de antes', async () => {
		const acesso = new AcessoFalsoANotificacoes(LISTA, true);
		const entregues: NotificacaoListResult[] = [];
		const naoLidas = await abrirNotificacoes(acesso, { aoListar: (lista) => entregues.push(lista) });
		expect(entregues).toHaveLength(1);
		expect(naoLidas).toBe(2);
	});

	it('falha ao listar sobe e não marca nada', async () => {
		const acesso = new AcessoFalsoANotificacoes(LISTA, false, true);
		await expect(abrirNotificacoes(acesso, { aoListar: () => undefined })).rejects.toThrow('rede');
		expect(acesso.chamadas).toEqual(['listar']);
	});
});
