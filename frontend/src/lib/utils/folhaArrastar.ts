/**
 * Contas PURAS do "arrastar para fechar" da folha inferior mobile
 * (`components/mobile/FolhaInferior.svelte`): quanto a folha desce enquanto o
 * dedo arrasta a alça e se, ao soltar, ela fecha ou volta ao lugar.
 *
 * Exemplo: `deveFecharAoSoltar(140, 0.2, 500)` → `true` (passou do limite).
 */

/** Distância que fecha a folha mesmo devagar (ou 30% da altura, o que for menor). */
export const LIMITE_PARA_FECHAR_PX = 96;

/** Velocidade (px/ms) de um "peteleco" para baixo, que fecha com pouco arrasto. */
export const VELOCIDADE_PARA_FECHAR = 0.6;

/** Arrasto mínimo para o peteleco valer (evita fechar num toque trêmulo). */
const ARRASTO_MINIMO_DO_PETELECO_PX = 16;

/** A folha só desce: arrastar para cima não a descola da base. */
export function deslocamentoDaFolha(deltaY: number): number {
	return Math.max(0, deltaY);
}

/** Soltou: fecha se desceu o bastante ou se foi um peteleco para baixo. */
export function deveFecharAoSoltar(
	deslocamentoPx: number,
	velocidadePxPorMs: number,
	alturaDaFolhaPx: number
): boolean {
	if (deslocamentoPx <= 0) return false;
	const peteleco =
		velocidadePxPorMs >= VELOCIDADE_PARA_FECHAR && deslocamentoPx >= ARRASTO_MINIMO_DO_PETELECO_PX;
	if (peteleco) return true;
	return deslocamentoPx >= Math.min(LIMITE_PARA_FECHAR_PX, alturaDaFolhaPx * 0.3);
}
