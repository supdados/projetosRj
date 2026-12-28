/**
 * Aritmética de dias ÚTEIS em UTC, espelhando `services/etapas_dates`
 * (`_normalize_to_business_day`, `_add_business_days` e
 * `_business_days_between`) do backend.
 *
 * Existe para que o preview de etapas do cliente bata com o que
 * `import_template_stages` grava — usar dias corridos aqui produz datas
 * diferentes das devolvidas pelo servidor. A folha "Editar etapa" do celular
 * usa a mesma conta para mostrar o fim que o servidor vai gravar.
 *
 * Exemplo:
 *   const inicio = nextBusinessDay(new Date('2026-07-25T00:00:00Z')); // sáb → seg 27
 *   const fim = addBusinessDays(inicio, 5);                            // 2026-08-03
 */

const SUNDAY = 0;
const SATURDAY = 6;

function isWeekendUtc(date: Date): boolean {
	const weekday = date.getUTCDay();
	return weekday === SUNDAY || weekday === SATURDAY;
}

/** Soma N dias úteis (pula sáb/dom; N negativo volta) a uma data, em UTC, sem mutá-la. */
export function addBusinessDays(base: Date, days: number): Date {
	const result = new Date(base.getTime());
	const step = days < 0 ? -1 : 1;
	let remaining = Math.abs(days);
	while (remaining > 0) {
		result.setUTCDate(result.getUTCDate() + step);
		if (!isWeekendUtc(result)) remaining -= 1;
	}
	return result;
}

/**
 * Dias úteis de `start` a `end`, sem contar o `start`; negativo quando `end` vem antes.
 *
 * Exemplo: de sexta 24/07 a segunda 27/07 → 1; de segunda a sexta anterior → -1.
 */
export function businessDaysBetween(start: Date, end: Date): number {
	const step = end.getTime() < start.getTime() ? -1 : 1;
	const cursor = new Date(start.getTime());
	let days = 0;
	while (cursor.getTime() !== end.getTime()) {
		cursor.setUTCDate(cursor.getUTCDate() + step);
		if (!isWeekendUtc(cursor)) days += step;
	}
	return days;
}

/** Avança a data até o primeiro dia útil (>= ela mesma), em UTC, sem mutá-la. */
export function nextBusinessDay(base: Date): Date {
	const result = new Date(base.getTime());
	while (isWeekendUtc(result)) {
		result.setUTCDate(result.getUTCDate() + 1);
	}
	return result;
}
