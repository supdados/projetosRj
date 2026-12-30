/** Porta `base`: peças comuns do cérebro. O recado do canto é o aviso do próprio app. */

import { flash } from '$lib/stores/flash';

export const $ = <T extends HTMLElement = HTMLElement>(
	seletor: string,
	raiz: ParentNode = document
): T | null => raiz.querySelector<T>(seletor);

export const $$ = <T extends HTMLElement = HTMLElement>(
	seletor: string,
	raiz: ParentNode = document
): T[] => [...raiz.querySelectorAll<T>(seletor)];

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
export const esc = (texto: string): string => texto.replace(/[&<>"]/g, (letra) => ESCAPES[letra]);

export const trem = (traco: string, tamanho = 16): string =>
	`<svg width="${tamanho}" height="${tamanho}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${traco}"/></svg>`;

export const I = {
	fechar: 'M6 6l12 12M18 6L6 18'
} as const;

/** Recado curto, quando há uma pergunta aberta e o balão da seta está ocupado. */
export function avisar(texto: string): void {
	flash.warning(texto, { key: 'assistente' });
}

/** O elemento aparece na tela? Vale para o que é `fixed`, em que `offsetParent` é sempre nulo. */
export function aparece(el: Element | null | undefined): el is HTMLElement {
	if (!(el instanceof HTMLElement) || el.getClientRects().length === 0) return false;
	return el.checkVisibility({ visibilityProperty: true });
}

/** O primeiro que aparece. */
export const visivel = (seletor: string, raiz: ParentNode = document): HTMLElement | null =>
	$$(seletor, raiz).find(aparece) ?? null;

export const calmo = (): boolean => matchMedia('(prefers-reduced-motion:reduce)').matches;
