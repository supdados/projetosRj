/**
 * Regras PURAS do escopo de área (`stores/orgaoScope`) na folha "Área" do
 * Início mobile. A árvore chega ANINHADA de `GET /api/orgaos/escopo`; a lógica
 * de montagem/expansão compartilhada (`utils/orgaoTree.ts`, a mesma do
 * `OrgaoTreeSelect`) trabalha com a lista PLANA por `pai_id` — daqui a ponte.
 *
 * Exemplo:
 *   opcoesDaArvore([{ id: 1, sigla: 'SETD', children: [{ id: 2, sigla: 'GABSEC', … }] … }])
 *   // → [{ value: 1, sigla: 'SETD', pai_id: null, … }, { value: 2, sigla: 'GABSEC', pai_id: 1, … }]
 */

import type { OrgaoScope } from '$lib/stores/orgaoScope';
import type { OrgaoTreeNode as NoDoEscopo } from '$lib/types/orgaoScope';
import type { OrgaoSelectOption } from '$lib/types/orgaoTreeSelect';

/** Rótulo de "sem filtro de área" — o mesmo do `OrgaoTreeSelect` (`allowTodos`). */
export const ROTULO_TODAS_AS_AREAS = 'Todas as áreas';

/** Acima disto a folha ganha busca (mesmo corte do seletor de escopo da topnav). */
const OPCOES_SEM_BUSCA = 8;

/** Acha a árvore aninhada em opções planas, na ordem do backend (pré-ordem). */
export function opcoesDaArvore(arvore: readonly NoDoEscopo[]): OrgaoSelectOption[] {
	const saida: OrgaoSelectOption[] = [];
	const visitar = (nos: readonly NoDoEscopo[]): void => {
		for (const no of nos) {
			saida.push({
				value: no.id,
				label: no.sigla ?? no.nome ?? String(no.id),
				sigla: no.sigla,
				nome: no.nome,
				pai_id: no.pai_id,
				is_inactive: no.is_inactive
			});
			visitar(no.children ?? []);
		}
	};
	visitar(arvore);
	return saida;
}

/**
 * Ids dos ancestrais PRESENTES na lista (do pai até a raiz visível), para a
 * folha abrir já expandida até a área escolhida. Ciclo no dado não trava.
 */
export function ancestraisDoOrgao(id: number, opcoes: readonly OrgaoSelectOption[]): number[] {
	const porId = new Map(opcoes.map((opcao) => [opcao.value, opcao]));
	const vistos = new Set<number>([id]);
	const saida: number[] = [];
	let pai = porId.get(id)?.pai_id ?? null;
	while (pai !== null && porId.has(pai) && !vistos.has(pai)) {
		vistos.add(pai);
		saida.push(pai);
		pai = porId.get(pai)?.pai_id ?? null;
	}
	return saida;
}

/** Texto da pílula: a sigla escolhida (guardada ou achada na árvore) ou "Todas as áreas". */
export function rotuloDaArea(escopo: OrgaoScope, opcoes: readonly OrgaoSelectOption[]): string {
	if (escopo.selectedId === null) return ROTULO_TODAS_AS_AREAS;
	if (escopo.selectedSigla) return escopo.selectedSigla;
	const opcao = opcoes.find((item) => item.value === escopo.selectedId);
	return opcao?.sigla ?? opcao?.nome ?? ROTULO_TODAS_AS_AREAS;
}

/** Busca só quando a lista é longa (admin vê todas as áreas). */
export function folhaDeAreaTemBusca(totalDeOpcoes: number, ehAdmin: boolean): boolean {
	return ehAdmin || totalDeOpcoes > OPCOES_SEM_BUSCA;
}
