/**
 * Artes dos documentos: uma folha só para todos os tipos; mudam a cor, o símbolo e a etiqueta.
 * As cores têm a mesma luminosidade (OKLCH 0,55 na folha e 0,37 na etiqueta), para nenhum tipo
 * pesar mais que outro. Desenhos aprovados no protótipo: não redesenhar.
 */

import type { TipoDeDocumento } from './tipos';

/** folha, etiqueta, dobra */
const CORES: Record<TipoDeDocumento, readonly [string, string, string]> = {
	pdf: ['#b14e49', '#682926', '#f3b1ab'],
	texto: ['#1f78b2', '#094468', '#9ccaf0'],
	planilha: ['#33854a', '#174c27', '#a3d2ac'],
	slides: ['#a75a25', '#61310e', '#ebb89a'],
	imagem: ['#0a818b', '#03494f', '#96d0d7'],
	pacote: ['#8f6b09', '#523c01', '#d8c193'],
	video: ['#a84e7c', '#622946', '#ecb0cb'],
	audio: ['#7d5fad', '#473465', '#cbbaed'],
	outro: ['#6c7278', '#3c4044', '#c1c4c9']
};

const ponto = (x: number, y: number, r: number): string =>
	`<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="none"/>`;

/** Símbolos da arte grande: traço de 3,5 centrado em (43, 36). */
const SIMBOLOS: Record<TipoDeDocumento, string> = {
	pdf: '<path d="M43 28v21M43 28c-3.500-3-8.500-4-14-3.500v20.500c5.500-.500 10.500.500 14 4 3.500-3.500 8.500-4.500 14-4V24.500c-5.500-.500-10.500.500-14 3.500z"/>',
	texto: '<path d="M30 27h26M30 36h26M30 45h15"/>',
	planilha:
		'<path d="M32 25h22a2 2 0 012 2v18a2 2 0 01-2 2H32a2 2 0 01-2-2V27a2 2 0 012-2zM30 36h26M43 25v22"/>',
	slides: '<path d="M29 25h28M32 25v15h22V25M43 40v3M36 48l7-6 7 6"/>',
	imagem: `<path d="M29 47l10.500-15 7 9.500 3.500-4 7 9.500z"/>${ponto(51, 28, 3.2)}`,
	pacote: '<path d="M30 25h26v7H30zM32 32v13a2 2 0 002 2h18a2 2 0 002-2V32M39.500 39h7"/>',
	video: '<path d="M36 25.500v21L54 36z"/>',
	audio:
		'<path d="M37.500 44V28.500L53.500 25v15.500"/><circle cx="34" cy="44" r="3.500"/><circle cx="50" cy="40.500" r="3.500"/>',
	outro: ponto(33, 36, 2.8) + ponto(43, 36, 2.8) + ponto(53, 36, 2.8)
};

/** Os mesmos símbolos redesenhados para 16 px: menos traços, para não borrar no meio do texto. */
const SIMBOLOS_PEQUENOS: Record<TipoDeDocumento, string> = {
	pdf: '<path d="M8 7.300v5.500M8 7.300C7 6.400 5.800 6.100 4.300 6.200v5.300c1.500-.100 2.700.300 3.700 1.300 1-1 2.200-1.400 3.700-1.300V6.200C10.200 6.100 9 6.400 8 7.300z"/>',
	texto: '<path d="M4.700 7h6.600M4.700 9.600h6.600M4.700 12.200h3.600"/>',
	planilha: '<path d="M4.500 6.200h7v6.600h-7zM4.500 9.500h7M8 6.200v6.600"/>',
	slides: '<path d="M4 6h8M5 6v4.500h6V6M6 13l2-2.200L10 13"/>',
	imagem: `<path d="M4 12.700l2.900-4.500 2 2.800 1-1.200 2.100 2.900z"/>${ponto(10.6, 6.9, 1)}`,
	pacote: '<path d="M4.200 6h7.600v2.200H4.200zM4.800 8.200v4.600h6.400V8.200M7.300 10.500h1.400"/>',
	video: '<path d="M6 6.300v6.400l5.200-3.200z"/>',
	audio: `<path d="M6.300 11.800V7l4.800-1v4.800"/>${ponto(5.4, 11.8, 1.6) + ponto(10.2, 10.8, 1.6)}`,
	outro: ponto(5, 9.5, 1) + ponto(8, 9.5, 1) + ponto(11, 9.5, 1)
};

/** A folha é recortada em volta da etiqueta: o respiro funciona sobre qualquer fundo. */
const FOLHA =
	'M21 4H55L71 20V70a6 6 0 01-6 6H57a1.500 1.500 0 01-1.500-1.500V62A6.500 6.500 0 0049 55.500H16.500A1.500 1.500 0 0115 54V10a6 6 0 016-6z';
const DOBRA = 'M55 4V16a4 4 0 004 4H71z';
const FOLHA_PEQUENA =
	'M4 .500H10L14 4.500V13.500a2 2 0 01-2 2H4a2 2 0 01-2-2V2.500a2 2 0 012-2z';
const DOBRA_PEQUENA = 'M10 .500V3.500a1 1 0 001 1H14z';

/** Texto da etiqueta: rotulo('ata.docx') → 'DOCX'; mais de 5 letras → 'NUM…'; sem extensão → '–'. */
export function rotulo(nome: string): string {
	const extensao = (/[^.]\.([a-z0-9]+)$/i.exec(nome)?.[1] ?? '').toUpperCase();
	if (!/[A-Z]/.test(extensao)) return '–'; // "Ata 12.10" não tem extensão
	return extensao.length > 5 ? `${extensao.slice(0, 3)}…` : extensao;
}

const tracos = (largura: number, desenho: string): string =>
	`<g fill="none" stroke="#fff" stroke-width="${largura}" stroke-linecap="round" stroke-linejoin="round">${desenho}</g>`;

const atributo = (texto: string): string =>
	texto.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

let seq = 0;

function foto(mini: string, borda: string): string {
	// Um recorte por arte: some junto com ela, sem depender de outra na página.
	const id = `folha-${seq++}`;
	return `<clipPath id="${id}"><path d="${FOLHA}"/></clipPath><g clip-path="url(#${id})"><path d="${FOLHA}" fill="#fff"/><image href="${atributo(mini)}" x="15" y="4" width="56" height="72" preserveAspectRatio="xMidYMid slice"/><path d="${FOLHA}" fill="none" stroke="${borda}" stroke-width="2"/></g>`;
}

/**
 * Arte da área Documentos, em caixa de 80 × 80. O HTML só leva desenho fixo, a etiqueta (letras e
 * números) e o endereço da miniatura escapado: pode ir num `{@html}`.
 *
 * Exemplo: `arte({ nome: 'ata.docx', tipo: 'texto', mini: null })`
 */
export function arte(d: { nome: string; tipo: TipoDeDocumento; mini?: string | null }): string {
	const [cor, escura, clara] = CORES[d.tipo];
	const corpo = d.mini
		? foto(d.mini, cor)
		: `<path d="${FOLHA}" fill="${cor}"/>${tracos(3.5, SIMBOLOS[d.tipo])}`;
	return `<span class="arte"><svg viewBox="0 0 80 80" aria-hidden="true">${corpo}<path d="${DOBRA}" fill="${clara}"/><rect x="9" y="58" width="44" height="18" rx="4" fill="${escura}"/><text x="31" y="71" text-anchor="middle" font-family="Chivo,sans-serif" font-size="11" font-weight="700" fill="#fff">${rotulo(d.nome)}</text></svg></span>`;
}

/** A mesma peça para o meio do texto, em caixa de 16 × 16, sem etiqueta: `artePequena({ tipo: 'texto' })` */
export function artePequena(d: { tipo: TipoDeDocumento }): string {
	const [cor, , clara] = CORES[d.tipo];
	return `<span class="arte"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${FOLHA_PEQUENA}" fill="${cor}"/><path d="${DOBRA_PEQUENA}" fill="${clara}"/>${tracos(1.3, SIMBOLOS_PEQUENOS[d.tipo])}</svg></span>`;
}
