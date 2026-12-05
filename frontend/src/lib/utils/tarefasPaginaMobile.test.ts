import { afterEach, describe, expect, it } from 'vitest';
import {
	ORDEM_DOS_GRUPOS,
	agruparPorSituacao,
	alternarParaEuValidar,
	buscarTarefas,
	contarParaOResultado,
	esquecerFiltrosDaPagina,
	filtrosDaPaginaLembrados,
	filtrosDoLink,
	filtrosIniciaisDaPagina,
	hrefDaTarefa,
	lembrarFiltrosDaPagina,
	etapasParaNovaTarefa,
	paraEuValidarAtiva,
	podeCriarTarefaNoProjeto,
	projetosParaNovaTarefa,
	projetosDasTarefas,
	rotuloDaAreaDoEscopo,
	rotuloDoProjetoEscolhido,
	seloDaPagina,
	tarefaEmFocoDoLink,
	tarefasDoHub,
	vazioDaPagina,
	type TarefaDaPagina
} from './tarefasPaginaMobile';
import { alternarMinhas, filtrosVazios, type FiltrosDeTarefas } from './filtrosTarefasMobile';
import type { TaskCard, TaskHubGroup } from '$lib/types/tasks';

const EU = 7;

/** Tarefa falsa nomeada: só o que o teste muda vem nos campos. */
function tarefaFalsa(id: number, campos: Partial<TarefaDaPagina> = {}): TarefaDaPagina {
	return {
		id,
		descricao: `Tarefa ${id}`,
		status: 'nao_iniciada',
		responsavel: null,
		prioridade: null,
		tipo_pedido: null,
		ordem: null,
		project_id: 1,
		projeto_titulo: 'Projeto Um',
		etapa_id: null,
		created_by_id: null,
		created_at: null,
		is_archived: false,
		archived_at: null,
		assignees: [],
		etapa_titulo: null,
		etapa_display_id: null,
		is_first_of_stage: false,
		comments_count: 0,
		anexos_count: 0,
		...campos
	};
}

/** Grupo de projeto falso do hub. */
function grupoFalso(projetoId: number | null, titulo: string, tasks: TaskCard[]): TaskHubGroup {
	return {
		key: String(projetoId),
		project_id: projetoId,
		project_value: String(projetoId ?? 'sem_projeto'),
		project_titulo: titulo,
		project_orgao_sigla: null,
		tasks
	};
}

const com = (campos: Partial<FiltrosDeTarefas>): FiltrosDeTarefas => ({ ...filtrosVazios(), ...campos });
const ids = (lista: { id: number }[]): number[] => lista.map((t) => t.id);

afterEach(() => esquecerFiltrosDaPagina());

describe('tarefasDoHub', () => {
	it('achata os grupos, leva o título do projeto e deixa de fora as sem projeto', () => {
		const hub = {
			groups: [
				grupoFalso(3, '  Painel EEGD ', [tarefaFalsa(1), tarefaFalsa(2)]),
				grupoFalso(null, 'Sem projeto', [tarefaFalsa(9)]),
				grupoFalso(4, '', [tarefaFalsa(5)])
			]
		};
		const lista = tarefasDoHub(hub);
		expect(ids(lista)).toEqual([1, 2, 5]);
		expect(lista[0]).toMatchObject({ project_id: 3, projeto_titulo: 'Painel EEGD' });
		expect(lista[2].projeto_titulo).toBe('Projeto sem nome');
	});

	it('sem hub, lista vazia', () => {
		expect(tarefasDoHub(null)).toEqual([]);
	});
});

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

describe('buscarTarefas', () => {
	const lista = [
		tarefaFalsa(1, { descricao: 'Corrigir gráfico', projeto_titulo: 'Painel EEGD' }),
		tarefaFalsa(2, { descricao: 'Revisar texto', projeto_titulo: 'Guia RJ' }),
		tarefaFalsa(3, { descricao: 'Painel novo', projeto_titulo: 'Outro' })
	];

	it('acha pela descrição ou pelo projeto, sem acento nem caixa', () => {
		expect(ids(buscarTarefas(lista, 'painel'))).toEqual([1, 3]);
		expect(ids(buscarTarefas(lista, 'GRAFICO'))).toEqual([1]);
	});

	it('termo vazio devolve tudo', () => {
		expect(buscarTarefas(lista, '   ')).toHaveLength(3);
	});
});

describe('Para eu validar', () => {
	it('liga Para validação + criadas por mim e tira o responsável', () => {
		const ligada = alternarParaEuValidar(filtrosIniciaisDaPagina(EU), EU);
		expect(ligada).toMatchObject({ situacoes: ['para_validacao'], criadasPorMim: true, responsaveis: [] });
		expect(paraEuValidarAtiva(ligada, EU)).toBe(true);
	});

	it('desligar tira as duas coisas e mantém o resto', () => {
		const ligada = alternarParaEuValidar(com({ prioridades: ['alta'] }), EU);
		expect(alternarParaEuValidar(ligada, EU)).toEqual(com({ prioridades: ['alta'] }));
	});

	it('sem usuário não liga nem conta como ligada', () => {
		expect(alternarParaEuValidar(filtrosVazios(), null)).toEqual(filtrosVazios());
		expect(paraEuValidarAtiva(com({ situacoes: ['para_validacao'], criadasPorMim: true }), null)).toBe(false);
	});

	it('com outra situação junto não conta como ligada', () => {
		const duas = com({ situacoes: ['para_validacao', 'para_ajustes'], criadasPorMim: true });
		expect(paraEuValidarAtiva(duas, EU)).toBe(false);
	});
});

describe('filtrosIniciaisDaPagina e memória', () => {
	it('abre com "Minhas" ligada', () => {
		expect(filtrosIniciaisDaPagina(EU).responsaveis).toEqual([EU]);
		expect(filtrosIniciaisDaPagina(null)).toEqual(filtrosVazios());
	});

	it('lembra os filtros (cópia) até esquecer', () => {
		expect(filtrosDaPaginaLembrados(EU).responsaveis).toEqual([EU]);
		const filtros = com({ tipos: ['bug'] });
		lembrarFiltrosDaPagina(filtros);
		filtros.tipos.push('melhoria');
		expect(filtrosDaPaginaLembrados(EU)).toEqual(com({ tipos: ['bug'] }));
	});
});

describe('contarParaOResultado', () => {
	const lista = [tarefaFalsa(1), tarefaFalsa(2, { status: 'finalizada' }), tarefaFalsa(3, { status: 'em_andamento' })];

	it('conta só as abertas', () => {
		expect(contarParaOResultado(lista, filtrosVazios())).toBe(2);
	});

	it('com Finalizada no filtro, conta todas', () => {
		expect(contarParaOResultado(lista, com({ situacoes: ['finalizada'] }))).toBe(3);
	});
});

describe('seloDaPagina', () => {
	it('soma a área aos campos filtrados', () => {
		expect(seloDaPagina(filtrosIniciaisDaPagina(EU), null)).toBe(1);
		expect(seloDaPagina(filtrosIniciaisDaPagina(EU), 12)).toBe(2);
		expect(seloDaPagina(filtrosVazios(), null)).toBe(0);
	});
});

describe('vazioDaPagina', () => {
	it('junta "Minhas" e a situação (desenho 10A-3)', () => {
		const filtros = com({ responsaveis: [EU], situacoes: ['em_andamento'] });
		expect(vazioDaPagina(filtros, EU, '').texto).toBe('Nenhuma tarefa sua em andamento.');
	});

	it('Para eu validar sozinha tem frase própria', () => {
		const filtros = alternarParaEuValidar(filtrosVazios(), EU);
		expect(vazioDaPagina(filtros, EU, '')).toEqual({
			texto: 'Nenhuma tarefa esperando sua validação.',
			icone: 'check'
		});
	});

	it('busca sem resultado', () => {
		expect(vazioDaPagina(filtrosIniciaisDaPagina(EU), EU, 'xyz').texto).toBe('Nenhuma tarefa encontrada.');
	});

	it('nos outros casos, as frases da aba do projeto', () => {
		expect(vazioDaPagina(alternarMinhas(filtrosVazios(), EU), EU, '').texto).toBe('Nenhuma tarefa sua.');
		expect(vazioDaPagina(com({ tipos: ['bug'], prioridades: ['alta'] }), EU, '').texto).toBe(
			'Nenhuma tarefa com esses filtros.'
		);
	});
});

describe('projetos do escopo', () => {
	const lista = [
		tarefaFalsa(1, { project_id: 2, projeto_titulo: 'Zeta' }),
		tarefaFalsa(2, { project_id: 1, projeto_titulo: 'Árvore' }),
		tarefaFalsa(3, { project_id: 2, projeto_titulo: 'Zeta' })
	];

	it('um por projeto, por nome, com o total de tarefas', () => {
		expect(projetosDasTarefas(lista)).toEqual([
			{ id: 1, rotulo: 'Árvore', total: 1 },
			{ id: 2, rotulo: 'Zeta', total: 2 }
		]);
	});

	it('rótulo da linha "Projeto"', () => {
		const projetos = projetosDasTarefas(lista);
		expect(rotuloDoProjetoEscolhido(projetos, null)).toBe('Todos');
		expect(rotuloDoProjetoEscolhido(projetos, 2)).toBe('Zeta');
		expect(rotuloDoProjetoEscolhido(projetos, 99)).toBe('Projeto escolhido');
	});
});

describe('links', () => {
	it('detalhe da tarefa dentro do projeto', () => {
		expect(hrefDaTarefa('/app', 114, 538)).toBe('/app/projetos/114?aba=tarefas&tarefa=538');
	});

	it('?responsavel= do Início liga "Minhas"; ?status= marca a situação', () => {
		expect(filtrosDoLink(new URLSearchParams('responsavel=Jose%20Hudson'), EU)).toEqual(
			com({ responsaveis: [EU] })
		);
		expect(filtrosDoLink(new URLSearchParams('status=para_ajustes'), EU)).toEqual(
			com({ situacoes: ['para_ajustes'] })
		);
		expect(filtrosDoLink(new URLSearchParams('project=114'), EU)).toEqual(com({ projeto: 114 }));
		expect(filtrosDoLink(new URLSearchParams('project=sem_projeto'), EU)).toBeNull();
		expect(filtrosDoLink(new URLSearchParams(''), EU)).toBeNull();
	});
});

describe('Nova tarefa sem projeto de antemão', () => {
	const opcoes = [
		{ value: '3', label: ' Painel EEGD ', orgao_sigla: 'SETD' },
		{ value: 'sem_projeto', label: 'Sem projeto', orgao_sigla: '' },
		{ value: '4', label: 'Guia RJ', orgao_sigla: 'PRODERJ' },
		{ value: '5', label: 'Gestão de Atendimentos', orgao_sigla: 'SETD' }
	];

	it('lista os projetos do hub sem o "Sem projeto", com busca por nome ou sigla', () => {
		expect(projetosParaNovaTarefa(opcoes, '', 10).projetos.map((p) => p.id)).toEqual([3, 4, 5]);
		expect(projetosParaNovaTarefa(opcoes, 'gestao', 10).projetos.map((p) => p.id)).toEqual([5]);
		expect(projetosParaNovaTarefa(opcoes, 'proderj', 10).projetos[0]).toEqual({
			id: 4,
			titulo: 'Guia RJ',
			sigla: 'PRODERJ'
		});
	});

	it('corta no limite e diz quantos ficaram escondidos', () => {
		const corte = projetosParaNovaTarefa(opcoes, '', 2);
		expect(corte.projetos).toHaveLength(2);
		expect(corte.escondidos).toBe(1);
	});

	it('só cria quem edita, e não em projeto finalizado', () => {
		const detalhe = (can_edit: boolean, status: string) =>
			({ permissions: { can_edit }, project: { status } }) as unknown as Parameters<
				typeof podeCriarTarefaNoProjeto
			>[0];
		expect(podeCriarTarefaNoProjeto(detalhe(true, 'Vigente'))).toBe(true);
		expect(podeCriarTarefaNoProjeto(detalhe(false, 'Vigente'))).toBe(false);
		expect(podeCriarTarefaNoProjeto(detalhe(true, 'Finalizado'))).toBe(false);
	});

	it('etapas que aceitam tarefa: sem reunião e sem concluída', () => {
		const etapas = [
			{ id: 1, descricao: ' Levantamento ', done: false, is_google_meeting: false },
			{ id: 2, descricao: 'Reunião', done: false, is_google_meeting: true },
			{ id: 3, descricao: 'Feita', done: true, is_google_meeting: false },
			{ id: 4, descricao: null, done: false, is_google_meeting: false }
		] as unknown as Parameters<typeof etapasParaNovaTarefa>[0];
		expect(etapasParaNovaTarefa(etapas)).toEqual([
			{ id: 1, titulo: 'Levantamento' },
			{ id: 4, titulo: 'Etapa sem nome' }
		]);
	});
});

describe('rotuloDaAreaDoEscopo', () => {
	const opcoes = [{ value: 12, sigla: 'SETD', nome: 'Secretaria' }];

	it('Todas, a sigla da árvore, a guardada ou o genérico', () => {
		expect(rotuloDaAreaDoEscopo(null, opcoes, null)).toBe('Todas');
		expect(rotuloDaAreaDoEscopo(12, opcoes, 'X')).toBe('SETD');
		expect(rotuloDaAreaDoEscopo(13, [], 'GABSEC')).toBe('GABSEC');
		expect(rotuloDaAreaDoEscopo(13, [], null)).toBe('Área escolhida');
	});
});

describe('tarefaEmFocoDoLink', () => {
	it('lê o id de ?focus_task= e recusa o resto', () => {
		expect(tarefaEmFocoDoLink(new URLSearchParams('focus_task=538'))).toBe(538);
		expect(tarefaEmFocoDoLink(new URLSearchParams('focus_task=0'))).toBeNull();
		expect(tarefaEmFocoDoLink(new URLSearchParams('focus_task=abc'))).toBeNull();
		expect(tarefaEmFocoDoLink(new URLSearchParams(''))).toBeNull();
	});
});
