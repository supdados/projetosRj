/**
 * Ordens da lista "Projetos pendentes" (`?ordenar=` de `/api/projetos-pendentes`):
 * a sequência do menu, os rótulos e a padrão, a mesma do backend
 * (`SORT_OPTIONS` em `routes/projects/views_pending.py`).
 *
 * Exemplo: `ROTULOS_DAS_ORDENS_DE_PENDENTES[ordemDePendentesValida('id')]` → "ID do projeto"
 */

import type { PendingOrdem } from '$lib/types/pendentes';

export const ORDEM_PADRAO_DE_PENDENTES: PendingOrdem = 'atraso';

export const ORDENS_DE_PENDENTES: readonly PendingOrdem[] = [
	'atraso',
	'prioridade',
	'vencidas',
	'id'
];

export const ROTULOS_DAS_ORDENS_DE_PENDENTES: Readonly<Record<PendingOrdem, string>> = {
	atraso: 'mais atrasados',
	prioridade: 'prioridade',
	vencidas: 'etapas vencidas',
	id: 'ID do projeto'
};

/** Só as ordens que a API conhece; qualquer outro valor vira a padrão. */
export function ordemDePendentesValida(valor: string | null | undefined): PendingOrdem {
	return ORDENS_DE_PENDENTES.find((ordem) => ordem === valor) ?? ORDEM_PADRAO_DE_PENDENTES;
}
