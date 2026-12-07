/**
 * Regras PURAS do topo do detalhe da tarefa e da etapa no celular (proposta
 * "5 + 7 + 6", aprovada em 07/12/2026): o código do cabeçalho ("Tarefa #561",
 * o título do drawer do desktop; "Etapa 3.19", o código da tabela de etapas),
 * as etapas vizinhas das setas ‹ › e os responsáveis da célula da grade.
 * O nome e o chapéu tirados do texto ficam em `mancheteDoTexto`.
 *
 * Exemplo:
 *   codigoDaTarefa(561)                     // → 'Tarefa #561'
 *   codigoDaEtapa(codigoDaEtapaNoProjeto(3, etapas, 3942)) // → 'Etapa 3.19'
 *   etapasVizinhas([{ id: 1 }, { id: 2 }], 2) // → { anterior: { id: 1 }, proxima: null }
 */

import type { TaskAssignee } from '$lib/types/tasks';

/** Avatares empilhados na célula "Responsáveis" (o resto aparece só nos nomes). */
export const AVATARES_NA_GRADE = 3;

/** "Tarefa #561": o rótulo do topo do drawer de tarefa do desktop. */
export function codigoDaTarefa(id: number): string {
	return `Tarefa #${id}`;
}

/** Campos de uma etapa que a posição na tabela lê. */
export interface EtapaNaTabela {
	id: number;
	ordem: number | null;
}

/**
 * Código "projeto.posição" da etapa, a regra da tabela de etapas do desktop
 * (`StageList.displayNumber`) e do backend (`etapa_position_sort_key`): a
 * posição conta TODAS as etapas do projeto (reuniões e concluídas inclusive),
 * ordenadas por `ordem` (nulo vale 0) e depois por `id`. `null` se a etapa não
 * está na lista.
 *
 * Exemplo: `codigoDaEtapaNoProjeto(3, [{ id: 9, ordem: 1 }, { id: 4, ordem: null }], 9)` → `'3.2'`
 */
export function codigoDaEtapaNoProjeto(
	projetoId: number,
	etapas: readonly EtapaNaTabela[],
	etapaId: number
): string | null {
	const ordenadas = [...etapas].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0) || a.id - b.id);
	const indice = ordenadas.findIndex((etapa) => etapa.id === etapaId);
	return indice < 0 ? null : `${projetoId}.${indice + 1}`;
}

/** "Etapa 3.19": "Etapa" + o código "projeto.posição". Sem código, só "Etapa". */
export function codigoDaEtapa(codigo: string | null | undefined): string {
	const limpo = (codigo ?? '').trim();
	return limpo ? `Etapa ${limpo}` : 'Etapa';
}

/** Uma seta ‹ › do pé do topo da etapa: nome acessível ("Etapa 2404.9") e o toque. */
export interface SetaDoTopo {
	rotulo: string;
	aoTocar: () => void;
}

export interface EtapasVizinhas<T> {
	anterior: T | null;
	proxima: T | null;
}

/**
 * A etapa antes e a depois de `etapaId` na lista recebida (as etapas de fluxo,
 * a mesma conta do "10 de 14"). `null` quando a etapa não está na lista
 * (reunião): sem setas.
 */
export function etapasVizinhas<T extends { id: number }>(
	etapas: readonly T[],
	etapaId: number
): EtapasVizinhas<T> | null {
	const indice = etapas.findIndex((etapa) => etapa.id === etapaId);
	if (indice < 0) return null;
	return { anterior: etapas[indice - 1] ?? null, proxima: etapas[indice + 1] ?? null };
}

export interface ResponsaveisDaGrade {
	/** Até `AVATARES_NA_GRADE` pessoas, na ordem recebida. */
	avatares: TaskAssignee[];
	/** Todos os nomes, separados por vírgula (a célula corta no fim). */
	nomes: string;
}

/** Avatares empilhados + todos os nomes, como na célula "Responsáveis" da grade. */
export function responsaveisDaGrade(responsaveis: readonly TaskAssignee[]): ResponsaveisDaGrade {
	return {
		avatares: responsaveis.slice(0, AVATARES_NA_GRADE),
		nomes: responsaveis
			.map((pessoa) => pessoa.name.trim())
			.filter(Boolean)
			.join(', ')
	};
}
