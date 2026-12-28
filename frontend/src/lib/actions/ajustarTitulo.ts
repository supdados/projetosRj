/**
 * Põe o título com ID do topo do celular no maior tamanho que não parte palavra
 * (regra em `utils/tituloDoTopo`) e refaz a conta ao girar a tela.
 *
 * Mede no próprio título e grava `--corpo` e a classe `com-hifen`, tudo antes da
 * primeira pintura: chame num `$effect`, com o nome já na tela. Devolve quem
 * solta o ouvinte.
 *
 * Exemplo: `$effect(() => ajustarTitulo(titulo));`
 */
import { larguraMudou } from '$lib/utils/encaixeNaTela';
import { corposDoTitulo, escolherCorpo, type EncaixeDoTitulo } from '$lib/utils/tituloDoTopo';

/** Linhas à vista e a entrelinha além do corpo: as do CSS de `TopoMobile`. */
const LINHAS = 3;
const ENTRELINHA = 5;
/** O navegador mede em 1/64 de pixel. */
const FOLGA_PX = 0.02;

function medir(titulo: HTMLElement, largura: number, corpo: number): EncaixeDoTitulo {
	const { style } = titulo;
	style.setProperty('--corpo', `${corpo}px`);
	style.width = 'min-content';
	const palavra = titulo.getBoundingClientRect().width;
	style.width = '';
	return {
		semPartirPalavra: palavra <= largura + FOLGA_PX,
		nomeInteiro: titulo.offsetHeight <= LINHAS * (corpo + ENTRELINHA)
	};
}

function ajustar(titulo: HTMLElement): void {
	const largura = titulo.getBoundingClientRect().width;
	if (largura === 0) return;
	const { style, classList } = titulo;
	classList.remove('com-hifen');
	// Sem o limite de linhas e sem partir palavra, só durante a medida.
	style.display = 'block';
	style.overflowWrap = 'normal';
	const { corpo, comHifen } = escolherCorpo(corposDoTitulo(window.innerWidth), (tamanho) =>
		medir(titulo, largura, tamanho)
	);
	style.display = '';
	style.overflowWrap = '';
	style.setProperty('--corpo', `${corpo}px`);
	classList.toggle('com-hifen', comHifen);
}

export function ajustarTitulo(titulo: HTMLElement): () => void {
	let larguraMedida = window.innerWidth;
	// As barras do Safari também disparam `resize`: só a largura interessa.
	const aoRedimensionar = (): void => {
		if (!larguraMudou(larguraMedida, window.innerWidth)) return;
		larguraMedida = window.innerWidth;
		ajustar(titulo);
	};
	ajustar(titulo);
	window.addEventListener('resize', aoRedimensionar);
	return () => window.removeEventListener('resize', aoRedimensionar);
}
