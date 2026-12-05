/**
 * Regras PURAS dos ícones de situação do app mobile
 * (`components/mobile/IconeSituacao.svelte`): que desenho cada situação de
 * TAREFA e de ETAPA ganha, e em que situação uma etapa está.
 *
 * Tarefa: os 5 status reais (`TaskStatus`, `utils/taskStatus.ts`).
 * Etapa: derivada dos campos `done`, `iniciada` e `data_fim`, com a MESMA
 * regra de vencida do backend (`services/atraso.py`). A data de início NÃO
 * decide "em andamento": no sistema, quem diz que a etapa começou é o campo
 * `iniciada` (botão "Iniciar etapa", `POST /api/etapas/<id>/toggle-iniciada`).
 *
 * Exemplo:
 *   situacaoDaEtapa({ done: false, iniciada: false, data_fim: '2026-11-30' },
 *     '2026-12-04') // → 'vencida'
 *   desenhoDaSituacao('tarefa', 'para_validacao') // → { forma: 'tres_quartos', tom: 'atencao' }
 */

import { normalizeStatus, type TaskStatus } from '$lib/utils/taskStatus';

/** Situação de uma etapa no app mobile (grupos da aba Etapas). */
export type SituacaoEtapa = 'nao_iniciada' | 'em_andamento' | 'vencida' | 'concluida';

/** Rótulos dos grupos/estados de etapa. */
export const ROTULOS_SITUACAO_ETAPA: Readonly<Record<SituacaoEtapa, string>> = {
	nao_iniciada: 'Não iniciada',
	em_andamento: 'Em andamento',
	vencida: 'Vencida',
	concluida: 'Concluída'
};

/** Forma do ícone (22pt): anel vazio, anel com meio/¾ preenchido, tracejado ou check. */
export type FormaDoIcone = 'anel' | 'meio' | 'tres_quartos' | 'tracejado' | 'check';

/** Cor do ícone: tokens neutral-400, primary-600, attention-600, danger-600, success-600. */
export type TomDoIcone = 'neutro' | 'primario' | 'atencao' | 'perigo' | 'sucesso';

export interface DesenhoDaSituacao {
	forma: FormaDoIcone;
	tom: TomDoIcone;
	/** Anel com miolo danger-50 (etapa vencida). */
	fundoDePerigo?: boolean;
}

/** Campos da etapa que decidem a situação (subconjunto de `EtapaDetail`). */
export interface EtapaParaSituacao {
	done: boolean;
	iniciada: boolean;
	data_fim: string | null;
	/** Reuniões Google nunca vencem (`entry_type == "google_meeting"`). */
	is_google_meeting?: boolean;
}

const DESENHO_DA_TAREFA: Readonly<Record<TaskStatus, DesenhoDaSituacao>> = {
	nao_iniciada: { forma: 'anel', tom: 'neutro' },
	em_andamento: { forma: 'meio', tom: 'primario' },
	para_validacao: { forma: 'tres_quartos', tom: 'atencao' },
	para_ajustes: { forma: 'tracejado', tom: 'perigo' },
	finalizada: { forma: 'check', tom: 'sucesso' }
};

const DESENHO_DA_ETAPA: Readonly<Record<SituacaoEtapa, DesenhoDaSituacao>> = {
	nao_iniciada: { forma: 'anel', tom: 'neutro' },
	em_andamento: { forma: 'anel', tom: 'primario' },
	vencida: { forma: 'anel', tom: 'perigo', fundoDePerigo: true },
	concluida: { forma: 'check', tom: 'sucesso' }
};

/**
 * "Hoje" no MESMO relógio do critério de atraso do backend (`hoje_utc()`, data
 * UTC), para a etapa vencida bater com as contagens que vêm da API.
 * Ex.: `hojeIsoUtc(new Date('2026-12-04T23:30:00-03:00'))` → `'2026-12-05'`.
 */
export function hojeIsoUtc(agora: Date = new Date()): string {
	return agora.toISOString().slice(0, 10);
}

/**
 * Vencida = não concluída, não é reunião e `data_fim` ANTES de hoje (a
 * fronteira `data_fim == hoje` não é atraso), como `etapa_vencida_criterion`.
 */
export function etapaVencida(etapa: EtapaParaSituacao, hojeIso: string): boolean {
	if (etapa.done || etapa.is_google_meeting) return false;
	return etapa.data_fim !== null && etapa.data_fim < hojeIso;
}

/**
 * Situação da etapa: concluída (`done`) > vencida (fim antes de hoje) > em
 * andamento (`iniciada`) > não iniciada ("A fazer"). A data de início não
 * entra: etapa com início já passado e sem `iniciada` continua não iniciada.
 */
export function situacaoDaEtapa(etapa: EtapaParaSituacao, hojeIso: string): SituacaoEtapa {
	if (etapa.done) return 'concluida';
	if (etapaVencida(etapa, hojeIso)) return 'vencida';
	if (etapa.iniciada) return 'em_andamento';
	return 'nao_iniciada';
}

/** Desenho do ícone; status de tarefa desconhecido cai em "Não iniciada". */
export function desenhoDaSituacao(tipo: 'tarefa', situacao: string | null | undefined): DesenhoDaSituacao;
export function desenhoDaSituacao(tipo: 'etapa', situacao: SituacaoEtapa): DesenhoDaSituacao;
export function desenhoDaSituacao(
	tipo: 'tarefa' | 'etapa',
	situacao: string | null | undefined
): DesenhoDaSituacao;
export function desenhoDaSituacao(
	tipo: 'tarefa' | 'etapa',
	situacao: string | null | undefined
): DesenhoDaSituacao {
	if (tipo === 'tarefa') return DESENHO_DA_TAREFA[normalizeStatus(situacao)];
	return DESENHO_DA_ETAPA[situacao as SituacaoEtapa] ?? DESENHO_DA_ETAPA.nao_iniciada;
}
