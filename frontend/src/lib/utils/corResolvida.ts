/**
 * Cor CSS qualquer → `#rrggbb`, para quem só aceita cor pronta (ex.: o
 * `<meta name="theme-color">` do `ShellMobile`). Existe porque as cores do
 * tema mobile são `color-mix()`: o texto da variável é a função crua e a cor
 * computada pode vir como `oklab(...)`.
 */

/** `#rrggbb` a partir dos canais 0–255 (ex.: `getImageData`). `hexDeCanais(239, 241, 243)` → `'#eff1f3'`. */
export function hexDeCanais(vermelho: number, verde: number, azul: number): string {
	return `#${[vermelho, verde, azul].map(canalEmHex).join('')}`;
}

function canalEmHex(canal: number): string {
	const limitado = Math.min(255, Math.max(0, Math.round(canal)));
	return limitado.toString(16).padStart(2, '0');
}

/**
 * Pinta 1 pixel com a cor num canvas e lê de volta em sRGB. `null` fora do
 * navegador, sem canvas 2D, com cor inválida ou transparente.
 * Ex.: `corEmHexadecimal('oklab(0.957 -0.001 -0.003)')` → `'#eff1f3'`.
 */
export function corEmHexadecimal(cor: string): string | null {
	if (typeof document === 'undefined') return null;
	const contexto = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
	if (!contexto) return null;
	// Cor inválida não troca o fillStyle: o transparente de antes vira `null` abaixo.
	contexto.fillStyle = 'transparent';
	contexto.fillStyle = cor;
	contexto.fillRect(0, 0, 1, 1);
	const [vermelho, verde, azul, alfa] = contexto.getImageData(0, 0, 1, 1).data;
	return alfa === 0 ? null : hexDeCanais(vermelho, verde, azul);
}
