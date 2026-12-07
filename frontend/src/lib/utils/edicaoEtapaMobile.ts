/**
 * "Editar etapa" no celular: o formulário da Nova etapa preenchido, gravado
 * pelos MESMOS endpoints da edição na tabela do desktop — `update-field`
 * (nome, início, fim), `responsaveis` (áreas) e `etapas/reordenar` (posição).
 * Só vai ao servidor o que mudou; o comentário fica de fora (o detalhe já o
 * edita na própria linha).
 *
 * Datas: o formulário mostra Início e Fim juntos, então grava o que está na
 * tela. Mudar o início no servidor empurra o fim junto (dias úteis); se o fim
 * da tela for outro, ele é gravado em seguida. Os dias que o início andou
 * voltam para a tela oferecer levar as etapas seguintes (cascata do desktop).
 *
 * Exemplo:
 *   const dias = await gravarEdicaoDaEtapa(api, { projetoId: 114, etapaId: 9, idsDoFluxo },
 *     base, rascunho, (salvo) => (base = salvo));
 */

import { mesmasAreas } from './areasDaEtapaMobile';
import { ordemComNovaEtapa } from './etapasMobile';
import type { TextoDaConfirmacao } from './acoesDoDetalheMobile';
import type {
	EtapaDetail,
	EtapaFieldUpdate,
	EtapaInlineField,
	EtapaResponsavelArea
} from '$lib/types/projectDetail';

/** O que o formulário mostra (e grava). `depoisDe` = etapa anterior; `null` = no início. */
export interface RascunhoDaEtapa {
	nome: string;
	inicio: string | null;
	fim: string | null;
	areas: EtapaResponsavelArea[];
	depoisDe: number | null;
}

export type CampoDoRascunho = keyof RascunhoDaEtapa;

/** Endpoints da edição (injetados: o teste usa um falso, a tela a API real). */
export interface ApiDaEdicaoDaEtapa {
	atualizarCampo: (
		etapaId: number,
		campo: EtapaInlineField,
		valor: string
	) => Promise<{ field_update: EtapaFieldUpdate; etapa: Pick<EtapaDetail, 'data_inicio' | 'data_fim'> }>;
	gravarAreas: (etapaId: number, areas: EtapaResponsavelArea[]) => Promise<unknown>;
	reordenar: (projetoId: number, ids: number[]) => Promise<unknown>;
}

export interface AlvoDaEdicao {
	projetoId: number;
	etapaId: number;
	/** Etapas de fluxo (sem reuniões) na ordem do projeto, a editada inclusive. */
	idsDoFluxo: readonly number[];
}

/** Resultado de um passo: a parte gravada e, no início, os dias úteis que ele andou. */
interface PassoGravado {
	parte: Partial<RascunhoDaEtapa>;
	dias?: number;
}

type PassoDaEdicao = (
	api: ApiDaEdicaoDaEtapa,
	alvo: AlvoDaEdicao,
	atual: RascunhoDaEtapa,
	rascunho: RascunhoDaEtapa
) => Promise<PassoGravado | null>;

/** Oferta de levar as etapas seguintes junto, com o texto do desktop (`promptCascade`). */
export const CONFIRMACAO_DA_CASCATA: Readonly<TextoDaConfirmacao> = {
	titulo: 'Atualizar datas subsequentes?',
	mensagem:
		'A mesma alteração de dias será aplicada às datas de início e fim de todas as etapas posteriores a esta.',
	rotuloConfirmar: 'Atualizar datas',
	rotuloCancelar: 'Manter como está'
};

/** Etapa anterior na ordem do fluxo (a "Posição" de hoje); `null` = é a primeira. */
export function etapaAnteriorNoFluxo(idsDoFluxo: readonly number[], etapaId: number): number | null {
	const indice = idsDoFluxo.indexOf(etapaId);
	return indice > 0 ? idsDoFluxo[indice - 1] : null;
}

/** O formulário de edição preenchido com a etapa como ela está. */
export function rascunhoDaEtapa(
	etapa: Pick<EtapaDetail, 'id' | 'descricao' | 'data_inicio' | 'data_fim' | 'responsaveis'>,
	idsDoFluxo: readonly number[]
): RascunhoDaEtapa {
	return {
		nome: etapa.descricao ?? '',
		inicio: etapa.data_inicio,
		fim: etapa.data_fim,
		areas: etapa.responsaveis.map((area) => ({ area_id: area.area_id, label: area.label })),
		depoisDe: etapaAnteriorNoFluxo(idsDoFluxo, etapa.id)
	};
}

/**
 * Campos que o rascunho mudou. Data vazia e lista de áreas vazia não contam:
 * o formulário não apaga data e o backend exige ao menos uma área.
 */
export function mudancasDaEtapa(base: RascunhoDaEtapa, rascunho: RascunhoDaEtapa): CampoDoRascunho[] {
	const mudou: Record<CampoDoRascunho, boolean> = {
		nome: rascunho.nome.trim() !== base.nome.trim(),
		inicio: rascunho.inicio !== null && rascunho.inicio !== base.inicio,
		fim: rascunho.fim !== null && rascunho.fim !== base.fim,
		areas: rascunho.areas.length > 0 && !mesmasAreas(base.areas, rascunho.areas),
		depoisDe: rascunho.depoisDe !== base.depoisDe
	};
	return (Object.keys(mudou) as CampoDoRascunho[]).filter((campo) => mudou[campo]);
}

const gravarNome: PassoDaEdicao = async (api, alvo, atual, rascunho) => {
	if (rascunho.nome.trim() === atual.nome.trim()) return null;
	await api.atualizarCampo(alvo.etapaId, 'descricao', rascunho.nome.trim());
	return { parte: { nome: rascunho.nome.trim() } };
};

/** O servidor ajusta o início a dia útil e pode empurrar o fim: a base fica com o que ele gravou. */
const gravarInicio: PassoDaEdicao = async (api, alvo, atual, rascunho) => {
	if (rascunho.inicio === null || rascunho.inicio === atual.inicio) return null;
	const { field_update, etapa } = await api.atualizarCampo(alvo.etapaId, 'data_inicio', rascunho.inicio);
	return { parte: { inicio: etapa.data_inicio, fim: etapa.data_fim }, dias: field_update.daysDiff ?? 0 };
};

const gravarFim: PassoDaEdicao = async (api, alvo, atual, rascunho) => {
	if (rascunho.fim === null || rascunho.fim === atual.fim) return null;
	const { etapa } = await api.atualizarCampo(alvo.etapaId, 'data_fim', rascunho.fim);
	return { parte: { fim: etapa.data_fim } };
};

const gravarAreas: PassoDaEdicao = async (api, alvo, atual, rascunho) => {
	if (rascunho.areas.length === 0 || mesmasAreas(atual.areas, rascunho.areas)) return null;
	await api.gravarAreas(alvo.etapaId, rascunho.areas);
	return { parte: { areas: rascunho.areas } };
};

const gravarPosicao: PassoDaEdicao = async (api, alvo, atual, rascunho) => {
	if (rascunho.depoisDe === atual.depoisDe) return null;
	await api.reordenar(alvo.projetoId, ordemComNovaEtapa(alvo.idsDoFluxo, alvo.etapaId, rascunho.depoisDe));
	return { parte: { depoisDe: rascunho.depoisDe } };
};

/**
 * Ordem das datas: com início gravado, ele vai primeiro (o servidor empurra o
 * fim e o par continua válido). Sem início, o fim vai primeiro: um início
 * novo depois do fim antigo seria recusado ("A data de fim … não pode ser
 * anterior…") antes de o fim novo chegar.
 */
export function passosDaEdicao(base: RascunhoDaEtapa): PassoDaEdicao[] {
	const datas = base.inicio === null ? [gravarFim, gravarInicio] : [gravarInicio, gravarFim];
	return [gravarNome, ...datas, gravarAreas, gravarPosicao];
}

/**
 * Grava, passo a passo, só o que mudou. `aoGravar` recebe a base atualizada
 * a cada passo aceito: se um passo seguinte falhar (a falha sobe), a nova
 * tentativa manda só o resto. Devolve os dias úteis que o início andou (0
 * quando não mudou), para a oferta de cascata.
 */
export async function gravarEdicaoDaEtapa(
	api: ApiDaEdicaoDaEtapa,
	alvo: AlvoDaEdicao,
	base: RascunhoDaEtapa,
	rascunho: RascunhoDaEtapa,
	aoGravar: (salvo: RascunhoDaEtapa) => void
): Promise<number> {
	let atual = base;
	let dias = 0;
	for (const passo of passosDaEdicao(base)) {
		const gravado = await passo(api, alvo, atual, rascunho);
		if (gravado === null) continue;
		atual = { ...atual, ...gravado.parte };
		dias = gravado.dias ?? dias;
		aoGravar(atual);
	}
	return dias;
}
