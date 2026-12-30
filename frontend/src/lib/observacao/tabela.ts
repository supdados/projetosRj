/** A tabela da Observação, sem o editor: limites e ações, para as barras do computador e do celular. */

/** Os mesmos do servidor (services/observacao_documento.py). */
export const LINHAS_MAX = 200;
export const COLUNAS_MAX = 20;

export type AcaoDaTabela =
	| 'linhaAcima'
	| 'linhaAbaixo'
	| 'colunaEsquerda'
	| 'colunaDireita'
	| 'apagarLinha'
	| 'apagarColuna'
	| 'apagarTabela';

const SETAS: Record<string, [colunas: number, linhas: number]> = {
	ArrowLeft: [-1, 0],
	ArrowRight: [1, 0],
	ArrowUp: [0, -1],
	ArrowDown: [0, 1]
};

export interface ItemDoMenu {
	acao: AcaoDaTabela;
	/** O nome completo: na dica e no leitor de tela. */
	nome: string;
	/** Embaixo do ícone, no celular; o grupo já diz se é linha ou coluna. */
	curto: string;
}

/** O menu de quem está com o cursor numa tabela, na ordem da tela. */
export const GRUPOS_DA_TABELA: readonly { titulo: string; itens: readonly ItemDoMenu[] }[] = [
	{
		titulo: 'Linha',
		itens: [
			{ acao: 'linhaAcima', nome: 'Linha acima', curto: 'Acima' },
			{ acao: 'linhaAbaixo', nome: 'Linha abaixo', curto: 'Abaixo' },
			{ acao: 'apagarLinha', nome: 'Apagar linha', curto: 'Apagar' }
		]
	},
	{
		titulo: 'Coluna',
		itens: [
			{ acao: 'colunaEsquerda', nome: 'Coluna à esquerda', curto: 'Esquerda' },
			{ acao: 'colunaDireita', nome: 'Coluna à direita', curto: 'Direita' },
			{ acao: 'apagarColuna', nome: 'Apagar coluna', curto: 'Apagar' }
		]
	}
];

const FILEIRAS: readonly (readonly AcaoDaTabela[])[] = [
	...GRUPOS_DA_TABELA.map(({ itens }) => itens.map(({ acao }) => acao)),
	['apagarTabela']
];

/**
 * Para onde a seta leva no menu: para os lados dentro da fileira, para cima e para baixo na mesma
 * posição. Na borda fica onde está; sem lugar de partida, vai para o primeiro. `null`: não é seta.
 */
export function vizinhaNoMenu(de: AcaoDaTabela | null, tecla: string): AcaoDaTabela | null {
	const passo = SETAS[tecla];
	if (!passo) return null;
	const y = FILEIRAS.findIndex((fileira) => fileira.some((acao) => acao === de));
	if (y < 0) return FILEIRAS[0][0];
	const fileira = FILEIRAS[y + passo[1]] ?? FILEIRAS[y];
	const x = FILEIRAS[y].findIndex((acao) => acao === de) + passo[0];
	return fileira[Math.min(Math.max(x, 0), fileira.length - 1)];
}

export interface TamanhoDaTabela {
	linhas: number;
	colunas: number;
}

/** Só incluir tem limite: `podeNaTabela({ linhas: 200, colunas: 3 }, 'linhaAbaixo')` → `false` */
export function podeNaTabela(tamanho: TamanhoDaTabela | null, acao: AcaoDaTabela): boolean {
	if (!tamanho) return false;
	if (acao === 'linhaAcima' || acao === 'linhaAbaixo') return tamanho.linhas < LINHAS_MAX;
	if (acao === 'colunaEsquerda' || acao === 'colunaDireita') return tamanho.colunas < COLUNAS_MAX;
	return true;
}

/** Quadradinhos para escolher o tamanho da tabela nova; no celular, menos e maiores. */
export const GRADE: TamanhoDaTabela = { colunas: 10, linhas: 8 };
export const GRADE_DO_CELULAR: TamanhoDaTabela = { colunas: 8, linhas: 5 };

const entre = (valor: number, maximo: number): number => Math.min(Math.max(valor, 1), maximo);

/**
 * O tamanho do canto da grade até o ponto; `null` fora dela. `folga`: quanto o ponto pode passar da
 * borda e ainda valer a última casa.
 */
export function tamanhoNoPonto(
	ponto: { x: number; y: number },
	area: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
	grade: TamanhoDaTabela,
	{ vao, folga }: { vao: number; folga: number }
): TamanhoDaTabela | null {
	const [x, y] = [ponto.x - area.left, ponto.y - area.top];
	if (x < -folga || y < -folga || x > area.width + folga || y > area.height + folga) return null;
	const casa = (onde: number, extensao: number, casas: number): number =>
		entre(Math.ceil((onde + vao / 2) / ((extensao + vao) / casas)), casas);
	return { colunas: casa(x, area.width, grade.colunas), linhas: casa(y, area.height, grade.linhas) };
}

/** `null` quando a tecla não é seta. */
export function tamanhoPelaSeta(
	{ colunas, linhas }: TamanhoDaTabela,
	tecla: string,
	grade: TamanhoDaTabela
): TamanhoDaTabela | null {
	const passo = SETAS[tecla];
	if (!passo) return null;
	return { colunas: entre(colunas + passo[0], grade.colunas), linhas: entre(linhas + passo[1], grade.linhas) };
}

/** `nomeDoTamanho({ colunas: 3, linhas: 1 })` → `'3 colunas × 1 linha'` */
export function nomeDoTamanho({ colunas, linhas }: TamanhoDaTabela, juncao = '×'): string {
	return `${colunas} ${colunas === 1 ? 'coluna' : 'colunas'} ${juncao} ${linhas} ${linhas === 1 ? 'linha' : 'linhas'}`;
}
