/**
 * A tabela da Observação, sobre o documento do editor: criar com tamanho, achar a célula pelo número
 * ou pelo nome, escrever nela, incluir e apagar linha e coluna. A primeira linha é a de títulos.
 *
 * Exemplo: `escreverNaCelula(doc, { linha: 'Entrega', coluna: 'Prazo' }, [{ type: 'text', text: 'dia 1' }])`
 */

import { COLUNAS_MAX, LINHAS_MAX, type TamanhoDaTabela } from '$lib/observacao/tabela';
import type { DocObservacao, NoObservacao } from '$lib/observacao/tipos';
import { acrescentarNoFim, paragrafo, textoDe } from './textoDaObservacao';

type No = NoObservacao;

/** Número a partir de 1 (a linha 1 é a de títulos), nome do título ou o que está na primeira coluna. */
export type Lugar = string | number | null | undefined;

export type AcaoNaTabela =
	| 'criar'
	| 'escrever'
	| 'linha_acima'
	| 'linha_abaixo'
	| 'coluna_esquerda'
	| 'coluna_direita'
	| 'apagar_linha'
	| 'apagar_coluna'
	| 'apagar_tabela';

export interface PedidoNaTabela {
	acao: AcaoNaTabela;
	linhas?: number;
	colunas?: number;
	linha?: Lugar;
	coluna?: Lugar;
	/** Qual tabela, contando do alto; sem isto, a última. */
	tabela?: number;
	/** O que entra na célula, já como nós de texto. */
	conteudo?: No[];
}

/** O que não dá para fazer, no texto que a pessoa lê. */
export class NaoCabe extends Error {}

const LIMITE = `A tabela pode ter até ${LINHAS_MAX} linhas e ${COLUNAS_MAX} colunas.`;
const PADRAO: TamanhoDaTabela = { linhas: 3, colunas: 3 };

const filhos = (no: No): No[] => (no.content ??= []);
const largura = (tabela: No): number => filhos(filhos(tabela)[0]).length;
const celula = (titulo: boolean): No => ({
	type: titulo ? 'tableHeader' : 'tableCell',
	content: [paragrafo()]
});
const linhaDe = (colunas: number, titulo: boolean): No => ({
	type: 'tableRow',
	content: Array.from({ length: colunas }, () => celula(titulo))
});

export function tabelasDe(doc: DocObservacao | null): No[] {
	const partes = doc?.content?.[0]?.type === 'colunas' ? filhos(doc.content[0]) : doc ? [doc] : [];
	return partes.flatMap((parte) => filhos(parte).filter(({ type }) => type === 'table'));
}

function criar(doc: DocObservacao, linhas = PADRAO.linhas, colunas = PADRAO.colunas): void {
	if (linhas < 1 || colunas < 1 || linhas > LINHAS_MAX || colunas > COLUNAS_MAX) throw new NaoCabe(LIMITE);
	const content = Array.from({ length: linhas }, (_, i) => linhaDe(colunas, i === 0));
	acrescentarNoFim(doc, [{ type: 'table', content }]);
}

const limpo = (texto: string): string =>
	texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const textoDaCelula = (c: No): string => limpo(filhos(c).map(textoDe).join(' '));

/** O índice de um lugar entre os nomes dados; `null` sem lugar dito. */
function indice(lugar: Lugar, nomes: string[], oque: 'linha' | 'coluna'): number | null {
	if (lugar === null || lugar === undefined || lugar === '') return null;
	const n = Number(lugar);
	if (Number.isInteger(n) && n >= 1 && n <= nomes.length) return n - 1;
	const dito = limpo(String(lugar));
	const exato = nomes.indexOf(dito);
	const achado = exato >= 0 ? exato : nomes.findIndex((nome) => nome !== '' && nome.includes(dito));
	if (achado < 0) throw new NaoCabe(`Não encontrei a ${oque} “${lugar}” na tabela.`);
	return achado;
}

const daLinha = (tabela: No, lugar: Lugar): number | null =>
	indice(lugar, filhos(tabela).map((l) => textoDaCelula(filhos(l)[0])), 'linha');
const daColuna = (tabela: No, lugar: Lugar): number | null =>
	indice(lugar, filhos(filhos(tabela)[0]).map(textoDaCelula), 'coluna');

function exigir(valor: number | null, oque: string): number {
	if (valor === null) throw new NaoCabe(`Em qual ${oque} da tabela?`);
	return valor;
}

/** Sem linha dita, a primeira em branco naquela coluna; sem nenhuma, entra uma linha no fim. */
function linhaLivre(tabela: No, coluna: number): number {
	const linhas = filhos(tabela);
	const livre = linhas.findIndex((l, i) => i > 0 && !textoDaCelula(filhos(l)[coluna]));
	if (livre > 0) return livre;
	incluirLinha(tabela, linhas.length);
	return linhas.length - 1;
}

function escrever(tabela: No, { linha, coluna, conteudo = [] }: PedidoNaTabela): void {
	const c = exigir(daColuna(tabela, coluna) ?? (largura(tabela) === 1 ? 0 : null), 'coluna');
	const l = daLinha(tabela, linha) ?? linhaLivre(tabela, c);
	filhos(filhos(tabela)[l])[c].content = [paragrafo(conteudo)];
}

/** Acima dos títulos, a linha nova passa a ser a de títulos: só a primeira pode ser. */
function incluirLinha(tabela: No, onde: number): void {
	const linhas = filhos(tabela);
	if (linhas.length >= LINHAS_MAX) throw new NaoCabe(LIMITE);
	const comTitulo = filhos(linhas[0])[0].type === 'tableHeader';
	if (onde === 0 && comTitulo) filhos(linhas[0]).forEach((c) => (c.type = 'tableCell'));
	linhas.splice(onde, 0, linhaDe(largura(tabela), onde === 0 && comTitulo));
}

function incluirColuna(tabela: No, onde: number): void {
	if (largura(tabela) >= COLUNAS_MAX) throw new NaoCabe(LIMITE);
	filhos(tabela).forEach((linha) => {
		const titulo = filhos(linha)[0].type === 'tableHeader';
		filhos(linha).splice(onde, 0, celula(titulo));
	});
}

function apagarTabela(doc: DocObservacao, tabela: No): void {
	const partes = doc.content?.[0]?.type === 'colunas' ? filhos(doc.content[0]) : [doc];
	const pai = partes.find((parte) => filhos(parte).includes(tabela));
	if (!pai) return;
	const resto = filhos(pai).filter((no) => no !== tabela);
	pai.content = resto.length > 0 ? resto : [paragrafo()];
}

/** Apagar a última linha ou coluna apaga a tabela, como no menu do editor. */
function apagarLinha(doc: DocObservacao, tabela: No, l: number): void {
	const linhas = filhos(tabela);
	if (linhas.length === 1) return apagarTabela(doc, tabela);
	linhas.splice(l, 1);
}

function apagarColuna(doc: DocObservacao, tabela: No, c: number): void {
	if (largura(tabela) === 1) return apagarTabela(doc, tabela);
	filhos(tabela).forEach((linha) => filhos(linha).splice(c, 1));
}

function naTabela(doc: DocObservacao, tabela: No, pedido: PedidoNaTabela): void {
	const [l, c] = [daLinha(tabela, pedido.linha), daColuna(tabela, pedido.coluna)];
	const fazer: Record<Exclude<AcaoNaTabela, 'criar'>, () => void> = {
		escrever: () => escrever(tabela, pedido),
		linha_acima: () => incluirLinha(tabela, l ?? 1),
		linha_abaixo: () => incluirLinha(tabela, (l ?? filhos(tabela).length - 1) + 1),
		coluna_esquerda: () => incluirColuna(tabela, c ?? 0),
		coluna_direita: () => incluirColuna(tabela, (c ?? largura(tabela) - 1) + 1),
		apagar_linha: () => apagarLinha(doc, tabela, exigir(l, 'linha')),
		apagar_coluna: () => apagarColuna(doc, tabela, exigir(c, 'coluna')),
		apagar_tabela: () => apagarTabela(doc, tabela)
	};
	if (pedido.acao !== 'criar') fazer[pedido.acao]();
}

/** Muda o documento recebido; o que não cabe sai como `NaoCabe`, sem mudança pela metade. */
export function mexerNaTabela(doc: DocObservacao, pedido: PedidoNaTabela): void {
	if (pedido.acao === 'criar') return criar(doc, pedido.linhas, pedido.colunas);
	const tabelas = tabelasDe(doc);
	const tabela = pedido.tabela ? tabelas[pedido.tabela - 1] : tabelas.at(-1);
	if (!tabela) throw new NaoCabe('A observação não tem essa tabela. Diga “cria uma tabela” antes.');
	naTabela(doc, tabela, pedido);
}
