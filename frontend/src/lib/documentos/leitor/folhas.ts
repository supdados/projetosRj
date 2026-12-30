/** O que o leitor pede de um documento em folhas, seja Word, texto ou PDF. */

import type { Medidas } from './imagem';
import { FOLHAS_CSS, criarIsolada } from './isolada';

export interface Folhas {
	host: HTMLElement;
	pecas: HTMLElement[];
	/** Tamanho de cada folha a 100%, em px. */
	medidas: Medidas[];
	/** Refaz as folhas para a aproximação `z`. */
	escalar: (z: number) => void;
	fechar: () => void;
}

/** Folhas de HTML já paginado: cada papel mantém o tamanho dele e só é escalado. */
export function folhasDePapel(papeis: HTMLElement[], css: string): Omit<Folhas, 'medidas'> & {
	medir: () => Medidas[];
} {
	const { host, raiz } = criarIsolada(FOLHAS_CSS + css);
	const pecas = papeis.map((papel) => {
		const folha = document.createElement('div');
		folha.className = 'folha';
		folha.append(papel);
		return folha;
	});
	raiz.append(...pecas);
	let medidas: Medidas[] = [];
	const medir = (): Medidas[] => {
		medidas = papeis.map((papel) => ({ larg: papel.offsetWidth, alt: papel.offsetHeight }));
		return medidas;
	};
	const escalar = (z: number): void => {
		pecas.forEach((folha, i) => {
			folha.style.width = `${medidas[i].larg * z}px`;
			folha.style.height = `${medidas[i].alt * z}px`;
			papeis[i].style.transform = z === 1 ? '' : `scale(${z})`;
		});
	};
	return { host, pecas, medir, escalar, fechar: () => host.remove() };
}
