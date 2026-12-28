/**
 * Regras PURAS da Busca no celular (`components/busca-mobile/BuscaMobile`):
 * para onde cada resultado leva dentro do app mobile, a junção das páginas da
 * rolagem infinita e a URL da tela (`/busca?q=…&types=…`).
 *
 * Os `url` da API são caminhos da app Flask feitos para o desktop
 * (`/project/<id>`, `/project/<id>?focus_etapa=<id>`, `/tarefas/<id>`,
 * `/calendarios`): no celular viram as telas mobile (detalhe do projeto, da
 * etapa e da tarefa) sem passar pelos redirecionamentos do servidor.
 *
 * Exemplo:
 *   destinoDoResultado({ type: 'stage', url: '/project/114?focus_etapa=6530' }, '')
 *   // → { tipo: 'etapa', href: '/projetos/114?aba=etapas&etapa=6530' }
 */
import type { GlobalSearchData, SearchResultItem, SearchTypeKey } from '$lib/types/search';
import { TIPOS_DA_BUSCA, termoBuscavel, tiposDoParametro, tiposParaAConsulta } from './buscaGlobal';
import { hrefDaTarefa } from './tarefasPaginaMobile';

/** Termo e tipos com que a tela abre. */
export interface BuscaDaChegada {
	termo: string;
	tipos: SearchTypeKey[];
}

/**
 * Termo e tipos da URL de chegada. A tela passa `location.search`, não o
 * `page.url`: a URL é atualizada com `replaceState` (rota rasa), e ao VOLTAR
 * de um resultado o SvelteKit navega para a URL de antes dele (`/busca`), embora
 * a barra mostre `/busca?q=…` — só o `location` tem o termo.
 *
 * Exemplo: `buscaDaChegada(new URLSearchParams('q=%20painel%20&types=tasks'))`
 * → `{ termo: 'painel', tipos: ['tasks'] }`
 */
export function buscaDaChegada(parametros: URLSearchParams): BuscaDaChegada {
	return {
		termo: (parametros.get('q') ?? '').trim(),
		tipos: tiposDoParametro(parametros.get('types'))
	};
}

/**
 * Para onde um resultado leva:
 * - `link`: navegação comum (projeto, evento ou um `url` desconhecido);
 * - `etapa`: detalhe da etapa no projeto, aberto "por dentro" (o voltar dele
 *   usa o histórico e cai de novo na busca);
 * - `tarefa`: detalhe da tarefa no projeto dela (`project_id`), também por dentro;
 * - `servidor`: tarefa sem projeto, que não tem detalhe mobile — o `url` do
 *   servidor abre com carregamento completo.
 */
export type DestinoDoResultado =
	| { tipo: 'link'; href: string }
	| { tipo: 'etapa'; href: string }
	| { tipo: 'tarefa'; href: string }
	| { tipo: 'servidor'; href: string };

/** O que decide o destino de um resultado. */
type ItemDaBusca = Pick<SearchResultItem, 'type' | 'url' | 'project_id'>;

/** Id positivo de um pedaço de caminho/parâmetro, ou `null`. */
function idPositivo(valor: string | null | undefined): number | null {
	if (!valor || !/^\d+$/.test(valor)) return null;
	const id = Number(valor);
	return id > 0 ? id : null;
}

/** `url` da API como `URL` (os caminhos são relativos à raiz do app). */
function urlDoResultado(url: string): URL | null {
	try {
		return new URL(url, 'http://app.invalid');
	} catch {
		return null;
	}
}

/** Projeto de `/project/<id>` (Flask) ou `/projetos/<id>` (SPA). */
function projetoDoCaminho(caminho: string): number | null {
	return idPositivo(caminho.match(/^\/(?:project|projetos)\/(\d+)\/?$/)?.[1]);
}

function destinoDaEtapa(alvo: URL, base: string): DestinoDoResultado | null {
	const projetoId = projetoDoCaminho(alvo.pathname);
	const etapaId = idPositivo(alvo.searchParams.get('focus_etapa'));
	if (projetoId === null || etapaId === null) return null;
	// A aba Etapas fica por baixo: fechar o detalhe num link direto cai nela.
	return { tipo: 'etapa', href: `${base}/projetos/${projetoId}?aba=etapas&etapa=${etapaId}` };
}

function destinoDoProjeto(alvo: URL, base: string): DestinoDoResultado | null {
	const projetoId = projetoDoCaminho(alvo.pathname);
	return projetoId === null ? null : { tipo: 'link', href: `${base}/projetos/${projetoId}` };
}

function destinoDaTarefa(alvo: URL, item: ItemDaBusca, base: string): DestinoDoResultado | null {
	const tarefaId = idPositivo(alvo.pathname.match(/^\/tarefas\/(\d+)\/?$/)?.[1]);
	if (tarefaId === null) return null;
	if (!item.project_id) return { tipo: 'servidor', href: item.url };
	return { tipo: 'tarefa', href: hrefDaTarefa(base, item.project_id, tarefaId) };
}

/**
 * Destino mobile de um resultado da busca. Evento (e qualquer `url` que não
 * se reconheça) segue o `url` da API, como no desktop.
 *
 * Exemplo:
 *   destinoDoResultado({ type: 'task', url: '/tarefas/538', project_id: 114 }, '')
 *   // → { tipo: 'tarefa', href: '/projetos/114?aba=tarefas&tarefa=538' }
 *   destinoDoResultado({ type: 'event', url: '/calendarios' }, '') // → { tipo: 'link', href: '/calendarios' }
 */
export function destinoDoResultado(
	item: ItemDaBusca,
	base: string
): DestinoDoResultado {
	const alvo = urlDoResultado(item.url);
	const comoVeio: DestinoDoResultado = { tipo: 'link', href: item.url };
	if (alvo === null) return comoVeio;
	if (item.type === 'project') return destinoDoProjeto(alvo, base) ?? comoVeio;
	if (item.type === 'stage') return destinoDaEtapa(alvo, base) ?? comoVeio;
	if (item.type === 'task') return destinoDaTarefa(alvo, item, base) ?? comoVeio;
	return comoVeio;
}

/**
 * Próxima página da rolagem infinita somada à lista na tela: os resultados
 * de cada tipo se juntam (a API pagina a lista plana projetos → etapas →
 * tarefas → eventos, então a ordem dos grupos se mantém); contagens e
 * paginação vêm da página nova.
 *
 * Exemplo: `juntarPaginasDaBusca(pagina1, pagina2).results.tasks` = tarefas da 1ª + da 2ª.
 */
export function juntarPaginasDaBusca(atual: GlobalSearchData, proxima: GlobalSearchData): GlobalSearchData {
	const results = { ...atual.results };
	for (const tipo of TIPOS_DA_BUSCA) {
		results[tipo] = [...atual.results[tipo], ...proxima.results[tipo]];
	}
	return { ...proxima, results };
}

/** Há página depois da última carregada? */
export function temMaisResultados(dados: Pick<GlobalSearchData, 'meta'> | null): boolean {
	const paginacao = dados?.meta.pagination;
	return paginacao !== undefined && paginacao.page < paginacao.total_pages;
}

/** Quantos resultados já estão na tela (somando os tipos). */
export function resultadosNaTela(dados: Pick<GlobalSearchData, 'results'>): number {
	return TIPOS_DA_BUSCA.reduce((soma, tipo) => soma + dados.results[tipo].length, 0);
}

/**
 * Endereço da tela de busca com o termo e o filtro de tipos (voltar de um
 * resultado ou recarregar reabre a mesma busca). Termo curto não vai.
 *
 * Exemplo: `hrefDaBusca('', 'painel', ['tasks'])` → `'/busca?q=painel&types=tasks'`
 */
export function hrefDaBusca(base: string, termo: string, tipos: readonly SearchTypeKey[]): string {
	const parametros = new URLSearchParams();
	const limpo = termo.trim();
	if (termoBuscavel(limpo)) parametros.set('q', limpo);
	const subconjunto = tiposParaAConsulta(tipos);
	if (subconjunto) parametros.set('types', subconjunto.join(','));
	const texto = parametros.toString();
	return `${base}/busca${texto ? `?${texto}` : ''}`;
}
