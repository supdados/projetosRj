/**
 * Regras PURAS da tela Órgãos no celular (`components/orgaos-mobile`): a árvore
 * aninhada do admin vira a lista plana que `utils/orgaoTree.ts` (a lógica da
 * folha "Área") entende, com as etiquetas prontas, e a busca devolve resultados
 * planos com o caminho curto, que distingue siglas repetidas (CHEGAB, ASSJUR…).
 *
 * Exemplo:
 *   const unidades = unidadesDaArvore(dados.arvore);
 *   resultadosDaBusca(unidades, 'chegab')
 *   // → [{ unidade, caminho: 'em SETD › GABSEC' }, { unidade, caminho: 'em PRODERJ › PRESI' }]
 */

import type { OrgaoNode, SiorgSyncInfo } from '$lib/types/adminOrgaos';
import type { OrgaoSelectOption } from '$lib/types/orgaoTreeSelect';
import { ancestraisDoOrgao } from './orgaoEscopo';
import { buildOrgaoTree, caminhoCurtoDaArea, flattenTreeWithPath, textoDoCaminhoCurto } from './orgaoTree';
import { dataHoraDaSync } from './orgaosAdmin';

/** Unidade da árvore, plana, com as etiquetas da linha. */
export interface UnidadeDoAdmin extends OrgaoSelectOption {
	etiquetas: string[];
}

export interface ResultadoDaBusca {
	unidade: UnidadeDoAdmin;
	/** "em SETD › GABSEC"; `null` no 1º nível. */
	caminho: string | null;
}

/** Tipo de 96 das 100 unidades: escrito em todas as linhas seria só ruído. */
const TIPO_PADRAO = 'UA';

/** Etiquetas neutras da linha: o tipo (menos UA), "não oficial" e "inativa". */
export function etiquetasDaUnidade(no: OrgaoNode): string[] {
	const etiquetas: string[] = [];
	if (no.tipo && no.tipo.toUpperCase() !== TIPO_PADRAO) etiquetas.push(no.tipo);
	if (no.codigo_externo === null) etiquetas.push('não oficial');
	if (!no.ativo) etiquetas.push('inativa');
	return etiquetas;
}

/** Achata a árvore na ordem do backend (pré-ordem), como `opcoesDaArvore` faz com o escopo. */
export function unidadesDaArvore(arvore: readonly OrgaoNode[]): UnidadeDoAdmin[] {
	const saida: UnidadeDoAdmin[] = [];
	const visitar = (nos: readonly OrgaoNode[]): void => {
		for (const no of nos) {
			saida.push({
				value: no.id,
				label: no.sigla ?? no.nome ?? String(no.id),
				sigla: no.sigla,
				nome: no.nome,
				pai_id: no.pai_id,
				is_inactive: !no.ativo,
				etiquetas: etiquetasDaUnidade(no)
			});
			visitar(no.filhos);
		}
	};
	visitar(arvore);
	return saida;
}

/** Unidades cuja sigla ou nome casa com o termo (sem acento), com o caminho curto. */
export function resultadosDaBusca(
	unidades: UnidadeDoAdmin[],
	termo: string
): ResultadoDaBusca[] {
	const porId = new Map(unidades.map((unidade) => [unidade.value, unidade]));
	const caminhoDe = (id: number): string | null => {
		const ancestrais = ancestraisDoOrgao(id, unidades)
			.reverse()
			.flatMap((ancestral) => porId.get(ancestral) ?? []);
		return textoDoCaminhoCurto(caminhoCurtoDaArea(ancestrais));
	};
	return flattenTreeWithPath(buildOrgaoTree(unidades), termo).map(({ option }) => ({
		unidade: option,
		caminho: caminhoDe(option.value)
	}));
}

/** "100 unidades"; com busca, "2 de 100 unidades" (`encontradas` = `null` sem busca). */
export function contagemDeUnidades(total: number, encontradas: number | null): string {
	const unidades = `${total} ${total === 1 ? 'unidade' : 'unidades'}`;
	return encontradas === null ? unidades : `${encontradas} de ${unidades}`;
}

/** "Sucesso em 11/12/2026, 10:32 por Fulano" (do servidor vem "sucesso", "em_andamento"…). */
export function valorDaUltimaSync(sync: SiorgSyncInfo): string {
	const texto = sync.status.replaceAll('_', ' ');
	const status = texto.charAt(0).toUpperCase() + texto.slice(1);
	const autor = sync.disparado_por_nome ? ` por ${sync.disparado_por_nome}` : '';
	return `${status} em ${dataHoraDaSync(sync.finalizado_em ?? sync.iniciado_em)}${autor}`;
}
