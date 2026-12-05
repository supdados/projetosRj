/**
 * Conta PURA da barra de progresso de etapas do app mobile
 * (`components/mobile/BarraProgressoEtapas.svelte`): fração preenchida e a
 * legenda "N de M etapas" + "N vencidas" (vermelho) ou "No prazo" (cinza).
 *
 * Exemplo:
 *   progressoDasEtapas({ concluidas: 8, total: 13, vencidas: 4 })
 *   // → { fracao: 0.615…, textoEtapas: '8 de 13 etapas', textoPrazo: '4 vencidas', atrasado: true }
 *
 * Sem o número de vencidas (`vencidas: null`, ex.: cartão da lista de
 * Projetos, cuja API só diz SE o projeto está atrasado), a direita vem de
 * `atrasado`: "Com atraso" (vermelho), "No prazo" ou vazia (`null`).
 */

import { plural } from '$lib/utils/colecaoCapa';

export interface ContagemDeEtapas {
	concluidas: number;
	total: number;
	/** `null` = número desconhecido; a legenda usa `atrasado`. */
	vencidas: number | null;
	/** Só com `vencidas: null`: há atraso? `null`/ausente = não se sabe (sem legenda). */
	atrasado?: boolean | null;
}

export interface ProgressoDasEtapas {
	/** Entre 0 e 1. */
	fracao: number;
	textoEtapas: string;
	textoPrazo: string;
	/** Há etapa vencida: a legenda da direita fica vermelha. */
	atrasado: boolean;
}

/** Inteiro não negativo (dado ausente/negativo vira 0). */
function contagem(valor: number): number {
	return Number.isFinite(valor) ? Math.max(0, Math.floor(valor)) : 0;
}

/** Concluídas nunca passam do total; total 0 dá barra vazia. */
export function progressoDasEtapas(etapas: ContagemDeEtapas): ProgressoDasEtapas {
	const total = contagem(etapas.total);
	const concluidas = Math.min(contagem(etapas.concluidas), total);
	return {
		fracao: total === 0 ? 0 : concluidas / total,
		textoEtapas: `${concluidas} de ${plural(total, 'etapa')}`,
		...legendaDoPrazo(etapas)
	};
}

/** Direita da legenda: "N vencidas", "Com atraso", "No prazo" ou nada. */
function legendaDoPrazo(etapas: ContagemDeEtapas): Pick<ProgressoDasEtapas, 'textoPrazo' | 'atrasado'> {
	if (etapas.vencidas === null) {
		if (etapas.atrasado === true) return { textoPrazo: 'Com atraso', atrasado: true };
		if (etapas.atrasado === false) return { textoPrazo: 'No prazo', atrasado: false };
		return { textoPrazo: '', atrasado: false };
	}
	const vencidas = contagem(etapas.vencidas);
	return {
		textoPrazo: vencidas > 0 ? plural(vencidas, 'vencida') : 'No prazo',
		atrasado: vencidas > 0
	};
}
