/**
 * Contagem de "Minhas tarefas" do Início mobile, SEM backend novo: o hub de
 * Tarefas (`GET /api/tarefas`) já filtra por `?responsavel=` e devolve o total
 * (`total_items`). Abertas = ativas − finalizadas (a lista "ativas" inclui as
 * finalizadas não arquivadas — ver `tarefasAbertas`).
 *
 * Os filtros são os MESMOS que a tela /tarefas monta (`effectiveTaskFilters`),
 * então o número bate com a lista que o atalho abre — e a 1ª chamada já deixa
 * essa lista no cache SWR de `fetchTarefas`.
 *
 * Exemplo:
 *   const filtros = effectiveTaskFilters({ responsavel: 'Jose Hudson' }, escopo.selectedId);
 *   const abertas = await contarMinhasTarefasAbertas(filtros, controle.signal);
 */

import { fetchTarefas } from './tasks';
import { tarefasAbertas } from '$lib/utils/inicioMobile';
import type { TaskHubFilterValues } from '$lib/types/tasks';

export async function contarMinhasTarefasAbertas(
	filtros: TaskHubFilterValues,
	signal?: AbortSignal
): Promise<number> {
	const [ativas, finalizadas] = await Promise.all([
		fetchTarefas({ ...filtros, modo: 'ativas' }, signal),
		fetchTarefas({ ...filtros, modo: 'finalizadas' }, signal)
	]);
	return tarefasAbertas(ativas.total_items, finalizadas.total_items);
}
