/** O que o worker manda da planilha: só texto, números e cores conferidas. */

export interface EstiloDaCelula {
	fundo?: string;
	cor?: string;
	fonte?: string;
	/** px */
	tamanho?: number;
	negrito?: boolean;
	italico?: boolean;
	sublinhado?: boolean;
	riscado?: boolean;
	horizontal?: 'left' | 'center' | 'right' | 'justify';
	vertical?: 'top' | 'middle' | 'bottom';
	quebra?: boolean;
	/** Cor de cada lado: cima, direita, baixo, esquerda. */
	bordas?: (string | null)[];
}

export interface CelulaLida {
	coluna: number;
	texto: string;
	estilo: number;
	numero?: boolean;
	/** Cor pedida pelo formato do número (`[Red]`). */
	cor?: string;
}

export interface LinhaLida {
	/** A partir de 0. */
	indice: number;
	/** px; ausente = a tela decide pela letra. */
	altura?: number;
	celulas: CelulaLida[];
}

/** linha e coluna do começo, quantas linhas e quantas colunas */
export type Mescla = readonly [number, number, number, number];

export interface AbaLida {
	linhas: LinhaLida[];
	/** Largura em px por coluna; ausente = padrão. */
	colunas: (number | undefined)[];
	larguraPadrao: number;
	/** Quantas linhas a aba usa, até a última lida. */
	totalDeLinhas: number;
	totalDeColunas: number;
	linhasPresas: number;
	colunasPresas: number;
	mesclas: Mescla[];
	/** A aba tem mais do que foi lido. */
	cortada: boolean;
}

export interface PlanilhaLida {
	abas: string[];
	estilos: EstiloDaCelula[];
}
