import { describe, expect, it } from 'vitest';
import {
	ITENS_DO_AGRUPAMENTO,
	ORDEM_DOS_GRUPOS,
	agruparPorProjeto,
	agruparPorSituacao,
	agruparTarefasDaPagina,
	ordenarPorSituacaoEPrioridade
} from './agrupamentoTarefasPagina';

/** Tarefa falsa nomeada: só o que o agrupamento lê, com o projeto achatado. */
interface TarefaFalsa {
	id: number;
	status: string;
	prioridade: string | null;
	project_id: number;
	projeto_titulo: string;
	projeto_orgao_sigla: string | null;
}

function tarefaFalsa(id: number, campos: Partial<TarefaFalsa> = {}): TarefaFalsa {
	return {
		id,
		status: 'nao_iniciada',
		prioridade: null,
		project_id: 1,
		projeto_titulo: 'Projeto Um',
		projeto_orgao_sigla: null,
		...campos
	};
}

/** Tarefa do projeto `projetoId` ("Projeto <id>"). */
function doProjeto(id: number, projetoId: number, campos: Partial<TarefaFalsa> = {}): TarefaFalsa {
	return tarefaFalsa(id, { project_id: projetoId, projeto_titulo: `Projeto ${projetoId}`, ...campos });
}

const ids = (lista: { id: number }[]): number[] => lista.map((t) => t.id);

describe('agruparPorSituacao', () => {
	it('segue a ordem do desenho, some com grupo vazio e separa as finalizadas', () => {
		const { grupos, concluidas } = agruparPorSituacao([
			tarefaFalsa(1, { status: 'nao_iniciada' }),
			tarefaFalsa(2, { status: 'finalizada' }),
			tarefaFalsa(3, { status: 'para_validacao' }),
			tarefaFalsa(4, { status: 'para_ajustes' })
		]);
		expect(grupos.map((g) => g.situacao)).toEqual(['para_validacao', 'para_ajustes', 'nao_iniciada']);
		expect(grupos[0].rotulo).toBe('Para validação');
		expect(ids(concluidas)).toEqual([2]);
	});

	it('ordena cada grupo por prioridade, mantendo a ordem do hub no empate', () => {
		const { grupos } = agruparPorSituacao([
			tarefaFalsa(1, { prioridade: 'media' }),
			tarefaFalsa(2, { prioridade: null }),
			tarefaFalsa(3, { prioridade: 'alta' }),
			tarefaFalsa(4, { prioridade: 'urgente' }),
			tarefaFalsa(5, { prioridade: 'alta' })
		]);
		expect(ids(grupos[0].tarefas)).toEqual([4, 3, 5, 1, 2]);
	});

	it('a ordem cobre as quatro situações abertas', () => {
		expect(ORDEM_DOS_GRUPOS).toEqual(['para_validacao', 'para_ajustes', 'em_andamento', 'nao_iniciada']);
	});
});

describe('ordenarPorSituacaoEPrioridade', () => {
	it('situação na ordem dos grupos, depois prioridade, finalizadas no fim', () => {
		const lista = ordenarPorSituacaoEPrioridade([
			tarefaFalsa(1, { status: 'nao_iniciada', prioridade: 'urgente' }),
			tarefaFalsa(2, { status: 'finalizada', prioridade: 'urgente' }),
			tarefaFalsa(3, { status: 'em_andamento', prioridade: 'baixa' }),
			tarefaFalsa(4, { status: 'para_validacao', prioridade: 'baixa' }),
			tarefaFalsa(5, { status: 'em_andamento', prioridade: 'alta' }),
			tarefaFalsa(6, { status: 'para_ajustes' })
		]);
		expect(ids(lista)).toEqual([4, 6, 5, 3, 1, 2]);
	});
});

describe('agruparPorProjeto', () => {
	it('o projeto com mais tarefas abertas vem primeiro; empate pelo nome', () => {
		const { grupos } = agruparPorProjeto([
			doProjeto(1, 7, { projeto_titulo: 'Zeta' }),
			doProjeto(2, 8, { projeto_titulo: 'Beta' }),
			doProjeto(3, 9, { projeto_titulo: 'Ômega' }),
			doProjeto(4, 9, { projeto_titulo: 'Ômega' }),
			doProjeto(5, 6, { projeto_titulo: 'Árvore' })
		]);
		expect(grupos.map((g) => g.titulo)).toEqual(['Ômega', 'Árvore', 'Beta', 'Zeta']);
		expect(grupos[0]).toMatchObject({ projetoId: 9, tarefas: [{ id: 3 }, { id: 4 }] });
	});

	it('finalizadas não contam para a ordem nem criam grupo: vão para as concluídas', () => {
		const { grupos, concluidas } = agruparPorProjeto([
			doProjeto(1, 3),
			doProjeto(2, 4),
			doProjeto(3, 4, { status: 'finalizada' }),
			doProjeto(4, 4, { status: 'finalizada', prioridade: 'urgente' }),
			doProjeto(5, 5, { status: 'finalizada' })
		]);
		expect(grupos.map((g) => g.projetoId)).toEqual([3, 4]);
		expect(grupos.flatMap((g) => ids(g.tarefas))).toEqual([1, 2]);
		expect(ids(concluidas)).toEqual([4, 3, 5]);
	});

	it('dentro do grupo: situação na ordem do agrupamento por situação, depois prioridade', () => {
		const { grupos } = agruparPorProjeto([
			doProjeto(1, 3, { status: 'nao_iniciada', prioridade: 'urgente' }),
			doProjeto(2, 3, { status: 'em_andamento', prioridade: 'baixa' }),
			doProjeto(3, 3, { status: 'para_validacao' }),
			doProjeto(4, 3, { status: 'em_andamento', prioridade: 'alta' })
		]);
		expect(ids(grupos[0].tarefas)).toEqual([3, 4, 2, 1]);
	});

	it('projeto sem nome vira "Projeto sem nome"; sem área, a sigla é null', () => {
		const { grupos } = agruparPorProjeto([
			doProjeto(1, 3, { projeto_titulo: '  ', projeto_orgao_sigla: null }),
			doProjeto(2, 4, { projeto_orgao_sigla: ' SETD ' }),
			doProjeto(3, 4, { projeto_orgao_sigla: ' SETD ' }),
			doProjeto(4, 5, { projeto_orgao_sigla: '' })
		]);
		expect(grupos.map((g) => [g.titulo, g.sigla])).toEqual([
			['Projeto 4', 'SETD'],
			['Projeto 5', null],
			['Projeto sem nome', null]
		]);
	});

	it('sem tarefas, nada', () => {
		expect(agruparPorProjeto([])).toEqual({ grupos: [], concluidas: [] });
	});
});

describe('agruparTarefasDaPagina', () => {
	const lista = [doProjeto(1, 3, { status: 'em_andamento' }), doProjeto(2, 4, { status: 'finalizada' })];

	it('por situação (padrão da página)', () => {
		const agrupada = agruparTarefasDaPagina(lista, 'situacao');
		expect(agrupada.modo).toBe('situacao');
		expect(agrupada.grupos).toHaveLength(1);
		expect(ids(agrupada.concluidas)).toEqual([2]);
	});

	it('por projeto', () => {
		const agrupada = agruparTarefasDaPagina(lista, 'projeto');
		expect(agrupada.modo).toBe('projeto');
		expect(agrupada.grupos).toMatchObject([{ projetoId: 3, titulo: 'Projeto 3' }]);
		expect(ids(agrupada.concluidas)).toEqual([2]);
	});
});

describe('ITENS_DO_AGRUPAMENTO', () => {
	it('situação (o padrão) antes de projeto, com os rótulos da antiga folha "Agrupar por"', () => {
		expect(ITENS_DO_AGRUPAMENTO).toEqual([
			{ valor: 'situacao', rotulo: 'Situação' },
			{ valor: 'projeto', rotulo: 'Projeto' }
		]);
	});
});
