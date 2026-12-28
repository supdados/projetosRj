import { describe, expect, it } from 'vitest';
import type { GlobalSearchData, SearchResultItem, SearchResultType } from '$lib/types/search';
import {
	buscaDaChegada,
	destinoDoResultado,
	hrefDaBusca,
	juntarPaginasDaBusca,
	resultadosNaTela,
	temMaisResultados
} from './buscaMobile';

/** Resultado mínimo: só o que as regras olham muda. */
function resultadoDeTeste(type: SearchResultType, url: string, title = 'Item'): SearchResultItem {
	return {
		type,
		type_label: '',
		title,
		subtitle: '',
		meta: '',
		url,
		match_field: '',
		match_label: '',
		match_excerpt: ''
	};
}

/** Página da busca com os itens dados e a paginação `page` de `total_pages`. */
function paginaDeTeste(
	itens: Partial<GlobalSearchData['results']>,
	page: number,
	total_pages: number
): GlobalSearchData {
	const results = { projects: [], stages: [], tasks: [], events: [], ...itens };
	return {
		query: 'painel',
		meta: {
			limit_per_type: null,
			has_more: { projects: false, stages: false, tasks: false, events: false, any: false },
			pagination: { page, per_page: 40, total_pages, total: 99 },
			type_counts: { projects: 1, stages: 2, tasks: 3, events: 0 }
		},
		counts: { projects: 1, stages: 2, tasks: 3, events: 0, total: 6 },
		results
	};
}

describe('destinoDoResultado', () => {
	it('projeto abre o detalhe mobile', () => {
		expect(destinoDoResultado(resultadoDeTeste('project', '/project/114'), '')).toEqual({
			tipo: 'link',
			href: '/projetos/114'
		});
	});

	it('etapa abre o detalhe da etapa com a aba Etapas por baixo', () => {
		expect(destinoDoResultado(resultadoDeTeste('stage', '/project/114?focus_etapa=6530'), '/app')).toEqual({
			tipo: 'etapa',
			href: '/app/projetos/114?aba=etapas&etapa=6530'
		});
	});

	it('etapa sem o id da etapa segue o url da API', () => {
		expect(destinoDoResultado(resultadoDeTeste('stage', '/project/114'), '')).toEqual({
			tipo: 'link',
			href: '/project/114'
		});
	});

	it('tarefa abre direto no projeto que a busca trouxe', () => {
		const tarefa = { ...resultadoDeTeste('task', '/tarefas/538'), project_id: 114 };
		expect(destinoDoResultado(tarefa, '/app')).toEqual({
			tipo: 'tarefa',
			href: '/app/projetos/114?aba=tarefas&tarefa=538'
		});
	});

	it('tarefa sem projeto abre pelo servidor, que tem a tela dela', () => {
		const tarefa = { ...resultadoDeTeste('task', '/tarefas/538'), project_id: null };
		expect(destinoDoResultado(tarefa, '')).toEqual({ tipo: 'servidor', href: '/tarefas/538' });
	});

	it('evento segue o url da API, como no desktop', () => {
		expect(destinoDoResultado(resultadoDeTeste('event', '/calendarios'), '')).toEqual({
			tipo: 'link',
			href: '/calendarios'
		});
	});

	it('url desconhecido segue como veio', () => {
		expect(destinoDoResultado(resultadoDeTeste('task', '/tarefas/abc'), '')).toEqual({
			tipo: 'link',
			href: '/tarefas/abc'
		});
		expect(destinoDoResultado(resultadoDeTeste('project', '/project/0'), '')).toEqual({
			tipo: 'link',
			href: '/project/0'
		});
	});
});

describe('juntarPaginasDaBusca', () => {
	it('soma os itens de cada tipo e fica com a paginação nova', () => {
		const primeira = paginaDeTeste({ tasks: [resultadoDeTeste('task', '/tarefas/1', 'A')] }, 1, 2);
		const segunda = paginaDeTeste(
			{
				tasks: [resultadoDeTeste('task', '/tarefas/2', 'B')],
				events: [resultadoDeTeste('event', '/calendarios', 'C')]
			},
			2,
			2
		);
		const junta = juntarPaginasDaBusca(primeira, segunda);
		expect(junta.results.tasks.map((item) => item.title)).toEqual(['A', 'B']);
		expect(junta.results.events.map((item) => item.title)).toEqual(['C']);
		expect(junta.meta.pagination?.page).toBe(2);
		expect(resultadosNaTela(junta)).toBe(3);
	});

	it('não altera as páginas recebidas', () => {
		const primeira = paginaDeTeste({ tasks: [resultadoDeTeste('task', '/tarefas/1')] }, 1, 2);
		juntarPaginasDaBusca(primeira, paginaDeTeste({ tasks: [resultadoDeTeste('task', '/tarefas/2')] }, 2, 2));
		expect(primeira.results.tasks).toHaveLength(1);
	});
});

describe('temMaisResultados', () => {
	it('só quando a página carregada não é a última', () => {
		expect(temMaisResultados(paginaDeTeste({}, 1, 3))).toBe(true);
		expect(temMaisResultados(paginaDeTeste({}, 3, 3))).toBe(false);
		expect(temMaisResultados(paginaDeTeste({}, 1, 0))).toBe(false);
		expect(temMaisResultados(null)).toBe(false);
	});
});

describe('buscaDaChegada', () => {
	it('lê o termo (sem espaços nas pontas) e os tipos', () => {
		expect(buscaDaChegada(new URLSearchParams('q=%20painel%20&types=tasks'))).toEqual({
			termo: 'painel',
			tipos: ['tasks']
		});
	});

	it('sem parâmetros: termo vazio e todos os tipos', () => {
		expect(buscaDaChegada(new URLSearchParams(''))).toEqual({
			termo: '',
			tipos: ['projects', 'stages', 'tasks', 'events']
		});
	});

	it('é o inverso de hrefDaBusca', () => {
		const href = hrefDaBusca('', 'integrar', ['stages', 'events']);
		expect(buscaDaChegada(new URL(href, 'http://x').searchParams)).toEqual({
			termo: 'integrar',
			tipos: ['stages', 'events']
		});
	});
});

describe('hrefDaBusca', () => {
	it('leva o termo e o filtro de tipos', () => {
		expect(hrefDaBusca('', ' painel ', ['tasks'])).toBe('/busca?q=painel&types=tasks');
	});

	it('todos os tipos e termo curto ficam fora', () => {
		expect(hrefDaBusca('/app', 'p', ['projects', 'stages', 'tasks', 'events'])).toBe('/app/busca');
	});
});
