/**
 * A janela está na largura de celular? É o corte em que o Início troca o painel
 * do desktop pelo layout mobile (`components/inicio/InicioMobile.svelte`) e o
 * shell `(app)` deixa de usar o `<main>` rolável nessa rota.
 *
 * Segue a media query (giro de tela, janela redimensionada), não o `resize`.
 * A SPA não tem SSR, então o 1º valor já é o real — sem piscar o desktop.
 *
 * Ex.: `{#if $telaMobile}<InicioMobile … />{:else}…{/if}`
 */

import { readable, type Readable } from 'svelte/store';

/** Até 767px: o `md` do Tailwind (768px) em diante continua desktop. */
export const CONSULTA_TELA_MOBILE = '(max-width: 767px)';

function consultaDaTela(): MediaQueryList | null {
	if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null;
	return window.matchMedia(CONSULTA_TELA_MOBILE);
}

export const telaMobile: Readable<boolean> = readable(
	consultaDaTela()?.matches ?? false,
	(definir) => {
		const consulta = consultaDaTela();
		if (!consulta) return;
		definir(consulta.matches);
		const aoMudar = (evento: MediaQueryListEvent): void => definir(evento.matches);
		consulta.addEventListener('change', aoMudar);
		return () => consulta.removeEventListener('change', aoMudar);
	}
);
