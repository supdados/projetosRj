/**
 * Regras PURAS das etapas no Detalhe do projeto mobile
 * (`components/projeto-mobile/`): grupos da aba Etapas, legenda de cada linha,
 * progresso e próxima etapa do Resumo, posição "Etapa X de N", atraso, o
 * próximo passo do fluxo (`iniciada` → `done`) e a ordem ao inserir uma etapa.
 *
 * A situação vem de `situacaoDaEtapa` (`utils/situacaoMobile.ts`): concluída =
 * `done`; vencida = fim antes de hoje (regra de `services/atraso.py`); em
 * andamento = `iniciada`; o resto é "A fazer". Reuniões Google
 * (`is_google_meeting`) não são etapas de fluxo e ficam fora de tudo aqui.
 *
 * Exemplo:
 *   agruparEtapas(etapas, '2026-12-04')
 *   // → [{ grupo: 'vencidas', rotulo: 'Vencidas', etapas: [...] }, { grupo: 'a_fazer', ... }]
 *   legendaDoPrazo({ ...etapa, data_fim: '2026-08-19' }, '2026-12-04')
 *   // → { texto: 'Venceu em 19/08', perigo: true }
 */

import { etapaVencida, situacaoDaEtapa, type SituacaoEtapa } from './situacaoMobile';

/** Campos da etapa (`EtapaDetail`) que estas regras leem. */
export interface EtapaDoFluxo {
	id: number;
	descricao: string | null;
	data_inicio: string | null;
	data_fim: string | null;
	iniciada: boolean;
	done: boolean;
	is_google_meeting: boolean;
	responsavel: string | null;
	responsaveis: readonly { area_id: number | null; label: string }[];
}

export type GrupoDeEtapas = 'vencidas' | 'em_andamento' | 'a_fazer' | 'concluidas';

export const ROTULOS_DOS_GRUPOS: Readonly<Record<GrupoDeEtapas, string>> = {
	vencidas: 'Vencidas',
	em_andamento: 'Em andamento',
	a_fazer: 'A fazer',
	concluidas: 'Concluídas'
};

const ORDEM_DOS_GRUPOS: readonly GrupoDeEtapas[] = ['vencidas', 'em_andamento', 'a_fazer', 'concluidas'];

const GRUPO_DA_SITUACAO: Readonly<Record<SituacaoEtapa, GrupoDeEtapas>> = {
	vencida: 'vencidas',
	em_andamento: 'em_andamento',
	nao_iniciada: 'a_fazer',
	concluida: 'concluidas'
};

export interface GrupoComEtapas<T> {
	grupo: GrupoDeEtapas;
	rotulo: string;
	etapas: T[];
}

/** Só as etapas de fluxo (sem reuniões Google), na ordem recebida. */
export function etapasDoFluxo<T extends Pick<EtapaDoFluxo, 'is_google_meeting'>>(
	etapas: readonly T[]
): T[] {
	return etapas.filter((etapa) => !etapa.is_google_meeting);
}

/** Grupos não vazios, na ordem Vencidas, Em andamento, A fazer, Concluídas. */
export function agruparEtapas<T extends EtapaDoFluxo>(
	etapas: readonly T[],
	hojeIso: string
): GrupoComEtapas<T>[] {
	const porGrupo = new Map<GrupoDeEtapas, T[]>(ORDEM_DOS_GRUPOS.map((grupo) => [grupo, []]));
	for (const etapa of etapasDoFluxo(etapas)) {
		porGrupo.get(GRUPO_DA_SITUACAO[situacaoDaEtapa(etapa, hojeIso)])?.push(etapa);
	}
	return ORDEM_DOS_GRUPOS.filter((grupo) => (porGrupo.get(grupo) ?? []).length > 0).map(
		(grupo) => ({ grupo, rotulo: ROTULOS_DOS_GRUPOS[grupo], etapas: porGrupo.get(grupo) ?? [] })
	);
}

/** Números da barra de progresso (concluídas, total e vencidas) só das etapas de fluxo. */
export function contagemDoProgresso(
	etapas: readonly EtapaDoFluxo[],
	hojeIso: string
): { concluidas: number; total: number; vencidas: number } {
	const fluxo = etapasDoFluxo(etapas);
	return {
		concluidas: fluxo.filter((etapa) => etapa.done).length,
		total: fluxo.length,
		vencidas: fluxo.filter((etapa) => etapaVencida(etapa, hojeIso)).length
	};
}

/**
 * Próxima etapa do Resumo: a primeira, na ordem do projeto, ainda por
 * concluir e dentro do prazo (as vencidas já têm o número vermelho ao lado).
 * `null` quando não sobra nenhuma assim.
 */
export function proximaEtapa<T extends EtapaDoFluxo>(etapas: readonly T[], hojeIso: string): T | null {
	return (
		etapasDoFluxo(etapas).find((etapa) => !etapa.done && !etapaVencida(etapa, hojeIso)) ?? null
	);
}

/** "Etapa X de N": posição entre as etapas de fluxo; `null` se o id não é de fluxo. */
export function posicaoDaEtapa(
	etapas: readonly EtapaDoFluxo[],
	etapaId: number
): { numero: number; total: number } | null {
	const fluxo = etapasDoFluxo(etapas);
	const indice = fluxo.findIndex((etapa) => etapa.id === etapaId);
	return indice < 0 ? null : { numero: indice + 1, total: fluxo.length };
}

/** Siglas das áreas responsáveis ("SUPIM, EDS"); sem a N:N, o texto legado. */
export function siglasDosResponsaveis(
	etapa: Pick<EtapaDoFluxo, 'responsaveis' | 'responsavel'>
): string {
	const siglas = etapa.responsaveis.map((area) => area.label.trim()).filter(Boolean);
	if (siglas.length > 0) return siglas.join(', ');
	return (etapa.responsavel ?? '').trim();
}

/** `YYYY-MM-DD` → "dd/mm" no ano corrente; "dd/mm/aaaa" em outro ano. */
export function dataCurta(iso: string, hojeIso: string): string {
	const [ano, mes, dia] = iso.split('-');
	return ano === hojeIso.slice(0, 4) ? `${dia}/${mes}` : `${dia}/${mes}/${ano}`;
}

/** Legenda de prazo da linha da etapa; `perigo` pinta de vermelho (só atraso). */
export interface LegendaDoPrazo {
	texto: string;
	perigo: boolean;
}

/**
 * "Venceu em 19/08" (vermelho) · "Até 15/12" (em andamento) · "07/12 a 18/12"
 * (a fazer e concluída). Sem datas: `null` (a linha mostra só a sigla).
 */
export function legendaDoPrazo(etapa: EtapaDoFluxo, hojeIso: string): LegendaDoPrazo | null {
	const { data_inicio: inicio, data_fim: fim } = etapa;
	const situacao = situacaoDaEtapa(etapa, hojeIso);
	if (situacao === 'vencida' && fim) return { texto: `Venceu em ${dataCurta(fim, hojeIso)}`, perigo: true };
	if (fim && (situacao === 'em_andamento' || !inicio)) {
		return { texto: `Até ${dataCurta(fim, hojeIso)}`, perigo: false };
	}
	if (inicio && fim) {
		return { texto: `${dataCurta(inicio, hojeIso)} a ${dataCurta(fim, hojeIso)}`, perigo: false };
	}
	if (inicio) return { texto: `Início ${dataCurta(inicio, hojeIso)}`, perigo: false };
	return null;
}

/** Dias inteiros entre duas datas ISO (`depois - antes`), sem fuso. */
export function diasEntre(antesIso: string, depoisIso: string): number {
	const emDias = (iso: string): number => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86_400_000;
	return Math.round(emDias(depoisIso) - emDias(antesIso));
}

/** "Venceu há 4 dias." / "Venceu há 1 dia." */
export function textoDoAtraso(fimIso: string, hojeIso: string): string {
	const dias = Math.max(1, diasEntre(fimIso, hojeIso));
	return `Venceu há ${dias} ${dias === 1 ? 'dia' : 'dias'}.`;
}

/** Estado do FLUXO da etapa (campos `iniciada`/`done`), o que a pílula escreve. */
export type FluxoDaEtapa = 'nao_iniciada' | 'em_andamento' | 'concluida';

export const ROTULOS_DO_FLUXO: Readonly<Record<FluxoDaEtapa, string>> = {
	nao_iniciada: 'Não iniciada',
	em_andamento: 'Em andamento',
	concluida: 'Concluída'
};

export const ORDEM_DO_FLUXO: readonly FluxoDaEtapa[] = ['nao_iniciada', 'em_andamento', 'concluida'];

export function fluxoDaEtapa(etapa: Pick<EtapaDoFluxo, 'iniciada' | 'done'>): FluxoDaEtapa {
	if (etapa.done) return 'concluida';
	return etapa.iniciada ? 'em_andamento' : 'nao_iniciada';
}

/**
 * Endpoint que leva a etapa de `atual` para `alvo` (os mesmos do desktop):
 * `toggle-iniciada` liga/desliga `iniciada` (desligar também tira `done`);
 * `toggle` liga/desliga `done`. Concluir uma etapa não iniciada vai para o
 * `toggle` e o backend devolve a regra violada — a tela mostra a mensagem dele.
 */
export function chamadaDoFluxo(atual: FluxoDaEtapa, alvo: FluxoDaEtapa): 'toggle-iniciada' | 'toggle' | null {
	if (atual === alvo) return null;
	if (alvo === 'nao_iniciada') return 'toggle-iniciada';
	if (alvo === 'em_andamento') return atual === 'concluida' ? 'toggle' : 'toggle-iniciada';
	return 'toggle';
}

/** Botão fixo do rodapé do detalhe: o próximo passo real da etapa, ou `null` se concluída. */
export function proximoPasso(
	etapa: Pick<EtapaDoFluxo, 'iniciada' | 'done'>
): { rotulo: string; alvo: FluxoDaEtapa } | null {
	const fluxo = fluxoDaEtapa(etapa);
	if (fluxo === 'nao_iniciada') return { rotulo: 'Iniciar etapa', alvo: 'em_andamento' };
	if (fluxo === 'em_andamento') return { rotulo: 'Concluir etapa', alvo: 'concluida' };
	return null;
}

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function mesEAno(iso: string): string {
	return `${MESES_CURTOS[Number(iso.slice(5, 7)) - 1] ?? ''} ${iso.slice(0, 4)}`;
}

/** Período do projeto no Resumo: "mai 2025 a dez 2026"; vazio sem datas. */
export function periodoDoProjeto(inicioIso: string | null, fimIso: string | null): string {
	if (inicioIso && fimIso) return `${mesEAno(inicioIso)} a ${mesEAno(fimIso)}`;
	if (inicioIso) return mesEAno(inicioIso);
	return fimIso ? mesEAno(fimIso) : '';
}

/**
 * Ordem das etapas de fluxo com a nova inserida logo depois de `depoisDe`
 * (`null` = no início) — o corpo de `POST .../etapas/reordenar`. A criação
 * (`POST .../etapas`) sempre põe a etapa no fim; a posição escolhida vem depois.
 */
export function ordemComNovaEtapa(
	idsDoFluxo: readonly number[],
	novaId: number,
	depoisDe: number | null
): number[] {
	const semNova = idsDoFluxo.filter((id) => id !== novaId);
	const indice = depoisDe === null ? 0 : semNova.indexOf(depoisDe) + 1;
	if (depoisDe !== null && indice === 0) return [...semNova, novaId];
	return [...semNova.slice(0, indice), novaId, ...semNova.slice(indice)];
}

/**
 * Código de cada etapa como o desktop mostra na tabela de etapas
 * (`StageList.displayNumber`, "projeto.posição"): a posição conta TODAS as
 * etapas do projeto, na ordem do detalhe — reuniões e concluídas inclusive —,
 * para o número ser o mesmo em qualquer tela, mesmo quando a lista mostrada
 * esconde algumas.
 *
 * Exemplo: `codigosDasEtapas(114, [{ id: 9 }, { id: 4 }])` → `Map { 9 → '114.1', 4 → '114.2' }`
 */
export function codigosDasEtapas(
	projetoId: number,
	etapas: readonly { id: number }[]
): Map<number, string> {
	return new Map(etapas.map((etapa, indice) => [etapa.id, `${projetoId}.${indice + 1}`]));
}

/**
 * Largura da coluna dos códigos numa lista ("114.12" → `6ch`), para os nomes
 * começarem alinhados; `null` sem códigos.
 *
 * Exemplo: `larguraDosCodigos(['114.9', '114.10'])` → `'6ch'`
 */
export function larguraDosCodigos(codigos: readonly (string | null | undefined)[]): string | null {
	const maior = Math.max(0, ...codigos.map((codigo) => codigo?.length ?? 0));
	return maior > 0 ? `${maior}ch` : null;
}

/** Etapa oferecida na Nova tarefa: id, nome e o código do desktop ("114.3"). */
export interface EtapaDaNovaTarefa {
	id: number;
	titulo: string;
	numero: string;
}
