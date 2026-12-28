/**
 * Aba "Resumo" da coleção no celular (`ColecaoResumoMobile`):
 *
 * - andamento: a percentagem de etapas concluídas e as 4 faixas da barra
 *   (concluídas · vigentes · atrasadas · não iniciadas), com as MESMAS faixas e
 *   cores da capa da coleção (`utils/colecaoCapa.ts`);
 * - "Atrasadas" e "Próximos prazos": etapas de TODOS os projetos da coleção,
 *   tiradas do cronograma (`GET /api/colecoes/<id>/cronograma`, que já diz o
 *   estado de cada barra e deixa de fora reuniões e etapas sem data).
 *
 * Exemplo:
 *   const atrasadas = etapasAtrasadasDaColecao(cronograma);
 *   detalheDaEtapaDoResumo(atrasadas[0], '2026-12-06'); // "Painel DEGASE · venceu há 109 dias"
 */

import { contagemPorFaixa, type EtapasDaColecao, type FaixaEtapa } from '$lib/utils/colecaoCapa';
import { dataCurta, textoDoVencimento } from '$lib/utils/etapasMobile';
import type { SituacaoEtapa } from '$lib/utils/situacaoMobile';
import type { BarraEtapa, CollectionCronogramaData } from '$lib/types/collections';

export interface FaixaDoAndamento {
	faixa: FaixaEtapa;
	valor: number;
	/** "Concluídas", "Vigentes"… (o nome da capa, com maiúscula). */
	rotulo: string;
	/** Cor do segmento e da bolinha da legenda (token do app). */
	cor: string;
}

const FAIXAS_DO_ANDAMENTO: readonly { faixa: FaixaEtapa; rotulo: string; cor: string }[] = [
	{ faixa: 'concluidas', rotulo: 'Concluídas', cor: 'var(--ds-color-success-600)' },
	{ faixa: 'andamento', rotulo: 'Vigentes', cor: 'var(--ds-color-primary-600)' },
	{ faixa: 'atrasadas', rotulo: 'Atrasadas', cor: 'var(--ds-color-danger-600)' },
	// Não iniciadas = o resto do total: pinta como trilho (cinza), não como categoria.
	{ faixa: 'nao_iniciadas', rotulo: 'Não iniciadas', cor: 'var(--ds-color-neutral-300)' }
];

/**
 * As 4 faixas na ordem da barra, sempre as quatro (zeradas inclusive), para a
 * legenda não mudar de lugar entre coleções.
 *
 * Exemplo: `faixasDoAndamento({ etapas_total: 69, etapas_concluidas: 62, etapas_em_andamento: 0, etapas_atrasadas: 6 })`
 *          → Concluídas 62 · Vigentes 0 · Atrasadas 6 · Não iniciadas 1
 */
export function faixasDoAndamento(etapas: EtapasDaColecao): FaixaDoAndamento[] {
	const contagem = contagemPorFaixa(etapas);
	return FAIXAS_DO_ANDAMENTO.map((def) => ({ ...def, valor: contagem[def.faixa] }));
}

/**
 * Percentagem de etapas concluídas, arredondada; `null` sem etapas. Nunca mostra
 * 100% com etapa aberta (arredondaria para cima com 199 de 200).
 *
 * Exemplo: `percentualConcluido({ etapas_total: 69, etapas_concluidas: 62, … })` → `90`
 */
export function percentualConcluido(etapas: EtapasDaColecao): number | null {
	const total = etapas.etapas_total ?? 0;
	if (total <= 0) return null;
	const concluidas = etapas.etapas_concluidas ?? 0;
	const pct = Math.round((concluidas / total) * 100);
	return concluidas < total ? Math.min(pct, 99) : 100;
}

/** Etapa de algum projeto da coleção, numa lista do Resumo. */
export interface EtapaDoResumo {
	id: number;
	/** "3.19", o mesmo da aba Etapas do projeto; `null` se o servidor não mandou a posição. */
	codigo: string | null;
	nome: string;
	projetoId: number;
	projetoNome: string;
	/** "AAAA-MM-DD"; `null` = sem prazo (vai para o fim da lista). */
	dataFim: string | null;
	situacao: SituacaoEtapa;
}

const SITUACAO_DA_BARRA: Readonly<Record<BarraEtapa, SituacaoEtapa>> = {
	concluida: 'concluida',
	execucao: 'em_andamento',
	vencida: 'vencida',
	prevista: 'nao_iniciada'
};

function etapasDoCronograma(cronograma: CollectionCronogramaData, barras: readonly BarraEtapa[]): EtapaDoResumo[] {
	return cronograma.projetos.flatMap((projeto) =>
		projeto.etapas
			.filter((etapa) => barras.includes(etapa.barra))
			.map((etapa) => ({
				id: etapa.id,
				codigo: etapa.posicao ? `${projeto.id}.${etapa.posicao}` : null,
				nome: etapa.nome?.trim() || 'Etapa sem nome',
				projetoId: projeto.id,
				projetoNome: projeto.nome?.trim() || 'Projeto sem nome',
				dataFim: etapa.data_fim,
				situacao: SITUACAO_DA_BARRA[etapa.barra]
			}))
	);
}

/** Prazo mais cedo primeiro; sem prazo no fim; empate pelo nome do projeto. */
function porPrazo(a: EtapaDoResumo, b: EtapaDoResumo): number {
	if (a.dataFim !== b.dataFim) {
		if (a.dataFim === null) return 1;
		if (b.dataFim === null) return -1;
		return a.dataFim < b.dataFim ? -1 : 1;
	}
	return a.projetoNome.localeCompare(b.projetoNome, 'pt-BR');
}

/** Etapas vencidas de todos os projetos, a que venceu há mais tempo primeiro. */
export function etapasAtrasadasDaColecao(cronograma: CollectionCronogramaData): EtapaDoResumo[] {
	return etapasDoCronograma(cronograma, ['vencida']).sort(porPrazo);
}

/** Etapas abertas e no prazo (em andamento ou previstas), o prazo mais perto primeiro. */
export function proximosPrazosDaColecao(cronograma: CollectionCronogramaData): EtapaDoResumo[] {
	return etapasDoCronograma(cronograma, ['execucao', 'prevista']).sort(porPrazo);
}

/**
 * Segunda linha da etapa no Resumo: o projeto e o prazo.
 *
 * Exemplo: `detalheDaEtapaDoResumo({ …, projetoNome: 'Painel', dataFim: '2026-08-19', situacao: 'vencida' }, '2026-12-06')`
 *          → `'Painel · venceu há 109 dias'`
 */
export function detalheDaEtapaDoResumo(etapa: EtapaDoResumo, hojeIso: string): string {
	const prazo = prazoDaEtapaDoResumo(etapa, hojeIso);
	return prazo ? `${etapa.projetoNome} · ${prazo.texto}` : etapa.projetoNome;
}

/**
 * O prazo sozinho, para a tela pintar o atraso de vermelho; `null` sem prazo.
 *
 * Exemplo: `prazoDaEtapaDoResumo({ …, dataFim: '2026-08-19', situacao: 'vencida' }, '2026-12-06')`
 *          → `{ texto: 'venceu há 109 dias', perigo: true }`
 */
export function prazoDaEtapaDoResumo(
	etapa: EtapaDoResumo,
	hojeIso: string
): { texto: string; perigo: boolean } | null {
	if (!etapa.dataFim) return null;
	if (etapa.situacao === 'vencida') {
		// Minúscula: aqui o prazo vem no meio da linha, depois do projeto.
		return { texto: textoDoVencimento(etapa.dataFim, hojeIso).toLowerCase(), perigo: true };
	}
	return { texto: `até ${dataCurta(etapa.dataFim, hojeIso)}`, perigo: false };
}

/** Abas da coleção no celular. */
export type AbaDaColecao = 'resumo' | 'projetos';

// Memória da aba por coleção enquanto a página não recarrega: abrir um projeto
// e voltar devolve a pessoa à aba em que estava.
const abasLembradas = new Map<number, AbaDaColecao>();

export function abaLembradaDaColecao(colecaoId: number): AbaDaColecao {
	return abasLembradas.get(colecaoId) ?? 'resumo';
}

export function lembrarAbaDaColecao(colecaoId: number, aba: AbaDaColecao): void {
	abasLembradas.set(colecaoId, aba);
}
