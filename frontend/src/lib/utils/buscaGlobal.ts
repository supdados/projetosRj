/**
 * Regras PURAS da Busca Global (`GET /api/busca`) que valem igual no desktop
 * (`routes/(app)/busca/+page.svelte`) e no celular (`components/busca-mobile/`):
 * termo mínimo, tipos de resultado (ordem, rótulos, filtro da URL, o
 * liga/desliga que nunca zera a seleção) e a quebra do "Rótulo: valor" que o
 * backend manda em `subtitle`/`meta`. Uma regra só, para as duas telas não
 * divergirem.
 *
 * Exemplo:
 *   tiposDoParametro('tasks,projects') // → ['projects', 'tasks']
 *   rotuloDosTiposEscolhidos(['stages']) // → 'Etapas'
 */
import type { SearchTypeKey } from '$lib/types/search';

/** Termo mínimo (mesma regra do backend: < 2 caracteres não dispara busca). */
export const TERMO_MINIMO_DA_BUSCA = 2;

/** Espera depois da última tecla antes de buscar. */
export const ESPERA_DA_DIGITACAO_MS = 300;

/** Itens por página do modo paginado (contrato do backend). */
export const ITENS_POR_PAGINA_DA_BUSCA = 40;

/** Ordem canônica dos tipos (espelha `SEARCH_TYPE_KEYS` do backend). */
export const TIPOS_DA_BUSCA: readonly SearchTypeKey[] = ['projects', 'stages', 'tasks', 'events'];

/** Nome de cada tipo: título da seção de resultados e opção do filtro. */
export const ROTULOS_DOS_TIPOS: Readonly<Record<SearchTypeKey, string>> = {
	projects: 'Projetos',
	stages: 'Etapas',
	tasks: 'Tarefas',
	events: 'Eventos'
};

/** O termo (já sem espaços nas pontas) dispara busca? */
export function termoBuscavel(termo: string): boolean {
	return termo.trim().length >= TERMO_MINIMO_DA_BUSCA;
}

/**
 * `?types=` (csv) → tipos válidos na ordem canônica; ausente, vazio ou só
 * inválidos = todos.
 *
 * Exemplo: `tiposDoParametro('events,xyz')` → `['events']`
 */
export function tiposDoParametro(bruto: string | null): SearchTypeKey[] {
	if (!bruto) return [...TIPOS_DA_BUSCA];
	const pedidos = bruto.split(',').map((pedaco) => pedaco.trim());
	const validos = TIPOS_DA_BUSCA.filter((tipo) => pedidos.includes(tipo));
	return validos.length > 0 ? validos : [...TIPOS_DA_BUSCA];
}

/**
 * `?page=` → página 1-based; qualquer coisa que não seja inteiro positivo = 1.
 *
 * Exemplo: `paginaDoParametro('3')` → `3`; `paginaDoParametro('-1')` → `1`
 */
export function paginaDoParametro(bruto: string | null): number {
	const numero = Number.parseInt(bruto ?? '', 10);
	return Number.isFinite(numero) && numero > 0 ? numero : 1;
}

/** Só um subconjunto dos tipos vai para a API/URL; todos = sem filtro. */
export function tiposParaAConsulta(escolhidos: readonly SearchTypeKey[]): SearchTypeKey[] | undefined {
	return escolhidos.length < TIPOS_DA_BUSCA.length ? [...escolhidos] : undefined;
}

/**
 * Texto do gatilho do filtro de tipos: "Todos os tipos", o nome do único
 * escolhido ou "N tipos".
 *
 * Exemplo: `rotuloDosTiposEscolhidos(['projects', 'tasks'])` → `'2 tipos'`
 */
export function rotuloDosTiposEscolhidos(escolhidos: readonly SearchTypeKey[]): string {
	if (escolhidos.length === TIPOS_DA_BUSCA.length) return 'Todos os tipos';
	if (escolhidos.length === 1) return ROTULOS_DOS_TIPOS[escolhidos[0]];
	return `${escolhidos.length} tipos`;
}

/** O tipo é o único escolhido (desmarcá-lo zeraria a seleção, então fica travado)? */
export function tipoTravado(escolhidos: readonly SearchTypeKey[], tipo: SearchTypeKey): boolean {
	return escolhidos.length === 1 && escolhidos[0] === tipo;
}

/**
 * Liga/desliga um tipo, na ordem canônica; desligar o último é no-op (a
 * busca nunca fica sem tipo).
 *
 * Exemplo: `alternarTipoDaBusca(['projects', 'tasks'], 'tasks')` → `['projects']`
 */
export function alternarTipoDaBusca(
	escolhidos: readonly SearchTypeKey[],
	tipo: SearchTypeKey
): SearchTypeKey[] {
	if (tipoTravado(escolhidos, tipo)) return [...escolhidos];
	if (escolhidos.includes(tipo)) return escolhidos.filter((atual) => atual !== tipo);
	return TIPOS_DA_BUSCA.filter((atual) => atual === tipo || escolhidos.includes(atual));
}

/** Pedaço da linha de meta: par "Rótulo: valor" ou texto solto (`rotulo` null). */
export interface SegmentoDaMeta {
	rotulo: string | null;
	valor: string;
}

/**
 * Quebra `subtitle`/`meta` do backend ("Status: X | Responsável: Y") em pares
 * "Rótulo: valor" — as telas mostram o rótulo apagado e o valor em destaque.
 *
 * Exemplo:
 *   segmentosDaMeta('Status: Em andamento | Sem projeto')
 *   // → [{ rotulo: 'Status', valor: 'Em andamento' }, { rotulo: null, valor: 'Sem projeto' }]
 */
export function segmentosDaMeta(bruto: string): SegmentoDaMeta[] {
	return bruto
		.split(' | ')
		.map((parte) => parte.trim())
		.filter((parte) => parte.length > 0)
		.map((parte) => {
			const separador = parte.indexOf(': ');
			if (separador <= 0) return { rotulo: null, valor: parte };
			return { rotulo: parte.slice(0, separador), valor: parte.slice(separador + 2) };
		});
}

/** `subtitle` e `meta` de um resultado numa linha só ("A | B"), sem os vazios. */
export function metaDoResultado(item: { subtitle: string; meta: string }): string {
	return [item.subtitle, item.meta].filter(Boolean).join(' | ');
}

/**
 * Contagem da busca, no texto do selo do desktop.
 *
 * Exemplo: `textoDeReferencias(1)` → `'1 referência'`; `textoDeReferencias(37)` → `'37 referências'`
 */
export function textoDeReferencias(total: number): string {
	return `${total} referência${total === 1 ? '' : 's'}`;
}
