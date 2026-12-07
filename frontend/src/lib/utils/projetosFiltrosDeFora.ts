/**
 * Filtros "de fora" da lista de Projetos no celular: os do desktop que chegam
 * pela URL (painel, coleção, link compartilhado) e não têm controle no celular
 * (`FiltrosDeFora`, `utils/projetosMobile.ts`). Sem isto eles filtram calados e
 * a lista parece incompleta; aqui ficam a contagem da pílula "+N filtros", as
 * linhas da folha "Mais filtros" (rótulo e valor como no desktop) e o "Limpar",
 * que tira só eles (Área, Situação e Prioridade do celular ficam).
 *
 * Exemplo:
 *   const deFora = { status: 'Finalizado', delivery_type: 'Sistema' };
 *   contarFiltrosDeFora(deFora, null);      // → 2
 *   rotuloDaPilulaDeFora(2);                // → '+2 filtros'
 *   semFiltrosDeFora(deFora, null);         // → {}
 */

import type { ObjetivoCatalogo } from '$lib/api/projects';
import type { ColecaoResumo } from '$lib/types/collections';
import type { AbepIndicadorOption } from '$lib/types/projects';
import type { FiltrosDeFora } from './projetosMobile';

export type FiltroDeFora = keyof FiltrosDeFora;

/** Sem `?status=` a API aplica este; ele não é filtro "a mais". */
const STATUS_PADRAO_DA_API = 'Vigente';

/** Ordem dos controles na tela do desktop (área, status, depois "Mais filtros"). */
const ORDEM_DO_DESKTOP: readonly FiltroDeFora[] = [
	'apenas_orgao',
	'status',
	'delivery_type',
	'colecao',
	'objetivo',
	'special_project',
	'abep_indicator'
];

/**
 * Nomes dos campos como o desktop os mostra: o segmento "Apenas a área" do
 * seletor de área, os `ariaLabel`/`allLabel` dos filtros da lista ("Filtrar por
 * tipo de entrega", "Todos os objetivos EEGD") e, para "Projeto especial" (sem
 * controle na lista), o rótulo do campo no detalhe do projeto.
 */
export const ROTULOS_DOS_FILTROS_DE_FORA: Record<FiltroDeFora, string> = {
	apenas_orgao: 'Apenas a área',
	status: 'Status',
	delivery_type: 'Tipo de entrega',
	colecao: 'Coleção',
	objetivo: 'Objetivo EEGD',
	special_project: 'Projeto especial',
	abep_indicator: 'Indicador ABEP'
};

/** O que traduz ids e códigos em nomes; `null` = catálogo ainda não chegou. */
export interface NomesDosFiltrosDeFora {
	siglaDaArea: string | null;
	colecoes: readonly Pick<ColecaoResumo, 'id' | 'nome'>[] | null;
	objetivos: readonly ObjetivoCatalogo[] | null;
	abep: readonly AbepIndicadorOption[];
}

export interface LinhaDoFiltroDeFora {
	chave: FiltroDeFora;
	rotulo: string;
	valor: string;
}

/**
 * O filtro muda a lista? `status` só quando difere do padrão da API ("" =
 * "Todos os status" também conta); `apenas_orgao` só com uma área escolhida
 * (`consultaDaLista` o descarta sem área).
 */
function filtroDeForaAplicado(deFora: FiltrosDeFora, chave: FiltroDeFora, area: number | null): boolean {
	if (chave === 'status') return deFora.status !== undefined && deFora.status !== STATUS_PADRAO_DA_API;
	if (chave === 'apenas_orgao') return deFora.apenas_orgao === true && area !== null;
	const valor = deFora[chave];
	return valor !== undefined && valor !== '';
}

/** Filtros de fora que estão mudando a lista, na ordem do desktop. */
export function filtrosDeForaAtivos(deFora: FiltrosDeFora, area: number | null): FiltroDeFora[] {
	return ORDEM_DO_DESKTOP.filter((chave) => filtroDeForaAplicado(deFora, chave, area));
}

/** N da pílula "+N filtros" (0 = a pílula não aparece). */
export function contarFiltrosDeFora(deFora: FiltrosDeFora, area: number | null): number {
	return filtrosDeForaAtivos(deFora, area).length;
}

/** "Limpar" da folha: tira exatamente o que a pílula conta e mantém o resto. */
export function semFiltrosDeFora(deFora: FiltrosDeFora, area: number | null): FiltrosDeFora {
	const resto: FiltrosDeFora = { ...deFora };
	for (const chave of filtrosDeForaAtivos(deFora, area)) delete resto[chave];
	return resto;
}

/** "+1 filtro" / "+3 filtros". */
export function rotuloDaPilulaDeFora(total: number): string {
	return `+${total} ${total === 1 ? 'filtro' : 'filtros'}`;
}

/** Nome acessível da pílula, no molde do botão de ajustes ("Filtros, 2 ativos"). */
export function rotuloAcessivelDaPilulaDeFora(total: number): string {
	return `Mais filtros, ${total} ${total === 1 ? 'ativo' : 'ativos'}`;
}

function nomeDaColecao(id: number | undefined, nomes: NomesDosFiltrosDeFora): string {
	if (id === undefined || nomes.colecoes === null) return '';
	return nomes.colecoes.find((colecao) => colecao.id === id)?.nome ?? String(id);
}

function descricaoDoObjetivo(id: string | undefined, nomes: NomesDosFiltrosDeFora): string {
	if (!id || nomes.objetivos === null) return '';
	return nomes.objetivos.find((objetivo) => String(objetivo.id) === id)?.descricao ?? id;
}

function rotuloDoAbep(valor: string | undefined, nomes: NomesDosFiltrosDeFora): string {
	if (!valor) return '';
	return nomes.abep.find((opcao) => opcao.value === valor)?.label ?? valor;
}

/** Valor de cada filtro como o desktop o mostra no seletor (nome, não id). */
const VALOR_DO_FILTRO: Record<FiltroDeFora, (deFora: FiltrosDeFora, nomes: NomesDosFiltrosDeFora) => string> = {
	apenas_orgao: (_deFora, nomes) => nomes.siglaDaArea ?? '',
	status: (deFora) => deFora.status || 'Todos os status',
	delivery_type: (deFora) => deFora.delivery_type ?? '',
	colecao: (deFora, nomes) => nomeDaColecao(deFora.colecao, nomes),
	objetivo: (deFora, nomes) => descricaoDoObjetivo(deFora.objetivo, nomes),
	special_project: (deFora) => deFora.special_project ?? '',
	abep_indicator: (deFora, nomes) => rotuloDoAbep(deFora.abep_indicator, nomes)
};

/**
 * Linhas da folha "Mais filtros". Valor vazio = nome ainda carregando (coleção,
 * objetivo); id/código cru = o catálogo chegou e não o tem.
 */
export function linhasDosFiltrosDeFora(
	deFora: FiltrosDeFora,
	area: number | null,
	nomes: NomesDosFiltrosDeFora
): LinhaDoFiltroDeFora[] {
	return filtrosDeForaAtivos(deFora, area).map((chave) => ({
		chave,
		rotulo: ROTULOS_DOS_FILTROS_DE_FORA[chave],
		valor: VALOR_DO_FILTRO[chave](deFora, nomes)
	}));
}
