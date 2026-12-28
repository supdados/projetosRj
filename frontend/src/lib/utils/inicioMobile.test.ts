import { describe, expect, it } from 'vitest';
import type { ColecaoResumo } from '$lib/types/collections';
import {
	colecaoFavoritos,
	colecoesDoCarrossel,
	contagemDePendentes,
	dadoDaCapa,
	formatarContagem,
	hrefMinhasTarefas,
	hrefProjetosComAtraso,
	hrefProjetosVigentes,
	iniciaisDoNome,
	nomeDeResponsavel,
	primeiroNome,
	situacaoDosVigentes,
	tarefasAbertas
} from './inicioMobile';
import type { EscolhasDePendentes } from './pendentesMobile';

/** Coleção mínima para os testes: só o que as regras olham muda. */
function colecaoDeTeste(id: number, tipo: ColecaoResumo['tipo'], nome: string): ColecaoResumo {
	return {
		id,
		nome,
		descricao: null,
		icone: 'camadas',
		cor: 'primary',
		tipo,
		projetos: 0,
		etapas_total: 0,
		etapas_concluidas: 0,
		etapas_em_andamento: 0,
		etapas_atrasadas: 0,
		progresso_pct: 0,
		areas: [],
		created_at: '2026-12-01T00:00:00Z',
		updated_at: null,
		papel: 'dono',
		compartilhada: false,
		owner: null
	};
}

describe('primeiroNome', () => {
	it('pega a primeira palavra do nome', () => {
		expect(primeiroNome('Jose Hudson de Oliveira')).toBe('Jose');
	});

	it('ignora espaços nas pontas e nome vazio vira vazio', () => {
		expect(primeiroNome('  Ana  Paula ')).toBe('Ana');
		expect(primeiroNome('')).toBe('');
		expect(primeiroNome(null)).toBe('');
	});
});

describe('iniciaisDoNome', () => {
	it('usa o primeiro e o último nome, como o backend', () => {
		expect(iniciaisDoNome('Jose Hudson')).toBe('JH');
		expect(iniciaisDoNome('Jose Hudson de Oliveira Guimarães Junior')).toBe('JJ');
	});

	it('nome único dá duas letras; vazio dá "?"', () => {
		expect(iniciaisDoNome('maria')).toBe('MA');
		expect(iniciaisDoNome('   ')).toBe('?');
	});
});

describe('nomeDeResponsavel', () => {
	it('prefere o nome, sem espaços repetidos', () => {
		expect(nomeDeResponsavel({ name: ' Jose  Hudson ', username: 'jose' })).toBe('Jose Hudson');
	});

	it('sem nome cai no username (coalesce do backend)', () => {
		expect(nomeDeResponsavel({ name: '', username: 'jose.hudson' })).toBe('jose.hudson');
	});
});

describe('hrefMinhasTarefas', () => {
	it('leva o nome codificado no ?responsavel=', () => {
		expect(hrefMinhasTarefas('', 'José Hudson')).toBe('/tarefas?responsavel=Jos%C3%A9%20Hudson');
	});
});

describe('links das caixas de vigentes', () => {
	it('Total abre a lista de Projetos e Com atraso já filtrada', () => {
		expect(hrefProjetosVigentes('')).toBe('/projetos');
		expect(hrefProjetosComAtraso('')).toBe('/projetos?atraso=atrasado');
		expect(hrefProjetosComAtraso('/app')).toBe('/app/projetos?atraso=atrasado');
	});
});

describe('tarefasAbertas', () => {
	it('desconta as finalizadas das ativas', () => {
		expect(tarefasAbertas(9, 3)).toBe(6);
	});

	it('nunca fica negativo', () => {
		expect(tarefasAbertas(2, 5)).toBe(0);
	});
});

describe('situacaoDosVigentes', () => {
	it('no prazo é o resto dos vigentes', () => {
		expect(situacaoDosVigentes(777, 249)).toEqual({ total: 777, noPrazo: 528, comAtraso: 249 });
	});

	it('atraso maior que o total é limitado ao total', () => {
		expect(situacaoDosVigentes(10, 12)).toEqual({ total: 10, noPrazo: 0, comAtraso: 10 });
	});

	it('zero vigentes dá tudo zero', () => {
		expect(situacaoDosVigentes(0, 0)).toEqual({ total: 0, noPrazo: 0, comAtraso: 0 });
	});
});

describe('formatarContagem', () => {
	it('usa o ponto como separador de milhar', () => {
		expect(formatarContagem(1542)).toBe('1.542');
		expect(formatarContagem(777)).toBe('777');
	});
});

describe('contagemDePendentes', () => {
	const padrao: EscolhasDePendentes = {
		periodo: 'atrasados',
		responsavel: '',
		prioridade: '',
		busca: '',
		ordem: 'atraso'
	};

	it('nas escolhas padrão usa os atrasados do painel (sem chamada nova)', () => {
		expect(contagemDePendentes({ escolhas: padrao, atrasadosDoPainel: 249, totalEmCache: null })).toBe(249);
	});

	it('o painel da área atual vale mais que um cache antigo da tela', () => {
		expect(contagemDePendentes({ escolhas: padrao, atrasadosDoPainel: 250, totalEmCache: 249 })).toBe(250);
	});

	it('zero atrasado é um número de verdade, não "carregando"', () => {
		expect(contagemDePendentes({ escolhas: padrao, atrasadosDoPainel: 0, totalEmCache: null })).toBe(0);
	});

	it('painel carregando ou com falha: o cache da tela, se houver; senão nada', () => {
		expect(contagemDePendentes({ escolhas: padrao, atrasadosDoPainel: null, totalEmCache: 31 })).toBe(31);
		expect(contagemDePendentes({ escolhas: padrao, atrasadosDoPainel: null, totalEmCache: null })).toBeNull();
	});

	it('com outra janela ou filtro lembrado, só o total que a tela deixou no cache', () => {
		const seteDias: EscolhasDePendentes = { ...padrao, periodo: '7dias' };
		expect(contagemDePendentes({ escolhas: seteDias, atrasadosDoPainel: 249, totalEmCache: 412 })).toBe(412);
		expect(contagemDePendentes({ escolhas: seteDias, atrasadosDoPainel: 249, totalEmCache: null })).toBeNull();
		const comBusca: EscolhasDePendentes = { ...padrao, busca: 'rede' };
		expect(contagemDePendentes({ escolhas: comBusca, atrasadosDoPainel: 249, totalEmCache: 3 })).toBe(3);
	});

	it('nunca devolve número negativo', () => {
		expect(contagemDePendentes({ escolhas: padrao, atrasadosDoPainel: -2, totalEmCache: null })).toBe(0);
	});
});

describe('Favoritos x carrossel', () => {
	const colecoes = [
		colecaoDeTeste(1, 'favoritos', 'Favoritos'),
		colecaoDeTeste(12, 'custom', 'Transformação Digital'),
		colecaoDeTeste(15, 'custom', 'Painéis PRODERJ')
	];

	it('acha a coleção de sistema Favoritos', () => {
		expect(colecaoFavoritos(colecoes)?.id).toBe(1);
		expect(colecaoFavoritos([])).toBeNull();
	});

	it('o carrossel fica sem Favoritos e mantém a ordem do backend', () => {
		expect(colecoesDoCarrossel(colecoes).map((c) => c.id)).toEqual([12, 15]);
	});
});

describe('dadoDaCapa', () => {
	it('junta projetos e áreas', () => {
		const areas = [
			{ sigla: 'SETD', projetos: 4 },
			{ sigla: 'PRODERJ', projetos: 3 },
			{ sigla: 'GERII', projetos: 2 }
		];
		expect(dadoDaCapa({ projetos: 9, areas })).toBe('9 projetos · 3 áreas');
		expect(dadoDaCapa({ projetos: 1, areas: [{ sigla: 'GERII', projetos: 1 }] })).toBe(
			'1 projeto · 1 área'
		);
	});

	it('coleção vazia mostra só os projetos', () => {
		expect(dadoDaCapa({ projetos: 0, areas: [] })).toBe('0 projetos');
	});

	it('só projetos sem órgão vira "Sem área"', () => {
		expect(dadoDaCapa({ projetos: 2, areas: [{ sigla: null, projetos: 2 }] })).toBe(
			'2 projetos · Sem área'
		);
	});
});
