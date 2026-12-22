/**
 * Medidas do palco do Início no celular (`inicio/InicioPalco`): um objeto e um
 * número por página, entre as duas setas.
 *
 * Exemplo: `medidasDoPalco(362, 146).fonte` → 46
 */

/** Beirada reservada à seta: nem objeto nem número entram nela. */
const BEIRADA = 28;
/** Largura do alvo de toque da seta. */
const ALVO_DA_SETA = 44;
/** Altura do objeto quando a tela tem folga. */
const OBJETO = 92;
/** O que as folhas da pasta sobem além dela (~12), mais o respiro sob o título. */
const FOLGA_NO_ALTO = 32;
/** Respiro entre o objeto e o fim do cartão: o mínimo e o de tela com folga. */
const PE_MINIMO = 18;
const PE_MAXIMO = 34;

/** Larguras dos objetos ABERTOS, em múltiplos do tamanho de cada um. */
const LEQUE_AMARELA = 1.31;
const LEQUE_AZUL = 2.03;
const LARGURA_PRANCHETA = 0.86;
/** Altura da ampulheta em relação à largura (a da imagem). */
const PROPORCAO_AMPULHETA = 320 / 209;

export interface MedidasDoPalco {
	/** Corpo do número. */
	fonte: number;
	/** Onde começa a coluna do número. */
	coluna: number;
	/** Distância do objeto até o fim do cartão. */
	pe: number;
	/** Altura do centro do objeto, contada do fim do cartão: o número e as setas alinham nele. */
	meio: number;
	amarela: number;
	ampulheta: number;
	prancheta: number;
	azul: number;
	/** Esquerda de cada objeto, na ordem das páginas. */
	x: readonly [number, number, number, number];
}

function limitar(valor: number, minimo: number, maximo: number): number {
	return Math.min(maximo, Math.max(minimo, valor));
}

/**
 * A coluna do número cabe "8.888"; o objeto fica no centro do resto, contado
 * pelos limites dele aberto, para as folhas não cobrirem nem a seta nem o número.
 * Em tela sem folga a cena encolhe e os objetos encolhem junto.
 */
export function medidasDoPalco(largura: number, altura: number): MedidasDoPalco {
	const fonte = Math.round(limitar(largura * 0.127, 34, 46));
	const coluna = largura - BEIRADA - fonte * 2.8;
	const espaco = coluna - BEIRADA;
	const pe = Math.round(limitar((altura - OBJETO) * 0.42, PE_MINIMO, PE_MAXIMO));
	const objeto = Math.floor(limitar(altura - pe - FOLGA_NO_ALTO, 64, OBJETO));
	const amarela = Math.floor(limitar((espaco - 4) / LEQUE_AMARELA, 64, objeto));
	const azul = Math.floor(limitar((espaco - 4) / LEQUE_AZUL, 50, objeto - 8));
	const ampulheta = Math.floor((objeto * 0.92) / PROPORCAO_AMPULHETA);
	const centro = BEIRADA + espaco / 2;
	return {
		fonte,
		coluna,
		pe,
		meio: pe + objeto / 2,
		amarela,
		ampulheta,
		prancheta: objeto,
		azul,
		x: [
			centro - (amarela * LEQUE_AMARELA) / 2,
			centro - ampulheta / 2,
			centro - (objeto * LARGURA_PRANCHETA) / 2,
			centro - azul * 0.485
		]
	};
}

/**
 * Para onde leva um toque em `x` (a partir da esquerda do palco): -1 ou 1 na
 * beirada de uma seta que existe, 0 no resto (abre a lista).
 */
export function passoDaSeta(x: number, largura: number, pagina: number, ultima: number): -1 | 0 | 1 {
	if (x < ALVO_DA_SETA && pagina > 0) return -1;
	if (x > largura - ALVO_DA_SETA && pagina < ultima) return 1;
	return 0;
}
