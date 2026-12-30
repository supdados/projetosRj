/** Contas do cartão com a miniatura do documento citado: tamanho e lugar, sem tocar na página. */

import type { DocumentoNaTela } from '$lib/documentos/tipos';

export interface Area {
	left: number;
	top: number;
	width: number;
	height: number;
}

interface Tamanho {
	width: number;
	height: number;
}

/** Entre a citação e o cartão. */
const VAO = 6;
/** Entre o cartão e a borda da janela. */
const MARGEM = 8;
/** A barra do sistema, no alto, também conta como borda. */
const TOPO = 56;

const COM_MINIATURA: Tamanho = { width: 240, height: 320 };
/** Folha em branco com o desenho do tipo: não há o que reconhecer, basta ser pequena. */
const SO_A_ARTE: Tamanho = { width: 120, height: 170 };
const MENOR_ALTURA = 80;

/**
 * O documento como o cartão o mostra: sem o endereço da miniatura quando ela não abriu, para entrar o
 * desenho do tipo.
 */
export function paraMostrar(
	documento: DocumentoNaTela,
	quebradas: ReadonlySet<string>
): DocumentoNaTela {
	const { url_miniatura: url } = documento;
	return url && quebradas.has(url) ? { ...documento, url_miniatura: null } : documento;
}

const alturasLivres = (citacao: Area, janela: Tamanho): { acima: number; abaixo: number } => ({
	acima: citacao.top - VAO - TOPO,
	abaixo: janela.height - MARGEM - (citacao.top + citacao.height + VAO)
});

/** A caixa em que o papel precisa caber. `moldura` é o que o cartão tem em volta dele, em px. */
export function caixaDoPapel(
	temMiniatura: boolean,
	citacao: Area,
	janela: Tamanho,
	moldura: number
): Tamanho {
	const { width, height } = temMiniatura ? COM_MINIATURA : SO_A_ARTE;
	const { acima, abaixo } = alturasLivres(citacao, janela);
	const livre = Math.max(acima, abaixo) - moldura;
	return { width, height: Math.max(MENOR_ALTURA, Math.min(height, livre)) };
}

/**
 * Acima da citação se couber, para não tapar o que vem depois dela no texto; senão, do lado com mais
 * espaço. Sempre dentro da janela.
 */
export function lugarDoCartao(
	citacao: Area,
	cartao: Tamanho,
	janela: Tamanho
): { left: number; top: number; acima: boolean } {
	const livres = alturasLivres(citacao, janela);
	const acima = cartao.height <= livres.acima || livres.acima >= livres.abaixo;
	const meio = citacao.left + citacao.width / 2 - cartao.width / 2;
	const left = Math.max(MARGEM, Math.min(meio, janela.width - MARGEM - cartao.width));
	const top = acima ? citacao.top - VAO - cartao.height : citacao.top + citacao.height + VAO;
	return { left: Math.round(left), top: Math.round(top), acima };
}
