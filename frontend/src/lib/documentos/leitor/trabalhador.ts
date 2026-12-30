/** Um worker por documento aberto, com prazo: quem passa dele é encerrado e o arquivo, recusado. */

import { ESPERA_MS } from './limites';
import { SemPrevia } from './recusa';
import type { Motivo } from './recusa';

export interface Pedido<P> {
	id: number;
	pedido: P;
}

export interface Resposta {
	id: number;
	valor?: unknown;
	motivo?: Motivo;
}

interface Espera {
	pronto: (valor: unknown) => void;
	falhou: (erro: Error) => void;
	relogio: ReturnType<typeof setTimeout>;
}

/** Exemplo: `await new Trabalhador<Uint8Array>(worker).pedir<DesenhoEmDados>(bytes)` */
export class Trabalhador<P> {
	readonly #worker: Worker;
	readonly #esperas = new Map<number, Espera>();
	#proximo = 0;
	#fechado: Motivo | null = null;

	constructor(worker: Worker) {
		this.#worker = worker;
		worker.onmessage = ({ data }: MessageEvent<Resposta>) => {
			const espera = this.#esperas.get(data.id);
			if (!espera) return;
			clearTimeout(espera.relogio);
			this.#esperas.delete(data.id);
			if (data.motivo) espera.falhou(new SemPrevia(data.motivo));
			else espera.pronto(data.valor);
		};
		worker.onerror = () => this.fechar('corrompido');
	}

	pedir<R>(pedido: P): Promise<R> {
		if (this.#fechado) return Promise.reject(new SemPrevia(this.#fechado));
		const id = this.#proximo++;
		return new Promise<R>((pronto, falhou) => {
			const relogio = setTimeout(() => this.fechar('grande'), ESPERA_MS);
			this.#esperas.set(id, { pronto: pronto as Espera['pronto'], falhou, relogio });
			this.#worker.postMessage({ id, pedido } satisfies Pedido<P>);
		});
	}

	fechar(motivo: Motivo = 'corrompido'): void {
		this.#fechado ??= motivo;
		this.#worker.terminate();
		for (const { falhou, relogio } of this.#esperas.values()) {
			clearTimeout(relogio);
			falhou(new SemPrevia(motivo));
		}
		this.#esperas.clear();
	}
}
