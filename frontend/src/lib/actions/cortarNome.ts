/**
 * Encurta o nome (`nome`, dentro de `caixa`) até o que vem depois dele caber nas
 * linhas da caixa, e refaz a conta ao girar a tela. A regra do corte é de
 * `utils/nomeQueCabe`; a caixa limita as linhas com `line-clamp`.
 *
 * Chame num `$effect`, com o texto já na tela: tudo acontece antes da primeira
 * pintura. Devolve quem solta o ouvinte.
 *
 * Exemplo: `$effect(() => cortarNome(caixa, nome, projeto.titulo));`
 */
import { larguraMudou } from '$lib/utils/encaixeNaTela';
import { nomeQueCabe } from '$lib/utils/nomeQueCabe';

/** Diferença de arredondamento entre as duas alturas, longe de uma linha. */
const FOLGA_PX = 2;

function cortar(caixa: HTMLElement, nome: HTMLElement, inteiro: string): void {
	// O nó de texto do Svelte fica no lugar: só o conteúdo muda.
	const texto = nome.firstChild;
	if (!texto) return;
	texto.nodeValue = nomeQueCabe(inteiro, (tentativa) => {
		texto.nodeValue = tentativa;
		return caixa.scrollHeight <= caixa.clientHeight + FOLGA_PX;
	});
}

export function cortarNome(caixa: HTMLElement, nome: HTMLElement, inteiro: string): () => void {
	let larguraMedida = window.innerWidth;
	// As barras do Safari também disparam `resize`: só a largura interessa.
	const aoRedimensionar = (): void => {
		if (!larguraMudou(larguraMedida, window.innerWidth)) return;
		larguraMedida = window.innerWidth;
		cortar(caixa, nome, inteiro);
	};
	cortar(caixa, nome, inteiro);
	window.addEventListener('resize', aoRedimensionar);
	return () => window.removeEventListener('resize', aoRedimensionar);
}
