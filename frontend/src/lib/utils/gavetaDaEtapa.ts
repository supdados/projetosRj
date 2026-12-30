/** Regras da gaveta "Tarefas da etapa" (StageTaskQuickAdd) nas duas telas que a abrem. */
import { formatIsoDateBR } from './dateFormat';

/**
 * Número de cada tarefa: o da etapa mais a posição na ordem de criação (id
 * crescente), e não na lista, para não mudar quando a prioridade muda.
 * @example numerosDasTarefas('3.21', [{ id: 9 }, { id: 4 }]).get(9) // '3.21.2'
 */
export function numerosDasTarefas(
	numeroDaEtapa: string,
	tarefas: { id: number }[]
): Map<number, string> {
	const porCriacao = tarefas.map((tarefa) => tarefa.id).sort((a, b) => a - b);
	return new Map(porCriacao.map((id, i) => [id, `${numeroDaEtapa}.${i + 1}`]));
}

/** @example periodoDaEtapa('2026-10-05', '2026-11-27') // '05/10/2026 a 27/11/2026' */
export function periodoDaEtapa(inicio: string | null, fim: string | null): string {
	const de = formatIsoDateBR(inicio);
	const ate = formatIsoDateBR(fim);
	if (de && ate) return `${de} a ${ate}`;
	if (de) return `Início ${de}`;
	if (ate) return `Fim ${ate}`;
	return 'Etapa sem datas definidas';
}

/** @example contagemDeTarefas(2, 5) // '2 de 5 tarefas concluídas' */
export function contagemDeTarefas(done: number, total: number): string {
	if (total === 0) return 'Nenhuma tarefa';
	return `${done} de ${total} ${total === 1 ? 'tarefa concluída' : 'tarefas concluídas'}`;
}

export interface EtapasVizinhas {
	anterior: number | null;
	proxima: number | null;
}

/**
 * Etapa anterior e próxima na ordem da tabela. Pula as que não abrem tarefas pela
 * pílula: concluídas e reuniões do Google.
 * @example etapasVizinhas([{ id: 1 }, { id: 2 }], 1) // { anterior: null, proxima: 2 }
 */
export function etapasVizinhas(
	etapas: { id: number; done?: boolean; is_google_meeting?: boolean }[],
	atualId: number
): EtapasVizinhas {
	const atual = etapas.findIndex((etapa) => etapa.id === atualId);
	if (atual === -1) return { anterior: null, proxima: null };
	const abre = (etapa: (typeof etapas)[number]): boolean => !etapa.done && !etapa.is_google_meeting;
	return {
		anterior: etapas.slice(0, atual).filter(abre).at(-1)?.id ?? null,
		proxima: etapas.slice(atual + 1).find(abre)?.id ?? null
	};
}
