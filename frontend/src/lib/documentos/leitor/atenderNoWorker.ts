/// <reference lib="webworker" />
/** O lado do worker de `Trabalhador`: responde a cada pedido com o valor ou com o motivo da recusa. */

import { motivoDe } from './recusa';
import type { Pedido, Resposta } from './trabalhador';

export function atenderNoWorker<P>(atender: (pedido: P) => Promise<unknown>): void {
	const escopo = self as unknown as DedicatedWorkerGlobalScope;
	escopo.onmessage = async ({ data: { id, pedido } }: MessageEvent<Pedido<P>>) => {
		let resposta: Resposta;
		try {
			resposta = { id, valor: await atender(pedido) };
		} catch (erro) {
			resposta = { id, motivo: motivoDe(erro) };
		}
		try {
			escopo.postMessage(resposta);
		} catch (erro) {
			// Valor que não atravessa para a página: sem isto, ela esperaria até o prazo.
			escopo.postMessage({ id, motivo: motivoDe(erro) } satisfies Resposta);
		}
	};
}
