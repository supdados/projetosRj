import { describe, expect, it } from 'vitest';
import type { ColecaoResumo } from '$lib/types/collections';
import {
	colecaoFavoritos,
	colecoesDoCarrossel,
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
