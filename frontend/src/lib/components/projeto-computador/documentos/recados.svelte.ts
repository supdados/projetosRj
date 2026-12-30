/** O recado no pé da prévia e da lista: exclusão com "Desfazer", ou um erro. Some em 7 segundos. */

import type { DocumentoDoProjeto } from '$lib/documentos/tipos';
import type { Recado } from './acoes';
import { cortarNome, medidor } from './nomes';

const DURACAO_MS = 7000;

export class Recados {
	atual = $state.raw<Recado | null>(null);
	/** Os que o "Desfazer" traz de volta, juntos. */
	#excluidos: { id: number; desfazer: () => Promise<void> }[] = [];
	#relogio: ReturnType<typeof setTimeout> | undefined;

	get podeDesfazer(): boolean {
		return this.#excluidos.length > 0;
	}

	avisar(texto: string): void {
		this.#mostrar({ texto: () => texto, desfazer: this.podeDesfazer });
	}

	foiExcluido({ id, nome }: DocumentoDoProjeto, desfazer: () => Promise<void>): void {
		this.#excluidos.push({ id, desfazer });
		const quantos = this.#excluidos.length;
		const texto = (larg: number): string =>
			quantos > 1
				? `${quantos} documentos excluídos`
				: `${cortarNome(nome, larg, medidor('500 13.5px'))} excluído`;
		this.#mostrar({ texto, desfazer: true });
	}

	/** Traz todos de volta; devolve o primeiro excluído. */
	async desfazer(): Promise<number | null> {
		const voltam = this.#excluidos;
		this.apagar();
		await Promise.all(voltam.map(({ desfazer }) => desfazer()));
		return voltam[0]?.id ?? null;
	}

	/** Com o mouse em cima, o recado espera. */
	segurar(sim: boolean): void {
		clearTimeout(this.#relogio);
		if (!sim && this.atual) this.#relogio = setTimeout(() => this.apagar(), DURACAO_MS);
	}

	apagar(): void {
		clearTimeout(this.#relogio);
		this.#excluidos = [];
		this.atual = null;
	}

	#mostrar(novo: Recado): void {
		this.atual = novo;
		this.segurar(false);
	}
}
