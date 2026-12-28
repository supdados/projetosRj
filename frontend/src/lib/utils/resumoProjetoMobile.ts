/**
 * Regras PURAS da aba Resumo do projeto no celular (proposta A, "Objeto",
 * escolhida em 28/12/2026; `components/projeto-mobile/ProjetoResumo.svelte`):
 * o objeto 3D do tipo de entrega, as peças da barra (um tijolo por etapa ou a
 * barra contínua) e a seção de etapas que pedem ação.
 *
 * Exemplo:
 *   objetoDoProjeto('Sistema');            // '/static/img/colecoes/grande/servico_digital-primary.webp'
 *   pecasDoProgresso(etapas, '2026-12-28'); // [{ tom: 'concluida', peso: 1 }, …]
 *   secaoDoResumo(etapas, '2026-12-28');    // { grupo: 'vencidas', rotulo: 'Vencidas', etapas: […] }
 */

import { imagemDoIcone } from '$lib/icons/collectionIdentity';
import type { CollectionIconId } from '$lib/types/collections';
import {
	agruparEtapas,
	diasEntre,
	etapasDoFluxo,
	legendaDoPrazo,
	type EtapaDoFluxo,
	type GrupoComEtapas,
	type LegendaDoPrazo
} from './etapasMobile';
import { textoDoVencimento } from './pendentesMobile';
import { etapaVencida } from './situacaoMobile';

// --- Objeto -------------------------------------------------------------------

/** Objeto de cada tipo de entrega (`catalogs/delivery_types.py`), em minúsculas. */
const OBJETO_DO_TIPO: ReadonlyMap<string, CollectionIconId> = new Map([
	['sistema', 'servico_digital'],
	['painel', 'dados'],
	['fluxo processual', 'tramitacao'],
	['norma', 'processos'],
	['instrumento de parceria', 'integracao']
]);

/** Pasta 3D dos projetos "Outro" ou sem tipo de entrega. */
export const OBJETO_NEUTRO = '/static/img/projetos/pasta-primary.webp';

/** Imagem 3D (384 px) do tipo de entrega; "Outro", vazio ou desconhecido = a pasta. */
export function objetoDoProjeto(tipoDeEntrega: string | null | undefined): string {
	const icone = OBJETO_DO_TIPO.get((tipoDeEntrega ?? '').trim().toLowerCase());
	return icone ? imagemDoIcone(icone, 'primary', true) : OBJETO_NEUTRO;
}

// --- Barra --------------------------------------------------------------------

/** Acima disto os tijolos ficariam finos demais num celular de 320. */
export const MAXIMO_DE_TIJOLOS = 30;

export type TomDaPeca = 'concluida' | 'vencida' | 'aberta';

/** Pedaço da barra: um tijolo (`peso` 1) ou, na barra contínua, uma situação inteira. */
export interface PecaDoProgresso {
	tom: TomDaPeca;
	peso: number;
}

const ORDEM_DOS_TONS: readonly TomDaPeca[] = ['concluida', 'vencida', 'aberta'];

function tomDaEtapa(etapa: EtapaDoFluxo, hojeIso: string): TomDaPeca {
	if (etapa.done) return 'concluida';
	return etapaVencida(etapa, hojeIso) ? 'vencida' : 'aberta';
}

/** Até 30 etapas, um tijolo por etapa na ordem do projeto; acima, uma faixa por situação. */
export function pecasDoProgresso(etapas: readonly EtapaDoFluxo[], hojeIso: string): PecaDoProgresso[] {
	const tons = etapasDoFluxo(etapas).map((etapa) => tomDaEtapa(etapa, hojeIso));
	if (tons.length <= MAXIMO_DE_TIJOLOS) return tons.map((tom) => ({ tom, peso: 1 }));
	return ORDEM_DOS_TONS.map((tom) => ({ tom, peso: tons.filter((t) => t === tom).length })).filter(
		(peca) => peca.peso > 0
	);
}

// --- Seção de etapas ------------------------------------------------------------

/** Linhas à vista na seção; o resto fica em "Ver todas (N)", na aba Etapas. */
export const ETAPAS_A_VISTA = 3;

/** Prazo mais antigo primeiro; sem prazo por último; empate = ordem do projeto. */
function porPrazo(a: Pick<EtapaDoFluxo, 'data_fim'>, b: Pick<EtapaDoFluxo, 'data_fim'>): number {
	if (a.data_fim === b.data_fim) return 0;
	if (!a.data_fim) return 1;
	if (!b.data_fim) return -1;
	return a.data_fim < b.data_fim ? -1 : 1;
}

/**
 * O que pede ação: as vencidas; sem elas, as em andamento; sem elas, as a
 * fazer. `null` quando tudo está concluído (ou não há etapas).
 */
export function secaoDoResumo<T extends EtapaDoFluxo>(
	etapas: readonly T[],
	hojeIso: string
): GrupoComEtapas<T> | null {
	const grupo = agruparEtapas(etapas, hojeIso).find((g) => g.grupo !== 'concluidas');
	return grupo ? { ...grupo, etapas: [...grupo.etapas].sort(porPrazo) } : null;
}

/** "Venceu há 160 dias" (vermelho) ou a legenda de prazo da aba Etapas. */
export function prazoNoResumo(etapa: EtapaDoFluxo, hojeIso: string): LegendaDoPrazo | null {
	if (etapa.data_fim && etapaVencida(etapa, hojeIso)) {
		return { texto: textoDoVencimento(diasEntre(etapa.data_fim, hojeIso)), perigo: true };
	}
	return legendaDoPrazo(etapa, hojeIso);
}
