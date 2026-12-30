/**
 * As contas de data que o servidor faz ao gravar uma etapa (`services/etapas_mutation.py`), sobre texto
 * AAAA-MM-DD: o espelho precisa mostrar já o que vai ficar gravado.
 */
import { businessDaysBetween } from '$lib/utils/businessDays';

const DIA = 86_400_000;
const emData = (iso: string): Date => new Date(`${iso}T00:00:00Z`);
const emIso = (data: Date): string => data.toISOString().slice(0, 10);
const mais = (iso: string, dias: number): string => emIso(new Date(emData(iso).getTime() + dias * DIA));

export const fimDeSemana = (iso: string): boolean => [0, 6].includes(emData(iso).getUTCDay());

/** `proximoUtil('2027-01-02')` (sábado) → '2027-01-04' */
export function proximoUtil(iso: string): string {
	let dia = iso;
	while (fimDeSemana(dia)) dia = mais(dia, 1);
	return dia;
}

/** Igual a `_add_business_days`: zero dias também tira do fim de semana. */
export function maisUteis(iso: string, dias: number): string {
	if (dias === 0) return proximoUtil(iso);
	let dia = iso;
	for (let faltam = Math.abs(dias); faltam > 0; ) {
		dia = mais(dia, Math.sign(dias));
		if (!fimDeSemana(dia)) faltam -= 1;
	}
	return dia;
}

export const uteisEntre = (de: string, ate: string): number =>
	businessDaysBetween(emData(de), emData(ate));

export interface Periodo {
	inicio: string | null;
	fim: string | null;
}

/** O que `update-field` grava ao mudar só o início: o fim anda os mesmos dias úteis. */
export function mudarInicio(atual: Periodo, inicio: string | null): Periodo {
	const novo = inicio && proximoUtil(inicio);
	if (!novo || !atual.inicio || !atual.fim) return { inicio: novo, fim: atual.fim };
	return { inicio: novo, fim: proximoUtil(maisUteis(atual.fim, uteisEntre(atual.inicio, novo))) };
}

export const aoContrario = ({ inicio, fim }: Periodo): boolean => !!inicio && !!fim && fim < inicio;

export type PassoDeData = { campo: 'data_inicio' | 'data_fim'; valor: string | null };

const passos = (ordem: PassoDeData[], de: Periodo, para: Periodo): PassoDeData[] | null => {
	let agora = de;
	const feitos: PassoDeData[] = [];
	for (const passo of ordem) {
		const ja = passo.campo === 'data_inicio' ? agora.inicio : agora.fim;
		if (ja === passo.valor) continue;
		agora =
			passo.campo === 'data_inicio' ? mudarInicio(agora, passo.valor) : { ...agora, fim: passo.valor && proximoUtil(passo.valor) };
		if (aoContrario(agora)) return null;
		feitos.push(passo);
	}
	return agora.inicio === para.inicio && agora.fim === para.fim ? feitos : null;
};

/**
 * As chamadas de `update-field` que levam de um período a outro, na ordem em que nenhuma passa por um
 * intervalo ao contrário; `null` quando não há como (data em fim de semana, que o servidor muda).
 *
 * Exemplo: do dia 4–8 para 11–15 basta o início: o servidor leva o fim junto.
 */
export function planoDeDatas(de: Periodo, para: Periodo): PassoDeData[] | null {
	const inicio: PassoDeData = { campo: 'data_inicio', valor: para.inicio };
	const fim: PassoDeData = { campo: 'data_fim', valor: para.fim };
	return passos([inicio, fim], de, para) ?? passos([fim, inicio, fim], de, para);
}
