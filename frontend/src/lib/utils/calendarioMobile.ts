/**
 * Conta PURA do calendário que abre dentro da folha "Nova etapa" no celular
 * (`components/projeto-mobile/CalendarioPeriodo.svelte`): a grade do mês
 * (semanas começando no domingo, D S T Q Q S S), o nome do mês, os dias
 * desativados e a marcação do período (anel no início, círculo cheio no fim,
 * faixa primary-50 entre os dois).
 *
 * Datas sempre em `YYYY-MM-DD` (o formato da API), comparadas como texto.
 *
 * Exemplo:
 *   semanasDoMes(2026, 11)[0] // → [null, null, '2026-12-01', …, '2026-12-05']
 *   marcaDoDia('2026-12-10', '2026-12-07', '2026-12-18') // → 'entre'
 *   diaDesativado('2026-12-06', 'fim', '2026-12-07', null) // → true
 */

export const INICIAIS_DA_SEMANA: readonly string[] = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

const NOMES_DOS_MESES: readonly string[] = [
	'Janeiro',
	'Fevereiro',
	'Março',
	'Abril',
	'Maio',
	'Junho',
	'Julho',
	'Agosto',
	'Setembro',
	'Outubro',
	'Novembro',
	'Dezembro'
];

/** Mês do calendário: `mes` de 0 (janeiro) a 11 (dezembro). */
export interface MesDoCalendario {
	ano: number;
	mes: number;
}

/** Qual data o calendário está escolhendo. */
export type CampoDaData = 'inicio' | 'fim';

/** Como o dia aparece no período escolhido. */
export type MarcaDoDia = 'inicio' | 'fim' | 'unico' | 'entre' | null;

function doisDigitos(valor: number): string {
	return String(valor).padStart(2, '0');
}

/** `{ ano: 2026, mes: 11 }, 7` → `'2026-12-07'`. */
export function isoDoDia(mes: MesDoCalendario, dia: number): string {
	return `${mes.ano}-${doisDigitos(mes.mes + 1)}-${doisDigitos(dia)}`;
}

/** Hoje no relógio do aparelho (o que a pessoa chama de "hoje" no formulário). */
export function hojeIsoLocal(agora: Date = new Date()): string {
	return `${agora.getFullYear()}-${doisDigitos(agora.getMonth() + 1)}-${doisDigitos(agora.getDate())}`;
}

/** Mês de uma data ISO. */
export function mesDaData(iso: string): MesDoCalendario {
	return { ano: Number(iso.slice(0, 4)), mes: Number(iso.slice(5, 7)) - 1 };
}

/** "Dezembro 2026". */
export function nomeDoMes(mes: MesDoCalendario): string {
	return `${NOMES_DOS_MESES[mes.mes]} ${mes.ano}`;
}

/** Mês anterior (`-1`) ou seguinte (`+1`), virando o ano. */
export function mesVizinho(mes: MesDoCalendario, passo: number): MesDoCalendario {
	const total = mes.ano * 12 + mes.mes + passo;
	return { ano: Math.floor(total / 12), mes: ((total % 12) + 12) % 12 };
}

/** Semanas do mês (domingo primeiro); `null` nas casas antes do dia 1 e depois do último. */
export function semanasDoMes(mes: MesDoCalendario): (string | null)[][] {
	const primeiroDiaDaSemana = new Date(Date.UTC(mes.ano, mes.mes, 1)).getUTCDay();
	const diasNoMes = new Date(Date.UTC(mes.ano, mes.mes + 1, 0)).getUTCDate();
	const casas: (string | null)[] = Array.from({ length: primeiroDiaDaSemana }, () => null);
	for (let dia = 1; dia <= diasNoMes; dia += 1) casas.push(isoDoDia(mes, dia));
	while (casas.length % 7 !== 0) casas.push(null);
	const semanas: (string | null)[][] = [];
	for (let i = 0; i < casas.length; i += 7) semanas.push(casas.slice(i, i + 7));
	return semanas;
}

/**
 * Dia fora do alcance: escolhendo o FIM, os dias antes do início; escolhendo o
 * INÍCIO, os dias depois do fim (o backend recusa fim antes do início), menos
 * quando o fim anda junto (`fimAcompanha`, em Editar etapa): aí todo início vale.
 */
export function diaDesativado(
	iso: string,
	campo: CampoDaData,
	inicio: string | null,
	fim: string | null,
	fimAcompanha = false
): boolean {
	if (campo === 'fim') return inicio !== null && iso < inicio;
	return !fimAcompanha && fim !== null && iso > fim;
}

/** Marca do dia no período [início, fim]. */
export function marcaDoDia(iso: string, inicio: string | null, fim: string | null): MarcaDoDia {
	if (inicio !== null && fim !== null && inicio === fim && iso === inicio) return 'unico';
	if (iso === inicio) return 'inicio';
	if (iso === fim) return 'fim';
	if (inicio !== null && fim !== null && iso > inicio && iso < fim) return 'entre';
	return null;
}

/** `'2026-12-07'` → `'07/12/2026'` (rótulo dos chips Início/Fim). */
export function dataNoChip(iso: string): string {
	const [ano, mes, dia] = iso.split('-');
	return `${dia}/${mes}/${ano}`;
}

/** "7 de dezembro de 2026" — nome acessível de cada dia. */
export function nomeAcessivelDoDia(iso: string): string {
	const { ano, mes } = mesDaData(iso);
	return `${Number(iso.slice(8, 10))} de ${NOMES_DOS_MESES[mes].toLowerCase()} de ${ano}`;
}
