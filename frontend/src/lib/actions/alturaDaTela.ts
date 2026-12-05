/**
 * Action `use:alturaDaTela` — grava em `--altura-tela` (px) a altura VISÍVEL da
 * tela, para telas que ocupam exatamente a altura do aparelho (login mobile).
 * `100svh` não serve sozinho: no app instalado do iPhone ele inclui a barra de
 * status e a tela passa da área visível (a página rola, o iOS desfoca o topo e o
 * fim sai cortado). Só refaz a medida quando a LARGURA muda (giro de tela): as
 * barras do navegador aparecendo e sumindo não podem fazer a tela pular.
 *
 * Exemplo:
 *   <div class="tela" use:alturaDaTela>…</div>
 *   .tela { min-height: var(--altura-tela, 100svh); }
 */

import { larguraMudou } from '$lib/utils/encaixeNaTela';
import { alturaVisivelDaTela } from './encaixeNaAltura';

export function alturaDaTela(node: HTMLElement): { destroy(): void } {
	let larguraMedida = window.innerWidth;

	function medir(): void {
		larguraMedida = window.innerWidth;
		node.style.setProperty('--altura-tela', `${alturaVisivelDaTela()}px`);
	}

	function aoRedimensionar(): void {
		if (larguraMudou(larguraMedida, window.innerWidth)) medir();
	}

	medir();
	window.addEventListener('resize', aoRedimensionar);
	window.addEventListener('orientationchange', medir);

	return {
		destroy(): void {
			window.removeEventListener('resize', aoRedimensionar);
			window.removeEventListener('orientationchange', medir);
		}
	};
}
