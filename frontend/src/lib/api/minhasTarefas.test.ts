import { expect, it, vi } from 'vitest';

vi.mock('./client', () => ({ get: vi.fn(), post: vi.fn(), del: vi.fn() }));

import { get } from './client';
import { contarMinhasTarefasAbertas } from './minhasTarefas';
import { agruparTarefasDaPagina } from '$lib/utils/agrupamentoTarefasPagina';
import { filtrarTarefas } from '$lib/utils/filtrosTarefasMobile';
import { filtrosIniciaisDaPagina, tarefasDoHub } from '$lib/utils/tarefasPaginaMobile';
import type { TaskAssignee, TaskCard, TaskHubGroup } from '$lib/types/tasks';

const ANA = 7;
const ANA_PAULA = 8;

/** Tarefa falsa: só o que a contagem lê. */
class TarefaDoHubFalsa {
	assignees: TaskAssignee[];

	constructor(
		readonly id: number,
		readonly status: string,
		pessoas: number[]
	) {
		this.assignees = pessoas.map((pessoa) => ({ id: pessoa, name: '', initials: '' }));
	}
}

function grupo(projetoId: number | null, tarefas: TarefaDoHubFalsa[]): TaskHubGroup {
	return {
		key: String(projetoId),
		project_id: projetoId,
		project_value: String(projetoId),
		project_titulo: 'Projeto',
		project_orgao_sigla: null,
		tasks: tarefas as unknown as TaskCard[]
	};
}

const GROUPS = [
	grupo(3, [
		new TarefaDoHubFalsa(1, 'nao_iniciada', [ANA]),
		new TarefaDoHubFalsa(2, 'em_andamento', [ANA, ANA_PAULA]),
		new TarefaDoHubFalsa(3, 'em_andamento', [ANA_PAULA]),
		new TarefaDoHubFalsa(4, 'finalizada', [ANA])
	]),
	// Tarefa sem projeto não entra na lista do celular, nem no número.
	grupo(null, [new TarefaDoHubFalsa(5, 'nao_iniciada', [ANA])])
];

it('pede as tarefas da pessoa pelo id, na área do app e numa página só', async () => {
	vi.mocked(get).mockResolvedValue({ groups: GROUPS });
	await contarMinhasTarefasAbertas(ANA, 12);
	expect(get).toHaveBeenLastCalledWith('/api/tarefas?orgao=12&todas=1&responsavel_id=7', undefined);
	await contarMinhasTarefasAbertas(ANA, null);
	expect(get).toHaveBeenLastCalledWith('/api/tarefas?todas=1&responsavel_id=7', undefined);
});

it('o número é o das abertas da lista que o atalho abre', async () => {
	vi.mocked(get).mockResolvedValue({ groups: GROUPS });
	const doHub = tarefasDoHub({ groups: GROUPS });
	const naLista = agruparTarefasDaPagina(
		filtrarTarefas(doHub, filtrosIniciaisDaPagina(ANA), ANA),
		'situacao'
	);
	const abertas = naLista.grupos.reduce((soma, atual) => soma + atual.tarefas.length, 0);

	expect(await contarMinhasTarefasAbertas(ANA, null)).toBe(2);
	expect(abertas).toBe(2);
});
