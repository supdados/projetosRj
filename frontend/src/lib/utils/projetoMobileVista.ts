/**
 * Estado do Detalhe do projeto mobile guardado na URL (`/projetos/<id>?…`),
 * para o voltar do navegador e o link direto funcionarem:
 *
 * - `?aba=etapas|tarefas` — aba do controle segmentado (Resumo é o padrão e
 *   não vai na URL);
 * - `?etapa=<id>` — detalhe da etapa;
 * - `?tarefa=<id>` — detalhe da tarefa (vence a etapa, que fica para o voltar).
 *
 * Os outros parâmetros (ex.: `focus_etapa`, `historico`) ficam intocados.
 *
 * Exemplo:
 *   lerVista(new URLSearchParams('aba=etapas&etapa=6530'))
 *   // → { aba: 'etapas', etapaId: 6530, tarefaId: null }
 *   buscaDaVista(new URLSearchParams('aba=etapas'), { etapaId: 6530 }) // → '?aba=etapas&etapa=6530'
 */

export type AbaDoProjeto = 'resumo' | 'etapas' | 'tarefas';

export interface VistaDoProjeto {
	aba: AbaDoProjeto;
	etapaId: number | null;
	tarefaId: number | null;
}

const ABAS: readonly AbaDoProjeto[] = ['resumo', 'etapas', 'tarefas'];

/** Id positivo do parâmetro; qualquer outra coisa vira `null`. */
function idDoParametro(valor: string | null): number | null {
	if (valor === null || !/^\d+$/.test(valor)) return null;
	const id = Number(valor);
	return id > 0 ? id : null;
}

export function lerVista(busca: URLSearchParams): VistaDoProjeto {
	const aba = busca.get('aba');
	return {
		aba: ABAS.includes(aba as AbaDoProjeto) ? (aba as AbaDoProjeto) : 'resumo',
		etapaId: idDoParametro(busca.get('etapa')),
		tarefaId: idDoParametro(busca.get('tarefa'))
	};
}

/**
 * O que mostrar sem o detalhe do projeto: a `falha`; os blocos do `projeto`; ou só
 * o `topo`, quando a URL abre direto numa etapa ou tarefa (o formato é outro).
 *
 * Exemplo: `telaSemDados(lerVista(new URLSearchParams('etapa=6530')), 'loading')` → `'topo'`
 */
export function telaSemDados(
	vista: VistaDoProjeto,
	estado: 'loading' | 'ready' | 'error'
): 'falha' | 'projeto' | 'topo' {
	if (estado === 'error') return 'falha';
	return vista.etapaId === null && vista.tarefaId === null ? 'projeto' : 'topo';
}

/** Nova query (`?…` ou `''`) com as partes trocadas; `null` apaga a parte. */
export function buscaDaVista(atual: URLSearchParams, mudancas: Partial<VistaDoProjeto>): string {
	const busca = new URLSearchParams(atual);
	if (mudancas.aba !== undefined) {
		if (mudancas.aba === 'resumo') busca.delete('aba');
		else busca.set('aba', mudancas.aba);
	}
	if (mudancas.etapaId !== undefined) definirId(busca, 'etapa', mudancas.etapaId);
	if (mudancas.tarefaId !== undefined) definirId(busca, 'tarefa', mudancas.tarefaId);
	const texto = busca.toString();
	return texto ? `?${texto}` : '';
}

function definirId(busca: URLSearchParams, nome: string, id: number | null): void {
	if (id === null) busca.delete(nome);
	else busca.set(nome, String(id));
}

/**
 * Caminho do PRÓPRIO projeto: o detalhe (`/projetos/114`, com qualquer `?…`) ou
 * uma subpágina dele (`/projetos/114/historico`). Nenhum dos dois é origem do
 * "voltar": vindo deles, a origem é a que o projeto já tinha.
 */
function ehDoProprioProjeto(caminho: string, projetoId: number, base: string): boolean {
	const raiz = `${base}/projetos/${projetoId}`;
	return caminho === raiz || caminho.startsWith(`${raiz}/`);
}

/**
 * Para onde o "voltar" do cabeçalho do projeto leva: a página do app de onde a
 * pessoa veio (coleção, Início, Tarefas, busca…) ou `null` quando ela entrou
 * direto no projeto ou veio da própria lista de Projetos — aí vale o padrão
 * (`/projetos`). Navegações dentro do mesmo projeto (abas, etapa, tarefa) e as
 * subpáginas dele (Histórico) não contam como origem: devolvem `anterior`, a
 * origem que o projeto já tinha. Sem isso, voltar do Histórico (que monta o
 * detalhe de novo) gravava o Histórico como origem e o "voltar" do detalhe
 * levava de volta a ele, em laço.
 *
 * Exemplo:
 *   origemDoVoltar(new URL('https://x/colecoes/7'), 114) // → '/colecoes/7'
 *   origemDoVoltar(new URL('https://x/projetos/114?aba=etapas'), 114) // → null
 *   origemDoVoltar(new URL('https://x/projetos/114/historico'), 114, '', '/colecoes/7') // → '/colecoes/7'
 */
export function origemDoVoltar(
	de: URL | null,
	projetoId: number,
	base = '',
	anterior: string | null = null
): string | null {
	if (de === null) return null;
	const caminho = de.pathname;
	if (caminho === `${base}/projetos` || caminho === `${base}/projetos/`) return null;
	if (ehDoProprioProjeto(caminho, projetoId, base)) return anterior;
	return `${caminho}${de.search}`;
}

/**
 * Origem do "voltar" de cada projeto nesta sessão do app (zera ao recarregar):
 * o detalhe é montado de novo ao voltar de uma subpágina e perderia a origem.
 */
const origensDoVoltar = new Map<number, string | null>();

/** Guarda a origem decidida para o projeto (`null` = o padrão, a lista). */
export function lembrarOrigemDoVoltar(projetoId: number, origem: string | null): void {
	origensDoVoltar.set(projetoId, origem);
}

/** A origem guardada do projeto; `null` quando nunca foi decidida ou é o padrão. */
export function origemLembradaDoVoltar(projetoId: number): string | null {
	return origensDoVoltar.get(projetoId) ?? null;
}
