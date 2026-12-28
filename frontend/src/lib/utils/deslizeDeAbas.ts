/**
 * Contas PURAS do deslizar entre abas (`components/mobile/AbasDeslizantes.svelte`,
 * com o toque lido por `actions/deslizeHorizontal.ts`): quando o gesto é
 * horizontal, para qual aba ele vai e se, ao soltar, troca ou volta.
 *
 * Distâncias em px (negativo = dedo para a esquerda, aba seguinte), velocidades
 * em px/ms.
 *
 * Exemplo: `deveTrocarDeAba(-60, -0.8, 402)` → `true` (peteleco curto).
 */

/** Faixa da esquerda em que o gesto é o "voltar" do iPhone, não o das abas. */
export const BEIRADA_DO_VOLTAR_PX = 28;

/** Abaixo dos 10 em que o iOS começa a rolar: decidido depois, não dá mais para impedir. */
const DISTANCIA_PARA_DECIDIR_PX = 8;
/** Quantas vezes o horizontal supera o vertical (até uns 34° da linha): diagonal rola a página. */
const HORIZONTAL_POR_VERTICAL = 1.5;

/** Peteleco: troca com pouco caminho, ou desiste se for no sentido contrário. */
const VELOCIDADE_DO_PETELECO = 0.3;
const CAMINHO_MINIMO_DO_PETELECO_PX = 16;
/** Dedo parado por esse tempo antes de soltar: não foi peteleco. */
const PARADA_MS = 60;
/** Só este fim do movimento conta na velocidade. */
const FIM_DO_MOVIMENTO_MS = 80;

/** Quanto o conteúdo cede na ponta, onde não há aba. */
const RESISTENCIA_NA_PONTA = 0.2;

const ASSENTO_MINIMO_MS = 200;
const ASSENTO_MAXIMO_MS = 360;
/** Inclinação inicial de `CURVA_DO_ASSENTO`: com ela o assento parte na velocidade do dedo. */
const ARRANQUE_DA_CURVA = 1 / 0.22;
export const CURVA_DO_ASSENTO = 'cubic-bezier(0.22, 1, 0.36, 1)';

export type DirecaoDoGesto = 'indecisa' | 'horizontal' | 'outra';

export interface AmostraDoDedo {
	x: number;
	/** `timeStamp` do evento, em ms. */
	t: number;
}

/** Ex.: `direcaoDoGesto(20, 6)` → `'horizontal'`; `direcaoDoGesto(20, 18)` → `'outra'`. */
export function direcaoDoGesto(dx: number, dy: number): DirecaoDoGesto {
	const horizontal = Math.abs(dx);
	const vertical = Math.abs(dy);
	if (Math.max(horizontal, vertical) < DISTANCIA_PARA_DECIDIR_PX) return 'indecisa';
	return horizontal >= vertical * HORIZONTAL_POR_VERTICAL ? 'horizontal' : 'outra';
}

/** Índice da aba que entra com esse deslocamento; `null` na ponta (ou sem deslocamento). */
export function abaVizinha(dx: number, indice: number, total: number): number | null {
	if (dx === 0) return null;
	const vizinha = dx < 0 ? indice + 1 : indice - 1;
	return vizinha >= 0 && vizinha < total ? vizinha : null;
}

/** Quanto o conteúdo anda: junto do dedo, até uma largura; na ponta, cede cada vez menos. */
export function deslocamentoDaAba(dx: number, temVizinha: boolean, largura: number): number {
	const distancia = Math.abs(dx);
	const andou = temVizinha
		? Math.min(distancia, largura)
		: largura * (1 - 1 / ((distancia * RESISTENCIA_NA_PONTA) / largura + 1));
	return dx < 0 ? -andou : andou;
}

/**
 * Velocidade do dedo no fim do movimento (0 se ele parou antes de soltar). Mede
 * da última amostra ANTES da janela: com a tela ocupada chegam poucas, e só as de
 * dentro não bastariam.
 */
export function velocidadeAoSoltar(amostras: readonly AmostraDoDedo[], agora: number): number {
	const ultima = amostras.at(-1);
	if (!ultima || agora - ultima.t > PARADA_MS) return 0;
	const base = amostras.findLast(({ t }) => ultima.t - t >= FIM_DO_MOVIMENTO_MS) ?? amostras[0];
	return (ultima.x - base.x) / Math.max(1, ultima.t - base.t);
}

/** Soltou: troca com peteleco a favor ou metade da tela; peteleco contrário desiste. */
export function deveTrocarDeAba(dx: number, velocidade: number, largura: number): boolean {
	const distancia = Math.abs(dx);
	const aFavor = dx < 0 ? -velocidade : velocidade;
	if (aFavor <= -VELOCIDADE_DO_PETELECO) return false;
	if (aFavor >= VELOCIDADE_DO_PETELECO && distancia >= CAMINHO_MINIMO_DO_PETELECO_PX) return true;
	return distancia >= largura / 2;
}

/** Duração do fim do movimento: continua a velocidade do dedo, sem arrastar nem dar tranco. */
export function duracaoDoAssento(restante: number, velocidade: number): number {
	const rapidez = Math.abs(velocidade);
	if (rapidez === 0) return ASSENTO_MAXIMO_MS;
	const natural = (Math.abs(restante) * ARRANQUE_DA_CURVA) / rapidez;
	return Math.round(Math.min(ASSENTO_MAXIMO_MS, Math.max(ASSENTO_MINIMO_MS, natural)));
}
