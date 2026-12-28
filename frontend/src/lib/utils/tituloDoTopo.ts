/**
 * Título com ID no topo do celular ("2454 - Implementação GitLab",
 * `mobile/TopoMobile` com `codigo`): o tamanho da letra e onde o nome pode
 * quebrar. Palavra partida atrapalha a leitura (pedido de 28/12/2026): antes de
 * partir uma, a letra diminui; o hífen fica para a que não cabe nem na menor.
 *
 * Quem mede na tela é `actions/ajustarTitulo`.
 */

/** Do maior para o menor. O menor ainda pesa mais que a linha da área (15, cinza). */
const CORPOS = [22, 20, 18] as const;
/** Tela até 359 px (iPhone SE antigo), onde o título já é de 18. */
const CORPOS_DA_TELA_ESTREITA = [18, 17, 16] as const;
const LARGURA_DA_TELA_ESTREITA = 359;

export function corposDoTitulo(larguraDaTela: number): readonly number[] {
	return larguraDaTela <= LARGURA_DA_TELA_ESTREITA ? CORPOS_DA_TELA_ESTREITA : CORPOS;
}

/** Como o título fica num tamanho de letra. */
export interface EncaixeDoTitulo {
	/** A palavra mais larga cabe numa linha (a primeira, junto do ID). */
	semPartirPalavra: boolean;
	/** O nome cabe nas linhas do título, sem "…". */
	nomeInteiro: boolean;
}

export interface AjusteDoTitulo {
	corpo: number;
	/** Nenhum tamanho evita partir uma palavra: que seja com hífen. */
	comHifen: boolean;
}

/**
 * O maior tamanho que mostra o nome inteiro sem partir palavra. Se nenhum
 * mostra o nome inteiro, o maior que não parte palavra: encolher não livraria
 * do "…". Só pede a medida dos tamanhos que precisar.
 *
 * Exemplo: `escolherCorpo([22, 20, 18], medir)` → `{ corpo: 20, comHifen: false }`
 */
export function escolherCorpo(
	corpos: readonly number[],
	medir: (corpo: number) => EncaixeDoTitulo
): AjusteDoTitulo {
	let semPartir: number | null = null;
	for (const corpo of corpos) {
		const { semPartirPalavra, nomeInteiro } = medir(corpo);
		if (!semPartirPalavra) continue;
		if (nomeInteiro) return { corpo, comHifen: false };
		semPartir ??= corpo;
	}
	if (semPartir !== null) return { corpo: semPartir, comHifen: false };
	return { corpo: corpos[corpos.length - 1], comHifen: true };
}

export interface TrechoDoNome {
	texto: string;
	/** Leva hífen se `comHifen`: a palavra ao lado do ID e as compridas. */
	hifen: boolean;
	/** Vem logo depois de uma barra entre palavras: a linha pode quebrar aqui. */
	depoisDaBarra: boolean;
}

/** Não aparece em nome digitado; separa as metades de "Verificação/Modificação". */
const MARCA = '\u0000';

/**
 * O nome em trechos, na ordem. Só as palavras de 12 letras ou mais (e a do ID)
 * levam hífen: solto no título todo, ele partiria também as que cabem.
 *
 * Exemplo: `trechosDoNome('Qualidade de site/aplicativos')`
 *          → "Qualidade" (hífen) · " de site/" · "aplicativos" (depois da barra)
 */
export function trechosDoNome(nome: string): TrechoDoNome[] {
	return nome
		.trim()
		.replace(/(\p{L}{3}\/)(?=\p{L}{3})/gu, `$1${MARCA}`)
		.split(MARCA)
		.flatMap((parte, indice) =>
			parte
				.split(indice === 0 ? /(^\S+|\S{12,})/ : /(\S{12,})/)
				.map((texto, i) => ({
					texto,
					hifen: i % 2 === 1,
					depoisDaBarra: indice > 0 && i === 0
				}))
				.filter((trecho) => trecho.texto !== '' || trecho.depoisDaBarra)
		);
}
