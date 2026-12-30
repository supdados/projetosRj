/**
 * Cores das situações de etapa nas Coleções: o card, a barra de progresso (topo
 * e tabela) e o cronograma leem daqui. É o padrão do app (selo de status, donut
 * do dashboard): verde = concluída, azul = em execução, vermelho = atrasada,
 * cinza = ainda não começou.
 *
 * Classes em mapa ESTÁTICO — o Tailwind só compila classe inteira no fonte.
 */
import type { AndamentoDoCartao } from '$lib/utils/colecaoCapa';
import type { BarraEtapa } from '$lib/types/collections';

const VERDE = 'bg-success-600 dark:bg-success-400';
const AZUL = 'bg-primary-600 dark:bg-primary-400';
const VERMELHO = 'bg-fill-danger';
const CINZA = 'bg-progress-track';

/** Partes da barra de progresso (`andamentoDoCartao(...).partes`). */
export const COR_DA_PARTE: Readonly<Record<AndamentoDoCartao['partes'][number]['faixa'], string>> = {
	concluidas: VERDE,
	atrasadas: VERMELHO,
	resto: CINZA
};

/** Barras e legenda do cronograma. */
export const COR_NO_CRONOGRAMA: Readonly<Record<BarraEtapa, string>> = {
	concluida: VERDE,
	execucao: AZUL,
	vencida: VERMELHO,
	prevista: CINZA
};
