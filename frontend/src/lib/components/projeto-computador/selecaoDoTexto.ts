/**
 * Leva a seleção da leitura para o editor que entra no lugar dela: quem arrasta para selecionar
 * antes de o editor existir não perde o que selecionou. Os dois têm o mesmo texto, então basta
 * contar letras.
 */

export interface TrechoSelecionado {
	inicio: number;
	fim: number;
}

/** O trecho selecionado dentro de `raiz`; `null` se não há seleção ou ela sai dali. */
export function trechoSelecionado(raiz: HTMLElement): TrechoSelecionado | null {
	const selecao = getSelection();
	if (!selecao || selecao.isCollapsed || selecao.rangeCount === 0) return null;
	const { startContainer, startOffset, endContainer, endOffset } = selecao.getRangeAt(0);
	if (!raiz.contains(startContainer) || !raiz.contains(endContainer)) return null;
	const letrasAte = (no: Node, posicao: number): number => {
		const trecho = document.createRange();
		trecho.setStart(raiz, 0);
		trecho.setEnd(no, posicao);
		return trecho.toString().length;
	};
	return { inicio: letrasAte(startContainer, startOffset), fim: letrasAte(endContainer, endOffset) };
}

/** Nó de texto e posição da n-ésima letra. No fim de um nó, `depois` pula para o começo do próximo. */
function pontoDaLetra(raiz: HTMLElement, letra: number, depois: boolean): [Node, number] | null {
	const textos = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
	let falta = letra;
	while (textos.nextNode()) {
		const no = textos.currentNode;
		const tamanho = no.textContent?.length ?? 0;
		if (depois ? falta < tamanho : falta <= tamanho) return [no, falta];
		falta -= tamanho;
	}
	return null;
}

export function selecionarTrecho(raiz: HTMLElement, { inicio, fim }: TrechoSelecionado): void {
	const de = pontoDaLetra(raiz, inicio, true);
	const ate = pontoDaLetra(raiz, fim, false);
	if (de && ate) getSelection()?.setBaseAndExtent(...de, ...ate);
}
