/** O rótulo que a pessoa lê ↔ o código que a API guarda. Os rótulos são os do app (`taskLabels`). */
import type { TaskStatus } from '$lib/utils/taskStatus';
import { TASK_STATUS_ORDER } from '$lib/utils/taskStatus';
import { OPCOES_DE_PRIORIDADE, prioridadeLabel, statusLabel, tipoLabel } from '$lib/utils/taskLabels';
import type { SituacaoDaEtapa } from './tipos';

/** `implementacao` é legado: a API ainda o mostra, mas não o grava. */
const TIPOS_GRAVAVEIS = ['bug', 'melhoria', 'duvida', 'outros'];

export const ROTULOS_DE_STATUS = TASK_STATUS_ORDER.map(statusLabel);
export const ROTULOS_DE_TIPO = TIPOS_GRAVAVEIS.map((t) => tipoLabel(t) ?? t);
export const ROTULOS_DE_PRIORIDADE = OPCOES_DE_PRIORIDADE.map((o) => o.label);

function codigo(rotulo: string, codigos: readonly string[], rotular: (c: string) => string | null, oque: string): string {
	const achado = codigos.find((c) => rotular(c) === rotulo);
	if (!achado) throw new Error(`${oque} “${rotulo}” não existe. Valem: ${codigos.map(rotular).join(', ')}.`);
	return achado;
}

/** `statusDe('Em andamento')` → 'em_andamento' */
export const statusDe = (rotulo: string): TaskStatus =>
	codigo(rotulo, TASK_STATUS_ORDER, statusLabel, 'O status') as TaskStatus;

export const tipoDaTarefaDe = (rotulo: string | null): string | null =>
	rotulo && codigo(rotulo, TIPOS_GRAVAVEIS, tipoLabel, 'O tipo');

export const prioridadeDe = (rotulo: string | null): string | null =>
	rotulo && codigo(rotulo, OPCOES_DE_PRIORIDADE.map((o) => o.value), prioridadeLabel, 'A prioridade');

export const tipoGravavel = (rotulo: string | null): boolean => !rotulo || ROTULOS_DE_TIPO.includes(rotulo);

export function situacaoDe(etapa: { iniciada: boolean; done: boolean }): SituacaoDaEtapa {
	if (etapa.done) return 'Concluída';
	return etapa.iniciada ? 'Iniciada' : 'Não iniciada';
}
