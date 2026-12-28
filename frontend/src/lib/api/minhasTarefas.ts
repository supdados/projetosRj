/**
 * Contagem de "Minhas tarefas" do Início mobile: as tarefas da PESSOA
 * (`GET /api/tarefas?responsavel_id=`), e não as de quem tem o nome parecido,
 * contadas pela mesma regra da lista que o atalho abre (`contarMinhasAbertas`).
 *
 * Exemplo:
 *   const abertas = await contarMinhasTarefasAbertas(7, escopo.selectedId, controle.signal);
 */

import { fetchTarefas } from './tasks';
import { contarMinhasAbertas } from '$lib/utils/tarefasPaginaMobile';

export async function contarMinhasTarefasAbertas(
	meuId: number,
	area: number | null,
	signal?: AbortSignal
): Promise<number> {
	const hub = await fetchTarefas(
		{ todas: true, orgao: area ?? undefined, responsavel_id: meuId },
		signal
	);
	return contarMinhasAbertas(hub, meuId);
}
