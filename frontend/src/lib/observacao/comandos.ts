/**
 * Comandos do texto da Observação, sem o editor: nomes, cores e traços dos ícones, para as barras
 * do computador e do celular.
 */

import type { AcaoDaTabela } from './tabela';
import type { NomeDeCor, NomeDeMarca } from './tipos';

export type AcaoDoTexto =
	| 'titulo'
	| 'negrito'
	| 'italico'
	| 'lista'
	| 'numerada'
	| 'caixinhas'
	| 'mencionar'
	| 'desfazer'
	| 'refazer';

/** Botão da barra: uma ação do editor, a folha de cores, a tabela ou a escolha de colunas. */
export type ComandoDaBarra = AcaoDoTexto | 'cor' | 'tabela' | 'uma' | 'duas';

export const COMANDOS: readonly { acao: ComandoDaBarra; rotulo: string }[] = [
	{ acao: 'titulo', rotulo: 'Título' },
	{ acao: 'negrito', rotulo: 'Negrito' },
	{ acao: 'italico', rotulo: 'Itálico' },
	{ acao: 'cor', rotulo: 'Cor' },
	{ acao: 'lista', rotulo: 'Lista' },
	{ acao: 'numerada', rotulo: 'Numerada' },
	{ acao: 'caixinhas', rotulo: 'Caixinhas' },
	{ acao: 'mencionar', rotulo: 'Mencionar' },
	{ acao: 'tabela', rotulo: 'Tabela' },
	{ acao: 'desfazer', rotulo: 'Desfazer' },
	{ acao: 'refazer', rotulo: 'Refazer' },
	{ acao: 'uma', rotulo: '1 coluna' },
	{ acao: 'duas', rotulo: '2 colunas' }
];

/** Cor do texto. */
export const CORES: readonly { id: NomeDeCor; nome: string }[] = [
	{ id: 'vermelho', nome: 'Vermelho' },
	{ id: 'laranja', nome: 'Laranja' },
	{ id: 'verde', nome: 'Verde' },
	{ id: 'azul', nome: 'Azul' }
];

/** Marca-texto. */
export const MARCAS: readonly { id: NomeDeMarca; nome: string }[] = [
	{ id: 'amarelo', nome: 'Amarelo' },
	{ id: 'verde', nome: 'Verde' },
	{ id: 'azul', nome: 'Azul' },
	{ id: 'rosa', nome: 'Rosa' }
];

/** Traços dos ícones, em caixa de 24 × 24; desenhe com `iconeDeTraco`. */
export const TRACOS = {
	titulo: 'M5 6h14M12 6v13',
	negrito: 'M7 5h6a3.500 3.500 0 010 7H7zM7 12h7a3.500 3.500 0 010 7H7z',
	italico: 'M10 5h8M6 19h8M14 5l-4 14',
	lista: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
	numerada:
		'M10 6h11M10 12h11M10 18h11M4 4l1.500-1v6M3.500 15.500a1.500 1.500 0 013 .3c0 1.200-3 2.200-3 4.200h3',
	caixinhas: 'M3 4h6v6H3zM13 7h8M3 14h6v6H3zM13 17h8M4.700 17l1 1 1.800-2',
	mencionar: 'M16 12a4 4 0 11-8 0 4 4 0 018 0zM16 8v5a2.500 2.500 0 005 0v-1a9 9 0 10-3.500 7.100',
	tabela: 'M4 5h16v14H4zM4 9.700h16M4 14.300h16M12 9.700V19',
	desfazer: 'M9 14L4 9l5-5M4 9h10a5.500 5.500 0 010 11h-3',
	refazer: 'M15 14l5-5-5-5M20 9H10a5.500 5.500 0 000 11h3',
	uma: 'M4 5h16v14H4zM8 9.500h8M8 14h8',
	duas: 'M4 5h16v14H4zM12 5v14',
	/** O da barra flutuante do computador, "Checklist". */
	checklist: 'M3 6l1.500 1.500L7 5M3 16l1.500 1.500L7 15M11 6.500h10M11 16.500h10',
	seta: 'M6 9l6 6 6-6',
	crescer: 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7',
	encolher: 'M20 10h-6V4M14 10l6-6M4 14h6v6M10 14l-6 6',
	pontos: 'M5 4.4a.6.6 0 100 1.2.6.6 0 000-1.2M12 4.4a.6.6 0 100 1.2.6.6 0 000-1.2M19 4.4a.6.6 0 100 1.2.6.6 0 000-1.2M5 11.4a.6.6 0 100 1.2.6.6 0 000-1.2M12 11.4a.6.6 0 100 1.2.6.6 0 000-1.2M19 11.4a.6.6 0 100 1.2.6.6 0 000-1.2M5 18.4a.6.6 0 100 1.2.6.6 0 000-1.2M12 18.4a.6.6 0 100 1.2.6.6 0 000-1.2M19 18.4a.6.6 0 100 1.2.6.6 0 000-1.2',
	fechar: 'M6 6l12 12M18 6L6 18',
	baixar: 'M12 4v11M7 11l5 5 5-5M5 20h14',
	lixo: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13'
} as const;

const SVG = (tamanho: number, miolo: string): string =>
	`<svg width="${tamanho}" height="${tamanho}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${miolo}</svg>`;

/** SVG fixo, para `{@html}`: `iconeDeTraco(TRACOS.negrito, 16)` */
export function iconeDeTraco(traco: string, tamanho = 16): string {
	return SVG(tamanho, `<path d="${traco}"/>`);
}

/** O "A" com a barra embaixo; ponha a cor atual em `data-cor` do `.tom`. */
export function iconeDaCor(cor: NomeDeCor | null = null, tamanho = 16): string {
	return SVG(
		tamanho,
		`<path d="M7 14l5-11 5 11M8.800 10h6.400"/><path class="tom" data-cor="${cor ?? ''}" d="M4 20h16" stroke-width="4"/>`
	);
}

/**
 * O que se faz com a tabela: `faixa` é a linha ou a coluna que entra ou sai, `sinal` o "+" ou o "×"
 * nela, e `resto` a tabela que fica.
 */
const DESENHOS_DA_TABELA: Record<
	Exclude<AcaoDaTabela, 'apagarTabela'>,
	{ faixa: string; sinal: string; resto: string }
> = {
	linhaAcima: { faixa: 'M2 1h20v9H2z', sinal: 'M12 2v7M8.500 5.500h7', resto: 'M3 13h18v8H3zM12 13v8' },
	linhaAbaixo: { faixa: 'M2 14h20v9H2z', sinal: 'M12 15v7M8.500 18.500h7', resto: 'M3 3h18v8H3zM12 3v8' },
	apagarLinha: { faixa: 'M1 7h22v10H1z', sinal: 'M8.500 8.500l7 7M15.500 8.500l-7 7', resto: 'M2 3h20M2 21h20' },
	colunaEsquerda: { faixa: 'M1 2h9v20H1z', sinal: 'M5.500 8.500v7M2 12h7', resto: 'M13 3h8v18h-8zM13 12h8' },
	colunaDireita: { faixa: 'M14 2h9v20h-9z', sinal: 'M18.500 8.500v7M15 12h7', resto: 'M3 3h8v18H3zM3 12h8' },
	apagarColuna: { faixa: 'M7 1h10v22H7z', sinal: 'M8.500 8.500l7 7M15.500 8.500l-7 7', resto: 'M3 2v20M21 2v20' }
};

/** SVG fixo, para `{@html}`; a faixa e o sinal ficam em `.muda`, para a cor de destaque. */
export function iconeDaTabela(acao: AcaoDaTabela, tamanho = 16): string {
	if (acao === 'apagarTabela') return iconeDeTraco(TRACOS.lixo, tamanho);
	const { faixa, sinal, resto } = DESENHOS_DA_TABELA[acao];
	return SVG(
		tamanho,
		`<path d="${resto}"/><g class="muda"><path d="${faixa}" fill="currentColor" fill-opacity=".18" stroke="none"/><path d="${sinal}"/></g>`
	);
}

export const ICONE_DA_COR = iconeDaCor();
