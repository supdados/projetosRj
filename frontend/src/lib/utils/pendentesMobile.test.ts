import { describe, expect, it } from 'vitest';
import {
	CHAVE_DOS_PROJETOS_EXPANDIDOS,
	OPCOES_PADRAO_DE_PENDENTES,
	alternarProjetoExpandido,
	chaveDePendentes,
	codigoDaEtapaPendente,
	consultaDasEscolhasDePendentes,
	consultaDePendentes,
	contarFiltrosDePendentes,
	escolhasDePendentesLembradas,
	escolhasDePendentesSaoAsPadrao,
	filtrosPadraoDePendentes,
	juntarProjetosPendentes,
	lembrarEscolhasDePendentes,
	lerProjetosExpandidos,
	opcoesDeResponsavel,
	opcoesDosPendentes,
	periodoValido,
	prazoDaEtapaPendente,
	projetosDaPagina,
	textoForaDoEscopo,
	trocarPrimeiraPaginaDePendentes,
	type ArmazenamentoDeChaves,
	type ProjetoPendenteMobile
} from './pendentesMobile';
import type { PendingData, PendingEtapa, PendingProjectRow } from '$lib/types/pendentes';
import type { Project } from '$lib/types/entities';

const HOJE = '2026-12-06';

/** `localStorage` de mentira: guarda em memória e conta as gravações. */
class ArmazenamentoFalso implements ArmazenamentoDeChaves {
	readonly valores = new Map<string, string>();
	gravacoes = 0;

	getItem(chave: string): string | null {
		return this.valores.get(chave) ?? null;
	}

	setItem(chave: string, valor: string): void {
		this.gravacoes += 1;
		this.valores.set(chave, valor);
	}
}

/** Armazenamento bloqueado (Safari em modo privado): toda gravação falha. */
class ArmazenamentoBloqueado implements ArmazenamentoDeChaves {
	getItem(): string | null {
		throw new Error('bloqueado');
	}

	setItem(): void {
		throw new Error('bloqueado');
	}
}

function etapa(parcial: Partial<PendingEtapa> & Pick<PendingEtapa, 'id'>): PendingEtapa {
	return {
		descricao: `Etapa ${parcial.id}`,
		data_inicio: null,
		data_fim: null,
		responsavel: null,
		tem_responsavel: false,
		ordem: 0,
		iniciada: false,
		done: false,
		project_id: 114,
		entry_type: 'manual',
		...parcial
	};
}

function projeto(parcial: Partial<Project> & Pick<Project, 'id'>): Project {
	return {
		titulo: `Projeto ${parcial.id}`,
		status: 'Vigente',
		prioridade: null,
		orgao: null,
		orgao_id: null,
		orgao_sigla: null,
		short_description: null,
		special_project: null,
		delivery_type: null,
		data_inicio_projeto: null,
		data_fim_projeto: null,
		total_workflow_etapas: 0,
		etapas_concluidas: 0,
		todas_etapas_concluidas: false,
		...parcial
	};
}

function linha(project: Project, visiveis: PendingEtapa[], outras: PendingEtapa[] = []): PendingProjectRow {
	return {
		project,
		etapas_visiveis: visiveis,
		etapas_outras: outras,
		qtd_visiveis: visiveis.length,
		qtd_outras: outras.length,
		qtd_atrasadas: 0,
		qtd_andamento: 0,
		qtd_7dias: 0,
		qtd_14dias: 0,
		qtd_21dias: 0,
		qtd_sem_data: 0,
		max_overdue_days: 0
	};
}

function pagina(parcial: Partial<PendingData>): PendingData {
	return {
		projetos: [],
		filtro_periodo: 'atrasados',
		data_referencia: HOJE,
		periodo_label: 'Atrasados',
		period_label_map: { ...OPCOES_PADRAO_DE_PENDENTES.janelas },
		period_options: [...OPCOES_PADRAO_DE_PENDENTES.periodos],
		selected_responsavel: '',
		selected_priority: '',
		search_query: '',
		selected_orgao: null,
		responsaveis_options: [],
		orgaos_options: [],
		etapa_bucket_map: {},
		etapa_position_map: {},
		etapa_task_progress: {},
		summary_counts: {
			total_projects: 0,
			atrasada: 0,
			andamento: 0,
			'7dias': 0,
			'14dias': 0,
			'21dias': 0,
			sem_data: 0
		},
		pagination: { page: 1, per_page: 15, total_pages: 1, total: 0 },
		...parcial
	};
}

function grupo(id: number): ProjetoPendenteMobile {
	return { id, titulo: `P${id}`, area: '', visiveis: [], outras: [] };
}

describe('filtros de pendentes', () => {
	it('começa na janela Atrasados, sem filtro nenhum', () => {
		expect(filtrosPadraoDePendentes()).toEqual({
			periodo: 'atrasados',
			responsavel: '',
			prioridade: '',
			area: null
		});
		expect(contarFiltrosDePendentes(filtrosPadraoDePendentes())).toBe(0);
	});

	it('conta janela, responsável, prioridade e área no selo', () => {
		expect(
			contarFiltrosDePendentes({ periodo: '7dias', responsavel: 'SUPIM', prioridade: 'alta', area: 12 })
		).toBe(4);
		expect(contarFiltrosDePendentes({ ...filtrosPadraoDePendentes(), area: 3 })).toBe(1);
	});

	it('aceita só os 4 períodos da API', () => {
		expect(periodoValido('14dias')).toBe('14dias');
		expect(periodoValido('30dias')).toBe('atrasados');
		expect(periodoValido(null)).toBe('atrasados');
	});

	it('monta a consulta da API com busca aparada, página e ordem', () => {
		expect(
			consultaDePendentes({ periodo: '7dias', responsavel: 'EPERJ', prioridade: '', area: 12 }, '  painel ', 2, 'id')
		).toEqual({
			periodo: '7dias',
			search: 'painel',
			responsavel: 'EPERJ',
			prioridade: '',
			orgao: 12,
			ordenar: 'id',
			page: 2
		});
	});

	it('muda a chave quando qualquer filtro, a busca ou a ordem muda', () => {
		const base = filtrosPadraoDePendentes();
		const chave = chaveDePendentes(base, '', 'atraso');
		expect(chaveDePendentes(base, ' x ', 'atraso')).toBe(chaveDePendentes(base, 'x', 'atraso'));
		expect(chave).not.toBe(chaveDePendentes({ ...base, area: 1 }, '', 'atraso'));
		expect(chave).not.toBe(chaveDePendentes({ ...base, periodo: '21dias' }, '', 'atraso'));
		expect(chave).not.toBe(chaveDePendentes(base, '', 'prioridade'));
	});

	it('reconhece as escolhas da 1ª visita (busca só de espaços conta como vazia)', () => {
		const padrao = {
			periodo: 'atrasados' as const,
			responsavel: '',
			prioridade: '',
			busca: '  ',
			ordem: 'atraso' as const
		};
		expect(escolhasDePendentesSaoAsPadrao(padrao)).toBe(true);
		expect(escolhasDePendentesSaoAsPadrao({ ...padrao, periodo: '21dias' })).toBe(false);
		expect(escolhasDePendentesSaoAsPadrao({ ...padrao, responsavel: 'SUPIM' })).toBe(false);
		expect(escolhasDePendentesSaoAsPadrao({ ...padrao, prioridade: 'alta' })).toBe(false);
		expect(escolhasDePendentesSaoAsPadrao({ ...padrao, busca: 'rede' })).toBe(false);
		// Outra ordem lista os mesmos projetos: o número do atalho do Início continua certo.
		expect(escolhasDePendentesSaoAsPadrao({ ...padrao, ordem: 'vencidas' })).toBe(true);
	});

	it('monta das escolhas a mesma consulta da 1ª página que a tela usa', () => {
		const escolhas = {
			periodo: '14dias' as const,
			responsavel: 'SUPIM',
			prioridade: 'alta',
			busca: ' rede ',
			ordem: 'vencidas' as const
		};
		expect(consultaDasEscolhasDePendentes(escolhas, 12)).toEqual(
			consultaDePendentes(
				{ periodo: '14dias', responsavel: 'SUPIM', prioridade: 'alta', area: 12 },
				'rede',
				1,
				'vencidas'
			)
		);
		expect(
			consultaDasEscolhasDePendentes(
				{ periodo: 'atrasados', responsavel: '', prioridade: '', busca: '', ordem: 'atraso' },
				null
			)
		).toEqual({
			periodo: 'atrasados',
			search: '',
			responsavel: '',
			prioridade: '',
			orgao: null,
			ordenar: 'atraso',
			page: 1
		});
	});

	it('lembra as escolhas da sessão (cópia, não referência)', () => {
		const escolhas = {
			periodo: '14dias' as const,
			responsavel: 'SUPIM',
			prioridade: 'alta',
			busca: 'rede',
			ordem: 'id' as const
		};
		lembrarEscolhasDePendentes(escolhas);
		escolhas.responsavel = 'mudou';
		expect(escolhasDePendentesLembradas()).toEqual({
			periodo: '14dias',
			responsavel: 'SUPIM',
			prioridade: 'alta',
			busca: 'rede',
			ordem: 'id'
		});
	});
});

describe('opções e textos do desktop', () => {
	it('usa os rótulos do backend e cai nos padrão sem dado', () => {
		expect(opcoesDosPendentes(null).janelas.atrasados).toBe('Atrasados');
		const dados = pagina({
			period_label_map: { ...OPCOES_PADRAO_DE_PENDENTES.janelas, '7dias': 'Próxima semana' },
			responsaveis_options: ['EPERJ', 'SUPIM']
		});
		const opcoes = opcoesDosPendentes(dados);
		expect(opcoes.janelas['7dias']).toBe('Próxima semana');
		expect(opcoes.periodos[0]).toEqual({ value: 'atrasados', label: 'Projetos Atrasados' });
		expect(opcoes.responsaveis).toEqual(['EPERJ', 'SUPIM']);
	});

	it('põe "Todos os responsáveis" antes dos nomes', () => {
		expect(opcoesDeResponsavel(['SUPIM'])).toEqual([
			{ valor: '', rotulo: 'Todos os responsáveis' },
			{ valor: 'SUPIM', rotulo: 'SUPIM' }
		]);
	});

	it('escreve "fora do escopo" no singular e no plural', () => {
		expect(textoForaDoEscopo(1)).toBe('+ 1 etapa fora do escopo');
		expect(textoForaDoEscopo(3)).toBe('+ 3 etapas fora do escopo');
	});
});

describe('prazoDaEtapaPendente', () => {
	it('atrasada: dias desde o fim, em vermelho', () => {
		expect(prazoDaEtapaPendente('atrasada', { data_inicio: '2026-06-01', data_fim: '2026-08-20' }, HOJE)).toEqual({
			texto: 'Venceu há 108 dias',
			perigo: true
		});
		expect(prazoDaEtapaPendente('atrasada', { data_inicio: null, data_fim: '2026-12-05' }, HOJE)).toEqual({
			texto: 'Venceu há 1 dia',
			perigo: true
		});
	});

	it('nas faixas, a marca do desktop', () => {
		expect(prazoDaEtapaPendente('andamento', { data_inicio: '2026-11-01', data_fim: '2026-12-11' }, HOJE)).toEqual({
			texto: 'Termina em 5 dias',
			perigo: false
		});
		expect(prazoDaEtapaPendente('andamento', { data_inicio: '2026-11-01', data_fim: null }, HOJE)?.texto).toBe(
			'Sem data de fim'
		);
		expect(prazoDaEtapaPendente('7dias', { data_inicio: '2026-12-07', data_fim: '2026-12-31' }, HOJE)?.texto).toBe(
			'Começa amanhã'
		);
		expect(prazoDaEtapaPendente('14dias', { data_inicio: null, data_fim: '2026-12-18' }, HOJE)?.texto).toBe(
			'Termina em 12 dias'
		);
	});

	it('fora das faixas, as datas; sem datas, nada', () => {
		expect(prazoDaEtapaPendente('futuro', { data_inicio: '2027-01-07', data_fim: '2027-01-30' }, HOJE)).toEqual({
			texto: '07/01/2027 a 30/01/2027',
			perigo: false
		});
		expect(prazoDaEtapaPendente('futuro', { data_inicio: null, data_fim: '2026-12-30' }, HOJE)?.texto).toBe('Até 30/12');
		expect(prazoDaEtapaPendente('sem_data', { data_inicio: null, data_fim: null }, HOJE)).toBeNull();
	});
});

describe('projetosDaPagina', () => {
	it('monta grupos com código, situação, prazo e responsável de cada etapa', () => {
		const atrasada = etapa({ id: 900, data_inicio: '2026-07-01', data_fim: '2026-08-20', responsavel: ' SUPIM ' });
		const andamento = etapa({ id: 901, iniciada: true, data_inicio: '2026-11-01', data_fim: '2026-12-11' });
		const futura = etapa({ id: 902, data_inicio: '2027-02-01', data_fim: '2027-03-01' });
		const dados = pagina({
			projetos: [
				{
					...linha(projeto({ id: 114, titulo: ' Painel EEGD ', orgao_sigla: 'SUPDADOS' }), [atrasada, andamento], [futura]),
					max_overdue_days: 108
				}
			],
			etapa_bucket_map: { '900': 'atrasada', '901': 'andamento', '902': 'futuro' },
			etapa_position_map: { '900': 3, '901': 4 }
		});

		const [grupoDoProjeto] = projetosDaPagina(dados);

		expect(grupoDoProjeto).toMatchObject({ id: 114, titulo: 'Painel EEGD', area: 'SUPDADOS' });
		expect(grupoDoProjeto.visiveis).toEqual([
			{
				id: 900,
				projetoId: 114,
				nome: 'Etapa 900',
				codigo: '114.3',
				situacao: 'vencida',
				prazo: { texto: 'Venceu há 108 dias', perigo: true },
				responsavel: 'SUPIM'
			},
			{
				id: 901,
				projetoId: 114,
				nome: 'Etapa 901',
				codigo: '114.4',
				situacao: 'em_andamento',
				prazo: { texto: 'Termina em 5 dias', perigo: false },
				responsavel: ''
			}
		]);
		// Sem posição (backend antigo): o id da etapa, como no desktop.
		expect(grupoDoProjeto.outras[0].codigo).toBe('902');
	});

	it('usa a área legada e nomes padrão quando faltam', () => {
		const dados = pagina({
			projetos: [linha(projeto({ id: 7, titulo: '  ', orgao: 'EPERJ' }), [etapa({ id: 1, descricao: '' })])]
		});
		const [grupoDoProjeto] = projetosDaPagina(dados);
		expect(grupoDoProjeto.titulo).toBe('Projeto sem nome');
		expect(grupoDoProjeto.area).toBe('EPERJ');
		expect(grupoDoProjeto.visiveis[0].nome).toBe('Etapa sem nome');
	});
});

describe('código da etapa', () => {
	it('usa a posição do mapa ou cai no id', () => {
		expect(codigoDaEtapaPendente(114, 9, { '9': 12 })).toBe('114.12');
		expect(codigoDaEtapaPendente(114, 9, undefined)).toBe('9');
	});
});

describe('páginas da lista', () => {
	it('acrescenta sem repetir projeto', () => {
		const juntos = juntarProjetosPendentes([grupo(1), grupo(2)], [grupo(2), grupo(3)]);
		expect(juntos.map((item) => item.id)).toEqual([1, 2, 3]);
	});

	it('troca só a 1ª página na revalidação', () => {
		const atuais = [grupo(1), grupo(2), grupo(3), grupo(4)];
		const trocada = trocarPrimeiraPaginaDePendentes(atuais, [grupo(2), grupo(5)], 2);
		expect(trocada.map((item) => item.id)).toEqual([2, 5, 3, 4]);
	});
});

describe('projetos com as outras etapas abertas', () => {
	it('lê o formato do desktop (ids em texto) e ignora lixo', () => {
		const armazenamento = new ArmazenamentoFalso();
		armazenamento.setItem(CHAVE_DOS_PROJETOS_EXPANDIDOS, JSON.stringify(['114', 'x', '7']));
		expect([...lerProjetosExpandidos(armazenamento)]).toEqual([114, 7]);
	});

	it('trata JSON quebrado, ausente ou bloqueado como nenhum', () => {
		const quebrado = new ArmazenamentoFalso();
		quebrado.setItem(CHAVE_DOS_PROJETOS_EXPANDIDOS, '{');
		expect(lerProjetosExpandidos(quebrado).size).toBe(0);
		expect(lerProjetosExpandidos(null).size).toBe(0);
		expect(lerProjetosExpandidos(new ArmazenamentoBloqueado()).size).toBe(0);
	});

	it('alterna e grava como texto', () => {
		const armazenamento = new ArmazenamentoFalso();
		const abertos = alternarProjetoExpandido(armazenamento, new Set([7]), 114);
		expect([...abertos]).toEqual([7, 114]);
		expect(armazenamento.getItem(CHAVE_DOS_PROJETOS_EXPANDIDOS)).toBe('["7","114"]');
		const fechado = alternarProjetoExpandido(armazenamento, abertos, 7);
		expect([...fechado]).toEqual([114]);
	});

	it('segue sem gravar quando o armazenamento está bloqueado', () => {
		expect([...alternarProjetoExpandido(new ArmazenamentoBloqueado(), new Set(), 5)]).toEqual([5]);
	});
});
