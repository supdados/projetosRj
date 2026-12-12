/**
 * Prévia do "Importar modelo de etapas" num projeto que já existe: as datas
 * estimadas de cada etapa do modelo e os textos do modal do desktop
 * (`ImportModelModal`), comuns ao desktop e ao celular
 * (`projeto-mobile/ImportarModeloFolha`).
 *
 * A conta é a do desktop: a 1ª etapa começa no 1º dia útil a partir da data
 * de início; a duração D ocupa D dias úteis (o início conta); a seguinte
 * começa no dia útil depois do fim da anterior. É estimativa: o servidor grava
 * as datas finais considerando feriados (`import_template_stages`).
 *
 * Exemplo:
 *   const linhas = etapasDaPrevia([{ name: 'Levantamento', order: 1, duration: 5 }], '2026-12-11');
 *   // → [{ order: 1, name: 'Levantamento', duration: 5, startLabel: '11/12/2026', endLabel: '17/12/2026' }]
 *   textoDoTotalDaPrevia(linhas) // → 'Total: 1 etapa · 5 dias'
 */

import type { TemplateStage } from '$lib/api/projects';
import { addBusinessDays, nextBusinessDay } from '$lib/utils/businessDays';
import { formatDateBR } from '$lib/utils/dateFormat';

/** Uma linha da prévia: número, nome, datas calculadas e duração. */
export interface EtapaDaPreviaDoModelo {
	order: number;
	name: string;
	duration: number;
	startLabel: string;
	endLabel: string;
}

/** Rodapé da prévia no desktop (abaixo do total). */
export const NOTA_DAS_DATAS_ESTIMADAS =
	'Datas estimadas em dias úteis. O servidor grava as datas finais considerando feriados.';

/**
 * Etapas do modelo com as datas calculadas a partir de `inicioIso`
 * ("AAAA-MM-DD"). Sem etapas ou sem data válida, lista vazia.
 */
export function etapasDaPrevia(etapas: readonly TemplateStage[], inicioIso: string): EtapaDaPreviaDoModelo[] {
	if (etapas.length === 0 || !inicioIso) return [];
	const parsed = new Date(`${inicioIso}T00:00:00Z`);
	if (Number.isNaN(parsed.getTime())) return [];
	const linhas: EtapaDaPreviaDoModelo[] = [];
	let cursor = nextBusinessDay(parsed);
	for (const etapa of etapas) {
		const duration = etapa.duration > 0 ? etapa.duration : 1;
		const fim = addBusinessDays(cursor, duration - 1);
		linhas.push({
			order: etapa.order,
			name: etapa.name,
			duration,
			startLabel: formatDateBR(cursor),
			endLabel: formatDateBR(fim)
		});
		cursor = addBusinessDays(fim, 1);
	}
	return linhas;
}

/** Soma das durações (dias úteis). */
export function totalDeDiasDaPrevia(linhas: readonly EtapaDaPreviaDoModelo[]): number {
	return linhas.reduce((soma, linha) => soma + linha.duration, 0);
}

const plural = (n: number, palavra: string): string => `${n} ${palavra}${n > 1 ? 's' : ''}`;

/** "N dia(s)" de uma linha, com o plural do desktop ("1 dia", "5 dias"). */
export function textoDaDuracao(dias: number): string {
	return plural(dias, 'dia');
}

/** "Total: 9 etapas · 45 dias" (no desktop, "Total:" em negrito). */
export function textoDoTotalDaPrevia(linhas: readonly EtapaDaPreviaDoModelo[]): string {
	return `Total: ${plural(linhas.length, 'etapa')} · ${plural(totalDeDiasDaPrevia(linhas), 'dia')}`;
}

/**
 * Aviso de sucesso com a contagem que o servidor devolveu (`etapas_criadas`),
 * o mesmo `flash.success` da página do desktop.
 */
export function avisoDaImportacao(criadas: number): string {
	return criadas === 1 ? '1 etapa importada do modelo.' : `${criadas} etapas importadas do modelo.`;
}
