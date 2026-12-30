/// <reference lib="webworker" />
/** Abre um .xlsx fora da página e lê as abas conforme são pedidas. */

import { atenderNoWorker } from '../atenderNoWorker';
import { Planilha } from './lerPlanilha';

export type PedidoDaPlanilha = { bytes: Uint8Array } | { aba: number };

let planilha: Planilha | null = null;

atenderNoWorker(async (pedido: PedidoDaPlanilha) => {
	if ('bytes' in pedido) {
		planilha = await Planilha.abrir(pedido.bytes);
		return planilha.resumo;
	}
	if (!planilha) throw new Error('Aba pedida antes de a planilha abrir.');
	return planilha.aba(pedido.aba);
});
