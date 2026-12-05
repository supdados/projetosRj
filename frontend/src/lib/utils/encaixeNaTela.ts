/**
 * Contas PURAS do Início mobile, que rola o DOCUMENTO (não um `<main>`):
 * quanto sobra da altura do aparelho para repartir entre os espaços e qual a
 * rolagem "real" (sem o rebote do iOS). Usadas pelas actions
 * `encaixeNaAltura` e `sombraAoRolar`.
 *
 * Exemplo: `sobraDaTela(874, 700)` → `174` (px a repartir via `--e`).
 */

/** Teto da sobra: em tela muito alta os espaços param de crescer. */
export const SOBRA_MAXIMA_PX = 300;

/**
 * Sobra entre a altura da janela e o conteúdo compacto, em px inteiros, entre
 * 0 (conteúdo maior que a tela: rola) e o teto.
 */
export function sobraDaTela(
	alturaDaJanela: number,
	alturaCompacta: number,
	teto: number = SOBRA_MAXIMA_PX
): number {
	return Math.floor(Math.max(0, Math.min(alturaDaJanela - alturaCompacta, teto)));
}

/**
 * Rolagem limitada ao intervalo real [0, máximo]: no rebote do iOS o
 * `scrollY` passa do fim (ou fica negativo) e não pode ligar/desligar a sombra.
 */
export function rolagemLimitada(scrollY: number, rolagemMaxima: number): number {
	return Math.max(0, Math.min(scrollY, Math.max(0, rolagemMaxima)));
}

/**
 * O encaixe só é refeito quando a LARGURA muda: no iPhone a altura da janela
 * muda sozinha quando as barras do navegador aparecem e somem.
 * Ex.: `larguraMudou(402, 402)` → `false`; `larguraMudou(402, 874)` → `true`.
 */
export function larguraMudou(larguraAnterior: number, larguraAtual: number): boolean {
	return Math.round(larguraAnterior) !== Math.round(larguraAtual);
}
