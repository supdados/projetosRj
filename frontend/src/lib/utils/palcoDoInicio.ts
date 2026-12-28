/**
 * Medidas do palco do Início no celular (`inicio/InicioPalco`): um objeto e um
 * número por página, entre as duas setas. O número é o que se lê primeiro: fica
 * grande, com a coluna quase no meio do cartão, e o objeto acompanha à esquerda.
 *
 * Exemplo: `medidasDoPalco(353, 172).fonte` → 56
 */

/** Beirada reservada à seta: nem objeto nem número entram nela. */
const BEIRADA = 28;
/** Largura do alvo de toque da seta. */
const ALVO_DA_SETA = 44;
/** Onde começa a coluna do número, em parte da largura. A mesma nas quatro páginas. */
const COLUNA = 0.44;
/** Corpo do número em parte da largura: "8.888" (2,72 × o corpo) cabe até a seta. */
const CORPO = 0.159;
const CORPO_MINIMO = 40;
const CORPO_MAXIMO = 60;
/** Respiro entre o objeto aberto e o número. */
const VAO = 10;
/** Altura do objeto quando a tela tem folga. */
const OBJETO = 78;
/** O que as folhas da pasta sobem além dela (~12), mais o respiro sob o título. */
const FOLGA_NO_ALTO = 32;
/** Respiro entre o objeto e o fim do cartão: o mínimo e o de tela com folga. */
const PE_MINIMO = 18;
const PE_MAXIMO = 40;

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
 * A coluna do número é fixa, para ele não pular entre as páginas, e cabe "8.888".
 * Os objetos dividem o mesmo eixo no espaço à esquerda, contado pelos limites deles
 * ABERTOS, para as folhas não cobrirem nem a seta nem o número. Os tamanhos se
 * compensam: as pastas, que abrem em leque, são menores que a ampulheta e a
 * prancheta. Em tela sem folga a cena encolhe e os objetos encolhem junto.
 */
export function medidasDoPalco(largura: number, altura: number): MedidasDoPalco {
	const fonte = Math.round(limitar(largura * CORPO, CORPO_MINIMO, CORPO_MAXIMO));
	const coluna = Math.round(largura * COLUNA);
	const espaco = coluna - VAO - BEIRADA;
	const pe = Math.round(limitar((altura - OBJETO) * 0.42, PE_MINIMO, PE_MAXIMO));
	const objeto = Math.floor(limitar(altura - pe - FOLGA_NO_ALTO, 56, Math.min(OBJETO, espaco * 0.82)));
	const amarela = Math.floor(Math.min(espaco / LEQUE_AMARELA, objeto * 0.96));
	const azul = Math.floor(Math.min(espaco / LEQUE_AZUL, objeto * 0.76));
	const ampulheta = Math.floor(objeto / PROPORCAO_AMPULHETA);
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
