/**
 * Formas do Word em VML, o formato que ele grava como reserva (`mc:Fallback`) de caixas de texto e
 * desenhos. A docx-preview conhece poucas; aqui elas são reescritas no que ela entende.
 */

import type { NoXml } from './arvoreXml';

type Estilo = Map<string, string>;

const lerEstilo = (texto: string): Estilo =>
	new Map(
		texto
			.split(';')
			.map((par) => par.split(':').map((parte) => parte.trim()) as [string, string])
			.filter(([nome, valor]) => nome && valor)
	);
const escreverEstilo = (estilo: Estilo): string =>
	[...estilo].map(([nome, valor]) => `${nome}:${valor}`).join(';');

const POR_UNIDADE: Record<string, number> = { pt: 1, in: 72, cm: 28.35, mm: 2.835, px: 0.75, pc: 12 };

function emPontos(valor = '0'): number {
	const partes = /^(-?[\d.]+)(pt|in|cm|mm|px|pc)?$/.exec(valor);
	return partes ? Number(partes[1]) * POR_UNIDADE[partes[2] ?? 'px'] : 0;
}

function par(texto: string | null, padrao: [number, number]): [number, number] {
	const [x, y] = (texto ?? '').split(',').map(Number);
	return Number.isFinite(x) && Number.isFinite(y) ? [x, y] : padrao;
}

/** Medida de um filho do grupo: vem em unidades do grupo, sem `pt`. */
const solta = (estilo: Estilo, nome: string): number => Number.parseFloat(estilo.get(nome) ?? '0') || 0;

/**
 * Um grupo tem régua própria (`coordsize`), e as formas de dentro se medem por ela. Elas saem do
 * grupo já em pontos; no lugar dele, quando está no meio do texto, fica uma forma vazia do tamanho.
 */
function desfazerGrupo(grupo: NoXml): NoXml[] {
	const estilo = lerEstilo(grupo.atributo('style') ?? '');
	const [larg, alt] = [emPontos(estilo.get('width')), emPontos(estilo.get('height'))];
	const [origemX, origemY] = par(grupo.atributo('coordorigin'), [0, 0]);
	const [reguaX, reguaY] = par(grupo.atributo('coordsize'), [1000, 1000]);
	const [escalaX, escalaY] = [larg / (reguaX || 1), alt / (reguaY || 1)];
	const formas = grupo.elementos().filter((no) => no.namespaceURI === grupo.namespaceURI);
	for (const forma of formas) {
		if (!forma.atributo('style')) continue;
		const dela = lerEstilo(forma.atributo('style') ?? '');
		const x = emPontos(estilo.get('margin-left')) + (solta(dela, 'left') - origemX) * escalaX;
		const y = emPontos(estilo.get('margin-top')) + (solta(dela, 'top') - origemY) * escalaY;
		const pt = (valor: number): string => `${valor.toFixed(2)}pt`;
		const medidas: [string, string][] = [
			['position', 'absolute'],
			['margin-left', pt(x)],
			['margin-top', pt(y)],
			['width', pt(solta(dela, 'width') * escalaX)],
			['height', pt(solta(dela, 'height') * escalaY)]
		];
		forma.porAtributo('style', escreverEstilo(new Map(medidas)));
	}
	const soltas = formas.flatMap(trocarForma); // grupo dentro de grupo: a medida dele já está em pontos
	if (estilo.get('position') === 'absolute') return soltas;
	const vazia = grupo.criarIgual('shape');
	vazia.porAtributo('style', `width:${larg}pt;height:${alt}pt`);
	return [...soltas, vazia];
}

/** `white [3212]` → `white`: o número é a cor do tema, que só o Word entende. */
const corSimples = (cor: string | null): string | null => cor?.replace(/\s*\[.*$/, '') ?? null;
const desligado = (valor: string | null): boolean => ['f', 'false', '0'].includes(valor ?? '');

/** Contorno e fundo vêm em atributos que a biblioteca não lê: viram o que ela lê. */
function porContorno(forma: NoXml): void {
	const cor = corSimples(forma.atributo('fillcolor'));
	if (desligado(forma.atributo('filled'))) forma.porAtributo('fillcolor', 'none');
	else if (cor) forma.porAtributo('fillcolor', cor);
	if (desligado(forma.atributo('stroked')) || forma.atributo('type') === '#_x0000_t75') return;
	const traco = forma.criarIgual('stroke');
	traco.porAtributo('color', corSimples(forma.atributo('strokecolor')) ?? 'black');
	traco.porAtributo('weight', forma.atributo('strokeweight') ?? '0.75pt');
	forma.childNodes.unshift(traco);
	// A caixa de texto é uma forma sem desenho próprio: o retângulo dela entra aqui.
	if (forma.atributo('type') === '#_x0000_t202') forma.childNodes.unshift(forma.criarIgual('rect'));
}

/** Os nós que entram no lugar de uma forma VML já lida por inteiro. */
export function trocarForma(forma: NoXml): NoXml[] {
	if (forma.localName === 'group') return desfazerGrupo(forma);
	if (['shape', 'rect', 'oval', 'line'].includes(forma.localName)) porContorno(forma);
	return [forma];
}
