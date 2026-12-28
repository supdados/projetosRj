/**
 * Medidas do palco do Início no celular (`inicio/InicioPalco`): em cada página, um
 * objeto e um número com o rótulo, entre as duas setas.
 *
 * Os dois formam UM conjunto, centrado no cartão pelo que se vê (o objeto aberto e a
 * tinta dos algarismos), qualquer que seja o número: a maioria das áreas tem um ou
 * dois dígitos, e uma coluna fixa com lugar para "8.888" deixava metade do cartão em
 * branco (28/12/2026). Com menos dígitos, o número cresce.
 *
 * Exemplo: `medidasDoPalco(362, 172, [34, 30, 32, 92]).paginas[3].fonte` → 80
 */
import { formatarContagem } from './inicioMobile';

/** Beirada reservada à seta: nem objeto nem número entram nela. */
const BEIRADA = 28;
/** Largura do alvo de toque da seta. */
const ALVO_DA_SETA = 44;
/** Respiro mínimo entre o conjunto e a beirada da seta. */
const FOLGA_DA_SETA = 4;

/** Palco do iPhone de 402 px, em que os tamanhos abaixo foram escolhidos. */
const LARGURA_DE_REFERENCIA = 362;
const ESCALA_MINIMA = 0.75;
const ESCALA_MAXIMA = 1.08;
/** Respiro mínimo acima e abaixo do conjunto, e a altura dele com folga. */
const RESPIRO_VERTICAL = 14;
const ALTURA_DO_CONJUNTO = 100;

/** Corpo do número com 1, 2, 3 e 4 dígitos ou mais. */
const CORPOS = [88, 80, 70, 60] as const;
const OBJETO = 78;
const VAO = 18;

/** Avanço e folga lateral dos algarismos da fonte do sistema, em múltiplos do corpo. */
const DIGITO = 0.617;
const PONTO = 0.217;
const FOLGA_ESQUERDA = 0.04;
const FOLGA_DIREITA = 0.025;
/** O "1" tem a largura dos outros (números tabulares) e muito mais branco dos lados. */
const FOLGA_ESQUERDA_DO_UM = 0.118;
const FOLGA_DIREITA_DO_UM = 0.17;

/** Desenho do objeto ABERTO, em múltiplos do tamanho dele. */
interface FormaDoObjeto {
	/** Tamanho em relação a `OBJETO`: as pastas abrem em leque e por isso são menores. */
	escala: number;
	/** Quanto o desenho passa da caixa à esquerda. */
	sobraEsquerda: number;
	largura: number;
	/** Do pé do objeto até o ponto mais alto e até o mais baixo do desenho. */
	acima: number;
	abaixo: number;
}

const PASTA_AMARELA: FormaDoObjeto = { escala: 0.96, sobraEsquerda: 0, largura: 1.305, acima: 1.19, abaixo: 0.03 };
/** Tamanho = largura (a imagem tem 209 × 320). */
const AMPULHETA: FormaDoObjeto = { escala: 209 / 320, sobraEsquerda: 0, largura: 1, acima: 320 / 209, abaixo: 0 };
const PRANCHETA: FormaDoObjeto = { escala: 1, sobraEsquerda: 0, largura: 0.86, acima: 1.08, abaixo: 0 };
/** Tamanho = largura da pasta fechada; o leque passa dos dois lados. */
const PASTA_AZUL: FormaDoObjeto = { escala: 0.76, sobraEsquerda: 0.529, largura: 2.025, acima: 1.199, abaixo: 0 };

/** Na ordem do palco: o objeto e a largura do rótulo (16 px) de cada página. */
const PAGINAS = [
	{ forma: PASTA_AMARELA, rotulo: 63 }, // Vigentes
	{ forma: AMPULHETA, rotulo: 71 }, // Em atraso
	{ forma: PRANCHETA, rotulo: 80 }, // Concluídos
	{ forma: PASTA_AZUL, rotulo: 43 } // Todos
] as const;

export interface PaginaDoPalco {
	objeto: {
		/** Tamanho pedido ao componente do objeto. */
		tamanho: number;
		/** Esquerda da caixa do objeto. */
		x: number;
		/** Distância da caixa do objeto até o fim do cartão. */
		pe: number;
	};
	/** Corpo do número. */
	fonte: number;
	/** Esquerda do rótulo e da tinta do número. */
	texto: number;
	/** Quanto recuar o número para a tinta dele começar em `texto`. */
	recuo: number;
	/** Limites do que se vê do conjunto. */
	esquerda: number;
	direita: number;
}

export interface MedidasDoPalco {
	/** Centro da cena, contado do fim do cartão: objetos, números e setas alinham nele. */
	meio: number;
	/** Vigentes, Em atraso, Concluídos e Todos. */
	paginas: PaginaDoPalco[];
}

function limitar(valor: number, minimo: number, maximo: number): number {
	return Math.min(maximo, Math.max(minimo, valor));
}

/** Largura da tinta do número e o branco antes dela, em múltiplos do corpo. */
function tintaDoNumero(texto: string): { recuo: number; largura: number } {
	const digitos = texto.replace(/\D/g, '');
	const recuo = digitos.startsWith('1') ? FOLGA_ESQUERDA_DO_UM : FOLGA_ESQUERDA;
	const sobra = digitos.endsWith('1') ? FOLGA_DIREITA_DO_UM : FOLGA_DIREITA;
	const avanco = digitos.length * DIGITO + (texto.length - digitos.length) * PONTO;
	return { recuo, largura: avanco - recuo - sobra };
}

function corpoDoNumero(valor: number): number {
	return CORPOS[Math.min(String(valor).length, CORPOS.length) - 1];
}

function medirPagina(indice: number, valor: number, largura: number, meio: number, escala: number): PaginaDoPalco {
	const { forma, rotulo } = PAGINAS[indice];
	const tinta = tintaDoNumero(formatarContagem(valor));
	const vao = VAO * escala;
	const uteis = largura - 2 * (BEIRADA + FOLGA_DA_SETA) - vao;
	const corpo = corpoDoNumero(valor) * escala;
	const caixa = OBJETO * forma.escala * escala;
	// Só o número comprido em tela estreita não cabe: objeto e número encolhem juntos.
	const aperto = Math.min(1, uteis / (caixa * forma.largura + Math.max(rotulo, corpo * tinta.largura)));
	const fonte = Math.floor(corpo * aperto);
	const tamanho = Math.floor(caixa * aperto);

	const larguraDoTexto = Math.max(rotulo, fonte * tinta.largura);
	const larguraDoConjunto = tamanho * forma.largura + vao + larguraDoTexto;
	const esquerda = (largura - larguraDoConjunto) / 2;
	const texto = esquerda + tamanho * forma.largura + vao;
	return {
		objeto: {
			tamanho,
			x: esquerda + tamanho * forma.sobraEsquerda,
			pe: meio - (tamanho * (forma.acima - forma.abaixo)) / 2
		},
		fonte,
		texto,
		recuo: fonte * tinta.recuo,
		esquerda,
		direita: texto + larguraDoTexto
	};
}

/**
 * Lugar e tamanho de tudo no palco, pelos valores FINAIS: a contagem animada não
 * move nada. Na vertical, o conjunto fica no meio da altura do palco.
 *
 * Exemplo: `medidasDoPalco(362, 172, [34, 30, 32, 92]).meio` → 86
 */
export function medidasDoPalco(largura: number, altura: number, valores: readonly number[]): MedidasDoPalco {
	const meio = altura / 2;
	const cabe = Math.min(largura / LARGURA_DE_REFERENCIA, (altura - 2 * RESPIRO_VERTICAL) / ALTURA_DO_CONJUNTO);
	const escala = limitar(cabe, ESCALA_MINIMA, ESCALA_MAXIMA);
	return { meio, paginas: valores.map((valor, i) => medirPagina(i, valor, largura, meio, escala)) };
}

/**
 * De onde a contagem pode partir sem ter mais dígitos que o valor final, que é o que
 * cabe no lugar reservado.
 *
 * Exemplo: `tetoDaContagem(92)` → 99
 */
export function tetoDaContagem(valor: number): number {
	return 10 ** String(valor).length - 1;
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
