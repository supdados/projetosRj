import type { TipoDeMencao } from '$lib/observacao/tipos';

/**
 * O item mencionado está na página, onde a Observação expandida o cobre? Só aí ela precisa voltar ao
 * tamanho normal para mostrá-lo. O documento abre por cima, e ela continua como estava.
 *
 * Exemplo: `destinoNaPagina('etapa')` → `true`; `destinoNaPagina('documento')` → `false`
 */
export const destinoNaPagina = (tipo: TipoDeMencao): boolean => tipo !== 'documento';
