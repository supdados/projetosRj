import { afterEach, describe, expect, it } from 'vitest';
import {
	altaPrioridadeAtiva,
	alternarAltaPrioridade,
	alternarCriadasPorMim,
	alternarMinhas,
	alternarNaLista,
	contagemPorSituacao,
	contarCamposAtivos,
	copiarFiltros,
	etapasDasTarefas,
	filtrarTarefas,
	filtrosLembrados,
	filtrosVazios,
	juntarComArquivadas,
	lembrarFiltros,
	minhasAtiva,
	pessoasDasTarefas,
	pessoasVisiveis,
	rotuloDaEtapaEscolhida,
	tarefaPassaNosFiltros,
	temFiltro,
	textoDoBotaoMostrarTarefas,
	textoDoResultado,
	vazioDoFiltro,
	type FiltrosDeTarefas,
	type PessoaDoFiltro
} from './filtrosTarefasMobile';
import type { TaskAssignee, TaskCard } from '$lib/types/tasks';

const EU = 7;
const ANA: TaskAssignee = { id: 11, name: 'Ana Lima', initials: 'AL' };
const BETO: TaskAssignee = { id: 12, name: 'Beto Souza', initials: '' };
const MIM: TaskAssignee = { id: EU, name: 'Jose Hudson', initials: 'JH' };

/** Tarefa falsa nomeada: só o que o teste muda vem nos campos. */
function tarefaFalsa(id: number, campos: Partial<TaskCard> = {}): TaskCard {
	return {
		id,
		descricao: `Tarefa ${id}`,
		status: 'nao_iniciada',
		responsavel: null,
		prioridade: null,
		tipo_pedido: null,
		ordem: null,
		project_id: 1,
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

function com(campos: Partial<FiltrosDeTarefas>): FiltrosDeTarefas {
	return { ...filtrosVazios(), ...campos };
}

const TAREFAS: TaskCard[] = [
	tarefaFalsa(1, { status: 'em_andamento', prioridade: 'alta', assignees: [MIM], created_by_id: EU }),
	tarefaFalsa(2, { prioridade: 'urgente', tipo_pedido: 'bug', assignees: [ANA], etapa_id: 50 }),
	tarefaFalsa(3, { prioridade: 'media', tipo_pedido: 'melhoria', assignees: [ANA, MIM], etapa_id: 50 }),
	tarefaFalsa(4, { status: 'finalizada', prioridade: 'baixa', created_by_id: EU, etapa_id: 51 }),
	tarefaFalsa(5, { status: 'para_validacao', assignees: [BETO] })
];

const ids = (lista: { id: number }[]): number[] => lista.map((t) => t.id);

describe('filtrarTarefas', () => {
	it('sem filtro devolve tudo na ordem recebida', () => {
		expect(ids(filtrarTarefas(TAREFAS, filtrosVazios(), EU))).toEqual([1, 2, 3, 4, 5]);
	});

	it('situação é múltipla escolha', () => {
		const filtros = com({ situacoes: ['finalizada', 'para_validacao'] });
		expect(ids(filtrarTarefas(TAREFAS, filtros, EU))).toEqual([4, 5]);
	});

	it('status legado desconhecido conta como Não iniciada', () => {
		const legado = tarefaFalsa(9, { status: 'pendente' });
		expect(tarefaPassaNosFiltros(legado, com({ situacoes: ['nao_iniciada'] }), EU)).toBe(true);
	});

	it('prioridade, tipo e etapa combinam com E', () => {
		const filtros = com({ prioridades: ['urgente', 'media'], tipos: ['bug'], etapa: 50 });
		expect(ids(filtrarTarefas(TAREFAS, filtros, EU))).toEqual([2]);
	});

	it('responsável aceita qualquer um dos marcados', () => {
		expect(ids(filtrarTarefas(TAREFAS, com({ responsaveis: [EU, 12] }), EU))).toEqual([1, 3, 5]);
	});

	it('criadas por mim usa created_by_id e some sem usuário', () => {
		expect(ids(filtrarTarefas(TAREFAS, com({ criadasPorMim: true }), EU))).toEqual([1, 4]);
		expect(filtrarTarefas(TAREFAS, com({ criadasPorMim: true }), null)).toEqual([]);
	});

	it('projeto do escopo filtra por project_id (null = todos)', () => {
		const outra = tarefaFalsa(9, { project_id: 2 });
		expect(ids(filtrarTarefas([...TAREFAS, outra], com({ projeto: 2 }), EU))).toEqual([9]);
		expect(filtrarTarefas([...TAREFAS, outra], com({ projeto: null }), EU)).toHaveLength(6);
	});

	it('arquivadas não restringe (só soma a lista carregada)', () => {
		expect(filtrarTarefas(TAREFAS, com({ arquivadas: true }), EU)).toHaveLength(5);
	});
});

describe('contagemPorSituacao', () => {
	it('conta cada situação com os OUTROS filtros, ignorando a própria situação', () => {
		const filtros = com({ situacoes: ['finalizada'], prioridades: ['alta', 'urgente', 'baixa'] });
		expect(contagemPorSituacao(TAREFAS, filtros, EU)).toEqual({
			nao_iniciada: 1,
			em_andamento: 1,
			para_validacao: 0,
			para_ajustes: 0,
			finalizada: 1
		});
	});
});

describe('selo e temFiltro', () => {
	it('conta campos, não valores', () => {
		expect(contarCamposAtivos(filtrosVazios())).toBe(0);
		expect(contarCamposAtivos(com({ prioridades: ['alta', 'urgente'] }))).toBe(1);
		const tudo = com({
			situacoes: ['finalizada'],
			prioridades: ['alta'],
			tipos: ['bug'],
			responsaveis: [EU],
			etapa: 50,
			criadasPorMim: true,
			arquivadas: true
		});
		expect(contarCamposAtivos(tudo)).toBe(7);
		expect(contarCamposAtivos(com({ projeto: 3 }))).toBe(1);
		expect(temFiltro(tudo)).toBe(true);
		expect(temFiltro(filtrosVazios())).toBe(false);
	});
});

describe('pílula Minhas', () => {
	it('liga = só "Eu"; desliga tira "Eu"', () => {
		const ligada = alternarMinhas(com({ responsaveis: [11] }), EU);
		expect(ligada.responsaveis).toEqual([EU]);
		expect(minhasAtiva(ligada, EU)).toBe(true);
		expect(alternarMinhas(ligada, EU).responsaveis).toEqual([]);
	});

	it('com outras pessoas junto não está ativa', () => {
		expect(minhasAtiva(com({ responsaveis: [EU, 11] }), EU)).toBe(false);
	});

	it('sem usuário não faz nada', () => {
		const filtros = filtrosVazios();
		expect(alternarMinhas(filtros, null)).toBe(filtros);
		expect(minhasAtiva(com({ responsaveis: [EU] }), null)).toBe(false);
	});

	it('filtra as tarefas em que sou responsável', () => {
		expect(ids(filtrarTarefas(TAREFAS, alternarMinhas(filtrosVazios(), EU), EU))).toEqual([1, 3]);
	});
});

describe('pílula Alta prioridade', () => {
	it('liga Urgente + Alta (mesmo estado da folha)', () => {
		const ligada = alternarAltaPrioridade(com({ prioridades: ['media'] }));
		expect(ligada.prioridades).toEqual(['urgente', 'alta']);
		expect(ids(filtrarTarefas(TAREFAS, ligada, EU))).toEqual([1, 2]);
	});

	it('fica ativa com só Alta ou só Urgente marcada na folha', () => {
		expect(altaPrioridadeAtiva(com({ prioridades: ['alta'] }))).toBe(true);
		expect(altaPrioridadeAtiva(com({ prioridades: ['urgente'] }))).toBe(true);
		expect(altaPrioridadeAtiva(com({ prioridades: ['alta', 'media'] }))).toBe(false);
		expect(altaPrioridadeAtiva(filtrosVazios())).toBe(false);
	});

	it('desliga tirando as duas', () => {
		expect(alternarAltaPrioridade(com({ prioridades: ['alta'] })).prioridades).toEqual([]);
	});
});

describe('pílula Criadas por mim', () => {
	it('alterna o campo', () => {
		const ligada = alternarCriadasPorMim(filtrosVazios());
		expect(ligada.criadasPorMim).toBe(true);
		expect(alternarCriadasPorMim(ligada).criadasPorMim).toBe(false);
	});
});

describe('alternarNaLista e copiarFiltros', () => {
	it('liga e desliga mantendo a ordem', () => {
		expect(alternarNaLista(['a', 'b'], 'c')).toEqual(['a', 'b', 'c']);
		expect(alternarNaLista(['a', 'b', 'c'], 'b')).toEqual(['a', 'c']);
	});

	it('a cópia não divide as listas', () => {
		const original = com({ tipos: ['bug'] });
		const copia = copiarFiltros(original);
		copia.tipos.push('outros');
		expect(original.tipos).toEqual(['bug']);
	});
});

describe('pessoasDasTarefas e pessoasVisiveis', () => {
	it('sem repetir, sem "Eu", quem tem mais tarefas primeiro; iniciais de reserva', () => {
		expect(pessoasDasTarefas(TAREFAS, EU)).toEqual([
			{ id: 11, nome: 'Ana Lima', iniciais: 'AL' },
			{ id: 12, nome: 'Beto Souza', iniciais: 'BS' }
		]);
	});

	it('empate vai por nome', () => {
		const tarefas = [tarefaFalsa(1, { assignees: [BETO] }), tarefaFalsa(2, { assignees: [ANA] })];
		expect(pessoasDasTarefas(tarefas, null).map((p) => p.id)).toEqual([11, 12]);
	});

	it('mostra as primeiras e as marcadas que ficariam escondidas', () => {
		const pessoas: PessoaDoFiltro[] = [1, 2, 3, 4, 5].map((id) => ({
			id,
			nome: `P${id}`,
			iniciais: 'P'
		}));
		expect(pessoasVisiveis(pessoas, [], 3).map((p) => p.id)).toEqual([1, 2, 3]);
		expect(pessoasVisiveis(pessoas, [5], 3).map((p) => p.id)).toEqual([1, 2, 3, 5]);
	});
});

describe('etapasDasTarefas', () => {
	it('etapas com tarefa, na ordem, com código e total', () => {
		const tarefas = [
			tarefaFalsa(1, { etapa_id: 50, etapa_titulo: 'Levantamento', etapa_display_id: '9.1' }),
			tarefaFalsa(2, { etapa_id: 51, etapa_titulo: '  ' }),
			tarefaFalsa(3, { etapa_id: 50, etapa_titulo: 'Levantamento', etapa_display_id: '9.1' }),
			tarefaFalsa(4)
		];
		const etapas = etapasDasTarefas(tarefas);
		expect(etapas).toEqual([
			{ id: 50, rotulo: '9.1 · Levantamento', total: 2 },
			{ id: 51, rotulo: 'Etapa sem nome', total: 1 }
		]);
		expect(rotuloDaEtapaEscolhida(etapas, null)).toBe('Todas');
		expect(rotuloDaEtapaEscolhida(etapas, 51)).toBe('Etapa sem nome');
		expect(rotuloDaEtapaEscolhida(etapas, 99)).toBe('Etapa escolhida');
	});

	it('com os códigos do projeto, usa o número da tabela de etapas do desktop', () => {
		const tarefas = [tarefaFalsa(1, { etapa_id: 50, etapa_titulo: 'Levantamento', etapa_display_id: '9.1' })];
		expect(etapasDasTarefas(tarefas, new Map([[50, '9.3']]))[0].rotulo).toBe('9.3 · Levantamento');
	});
});

describe('textos', () => {
	it('linha do resultado e botão Mostrar', () => {
		expect(textoDoResultado(4, 26)).toBe('4 de 26 tarefas');
		expect(textoDoResultado(1, 1)).toBe('1 de 1 tarefa');
		expect(textoDoBotaoMostrarTarefas(4)).toBe('Mostrar 4 tarefas');
		expect(textoDoBotaoMostrarTarefas(1)).toBe('Mostrar 1 tarefa');
		expect(textoDoBotaoMostrarTarefas(0)).toBe('Mostrar 0 tarefas');
	});
});

describe('vazioDoFiltro', () => {
	it('só Finalizada: frase própria com check', () => {
		expect(vazioDoFiltro(com({ situacoes: ['finalizada'] }), EU)).toEqual({
			texto: 'Nenhuma tarefa finalizada.',
			icone: 'check'
		});
	});

	it('outra situação sozinha descreve a situação', () => {
		expect(vazioDoFiltro(com({ situacoes: ['para_ajustes'] }), EU).texto).toBe(
			'Nenhuma tarefa para ajustes.'
		);
	});

	it('pílulas sozinhas têm frase própria', () => {
		expect(vazioDoFiltro(alternarMinhas(filtrosVazios(), EU), EU).texto).toBe('Nenhuma tarefa sua.');
		expect(vazioDoFiltro(alternarAltaPrioridade(filtrosVazios()), EU).texto).toBe(
			'Nenhuma tarefa de alta prioridade.'
		);
		expect(vazioDoFiltro(com({ criadasPorMim: true }), EU).texto).toBe(
			'Nenhuma tarefa criada por você.'
		);
	});

	it('combinação genérica', () => {
		const filtros = com({ situacoes: ['finalizada', 'em_andamento'] });
		expect(vazioDoFiltro(filtros, EU)).toEqual({
			texto: 'Nenhuma tarefa com esses filtros.',
			icone: 'filtro'
		});
		expect(vazioDoFiltro(com({ tipos: ['bug'], criadasPorMim: true }), EU).texto).toBe(
			'Nenhuma tarefa com esses filtros.'
		);
	});
});

describe('juntarComArquivadas', () => {
	it('soma sem repetir id', () => {
		const ativas = [tarefaFalsa(1), tarefaFalsa(2)];
		const arquivadas = [tarefaFalsa(2, { is_archived: true }), tarefaFalsa(3, { is_archived: true })];
		expect(ids(juntarComArquivadas(ativas, arquivadas))).toEqual([1, 2, 3]);
		expect(ids(juntarComArquivadas(ativas, null))).toEqual([1, 2]);
	});
});

describe('filtros lembrados por projeto', () => {
	afterEach(() => lembrarFiltros(900, filtrosVazios()));

	it('guarda uma cópia por projeto; outro projeto começa zerado', () => {
		const filtros = com({ tipos: ['bug'] });
		lembrarFiltros(900, filtros);
		filtros.tipos.push('outros');
		expect(filtrosLembrados(900).tipos).toEqual(['bug']);
		expect(filtrosLembrados(901)).toEqual(filtrosVazios());
	});
});
