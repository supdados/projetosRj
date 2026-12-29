/**
 * Como cada pessoa deixou a Observação expandida, por projeto. É dela, não do projeto: o documento
 * guarda o arranjo de quem editou por último.
 */

export interface PreferenciaDeColunas {
	/** A última escolha; `null` = nunca escolheu, e o expandido começa em duas. */
	colunas: 1 | 2 | null;
	/** Coluna em que o texto todo estava ao voltar ao tamanho normal. */
	lado: 'esquerda' | 'direita' | null;
}

type Guarda = Pick<Storage, 'getItem' | 'setItem'>;

const chave = (projetoId: number): string => `projetosrj.observacao.${projetoId}`;

export function lerPreferencia(
	projetoId: number,
	guarda: Guarda = localStorage
): PreferenciaDeColunas {
	try {
		const lido = JSON.parse(guarda.getItem(chave(projetoId)) ?? '{}') as Partial<PreferenciaDeColunas>;
		return {
			colunas: lido.colunas === 1 || lido.colunas === 2 ? lido.colunas : null,
			lado: lido.lado === 'esquerda' || lido.lado === 'direita' ? lido.lado : null
		};
	} catch {
		return { colunas: null, lado: null };
	}
}

export function guardarPreferencia(
	projetoId: number,
	preferencia: PreferenciaDeColunas,
	guarda: Guarda = localStorage
): void {
	try {
		guarda.setItem(chave(projetoId), JSON.stringify(preferencia));
	} catch {
		// Sem espaço no navegador: vale só até sair da página.
	}
}
