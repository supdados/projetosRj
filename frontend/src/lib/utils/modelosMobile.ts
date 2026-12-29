/**
 * Regras PURAS de Admin › Modelos de Etapas. A validação, o corpo enviado ao
 * servidor e as ordens da lista são comuns ao desktop
 * (`routes/(app)/admin/templates/+page.svelte`) e ao celular
 * (`components/modelos-mobile/`); mover etapa, silhueta e textos das linhas são
 * só do celular.
 *
 * Exemplo:
 *   corpoDoModelo('Evento ', '', [{ name: 'Convite', duration_days: 2 }, { name: ' ', duration_days: 1 }])
 *   // → { name: 'Evento', description: null, stages: [{ name: 'Convite', duration_days: 2 }] }
 */

import type {
	TemplateOrder,
	TemplatePayload,
	TemplateRow,
	TemplateStageInput
} from '$lib/types/adminTemplates';
import { mensagemDoErro, semSessao } from '$lib/utils/erroMobile';

// --- Comuns ao desktop -----------------------------------------------------

/** Espera da busca textual (ms). */
export const ESPERA_DA_BUSCA_DE_MODELOS_MS = 350;

export const ORDEM_PADRAO_DOS_MODELOS: TemplateOrder = 'mais_usados';

/** Rótulos em pt-BR das chaves de ordenação (espelham `order_labels`). */
export const ROTULOS_DAS_ORDENS: Readonly<Record<TemplateOrder, string>> = {
	mais_usados: 'mais usados',
	nome: 'nome (A-Z)',
	mais_etapas: 'mais etapas',
	maior_duracao: 'maior duração',
	edicao_recente: 'edição recente'
};

export const ORDENS_DOS_MODELOS: readonly TemplateOrder[] = [
	'mais_usados',
	'nome',
	'mais_etapas',
	'maior_duracao',
	'edicao_recente'
];

/** Etapas que vão ao servidor: nome aparado, sem as em branco, duração de ao menos 1 dia. */
export function etapasParaSalvar(etapas: readonly TemplateStageInput[]): TemplateStageInput[] {
	return etapas
		.map((etapa) => ({
			name: etapa.name.trim(),
			duration_days: Math.max(1, Number(etapa.duration_days) || 1)
		}))
		.filter((etapa) => etapa.name !== '');
}

/** O que impede de salvar, com o texto do desktop; `null` = pode. */
export function erroDoModelo(nome: string, etapas: readonly TemplateStageInput[]): string | null {
	if (nome.trim() === '') return 'O nome do modelo é obrigatório.';
	if (etapasParaSalvar(etapas).length === 0) return 'Informe pelo menos uma etapa.';
	return null;
}

/** Corpo de `POST /api/admin/templates` e `PUT /api/admin/templates/<id>`. */
export function corpoDoModelo(
	nome: string,
	descricao: string,
	etapas: readonly TemplateStageInput[]
): TemplatePayload {
	return { name: nome.trim(), description: descricao.trim() || null, stages: etapasParaSalvar(etapas) };
}

/** Soma das durações digitadas (campo vazio conta 0). */
export function totalDeDiasDoModelo(etapas: readonly TemplateStageInput[]): number {
	return etapas.reduce((soma, etapa) => soma + (Number(etapa.duration_days) || 0), 0);
}

// --- Rascunho da folha do celular ------------------------------------------

/** Etapa na folha; `id` é só do cliente (o servidor recria as etapas ao salvar). */
export interface EtapaDoRascunho extends TemplateStageInput {
	id: number;
}

export interface RascunhoDoModelo {
	nome: string;
	descricao: string;
	etapas: EtapaDoRascunho[];
}

/**
 * Mudou alguma coisa que seria gravada? Espaço nas pontas e etapa em branco não
 * contam: "Cancelar" não pergunta por algo que o "Salvar" ignoraria.
 */
export function modeloMudou(original: RascunhoDoModelo, atual: RascunhoDoModelo): boolean {
	const corpo = (rascunho: RascunhoDoModelo): string =>
		JSON.stringify(corpoDoModelo(rascunho.nome, rascunho.descricao, rascunho.etapas));
	return corpo(original) !== corpo(atual);
}

/** O que fica na tela depois de gravar, duplicar ou apagar. */
export type FimDoPedido = { aviso: string } | { apagado: number } | { erro: string };

/** Espera o pedido e devolve o resultado como dado; nunca rejeita (401 → erro vazio). */
export async function fimDoPedido<T extends FimDoPedido>(
	pedido: Promise<unknown>,
	seDerCerto: T,
	erroPadrao: string
): Promise<T | { erro: string }> {
	try {
		await pedido;
		return seDerCerto;
	} catch (falha) {
		return { erro: semSessao(falha) ? '' : mensagemDoErro(falha, erroPadrao) };
	}
}

/** Edição de um modelo à espera da tela da outra largura. */
export interface EdicaoDeModelo {
	/** Linha da lista em edição; `null` = novo modelo. */
	modelo: TemplateRow | null;
	/** `null` = o modelo ainda não tinha chegado do servidor: a outra tela o busca. */
	conteudo: { original: RascunhoDoModelo; rascunho: RascunhoDoModelo } | null;
	/** Gravação que já estava a caminho: a outra tela espera por ela em vez de gravar de novo. */
	pedido: Promise<FimDoPedido> | null;
}

let edicaoGuardada: EdicaoDeModelo | null = null;

/**
 * Girar o aparelho cruza os 768px e o layout remonta a página no outro desenho:
 * sem isto a edição aberta sumiria. Só na memória da aba; nada vai ao servidor.
 */
export function guardarEdicaoDeModelo(edicao: EdicaoDeModelo): void {
	edicaoGuardada = edicao;
}

/** Entrega UMA vez: abrir a tela de novo depois não ressuscita a edição. */
export function retomarEdicaoDeModelo(): EdicaoDeModelo | null {
	const edicao = edicaoGuardada;
	edicaoGuardada = null;
	return edicao;
}

/** Etapa logo antes de `id` (o "Depois de …" atual); `null` = é a primeira. */
export function etapaAnterior(etapas: readonly EtapaDoRascunho[], id: number): number | null {
	const indice = etapas.findIndex((etapa) => etapa.id === id);
	return indice > 0 ? etapas[indice - 1].id : null;
}

/**
 * A lista com a etapa `id` logo depois de `depoisDe` (`null` = no início). Id
 * desconhecido, dela ou da anterior, devolve a ordem como estava.
 *
 * Exemplo: etapas 1, 2, 3 → `moverEtapaDoModelo(etapas, 1, 3)` → 2, 3, 1
 */
export function moverEtapaDoModelo(
	etapas: readonly EtapaDoRascunho[],
	id: number,
	depoisDe: number | null
): EtapaDoRascunho[] {
	const movida = etapas.find((etapa) => etapa.id === id);
	const outras = etapas.filter((etapa) => etapa.id !== id);
	const anterior = outras.findIndex((etapa) => etapa.id === depoisDe);
	if (!movida || (depoisDe !== null && anterior < 0)) return [...etapas];
	return [...outras.slice(0, anterior + 1), movida, ...outras.slice(anterior + 1)];
}

/** Nome de uma linha só: a quebra colada no campo que cresce vira espaço. */
export function semQuebraDeLinha(texto: string): string {
	return texto.replace(/\s*[\r\n]+\s*/g, ' ');
}

/** Dias digitados no campo: só algarismos; vazio = 0 enquanto a pessoa digita. */
export function diasDigitados(texto: string): number {
	return Number(texto.replace(/\D/g, '')) || 0;
}

/** Frase que libera o "Apagar modelo" (a do desktop, sem diferenciar maiúsculas). */
export const FRASE_DE_APAGAR_MODELO = 'apagar modelo';

export function fraseDeApagarConfere(texto: string): boolean {
	return texto.trim().toLowerCase() === FRASE_DE_APAGAR_MODELO;
}

// --- Textos e desenho ------------------------------------------------------

const contar = (n: number, singular: string): string => `${n} ${singular}${n === 1 ? '' : 's'}`;

/** "21 modelos". */
export function textoDaContagemDeModelos(total: number): string {
	return contar(total, 'modelo');
}

/** "32 etapas · 32 dias no total". */
export function resumoDasEtapasDoModelo(etapas: readonly TemplateStageInput[]): string {
	return `${contar(etapas.length, 'etapa')} · ${contar(totalDeDiasDoModelo(etapas), 'dia')} no total`;
}

/** Números da linha da lista: "10 etapas · 10 d · 0 projetos". */
export function numerosDoModelo(
	modelo: Pick<TemplateRow, 'stage_count' | 'total_duration' | 'usage_count'>
): string {
	return `${contar(modelo.stage_count, 'etapa')} · ${modelo.total_duration} d · ${contar(modelo.usage_count, 'projeto')}`;
}

/** Menor barra da silhueta, em % da altura (3 de 28, como `_silhouette_bars` do backend). */
const BARRA_MINIMA_PCT = 11;

/** Altura de cada barra em % da maior duração. */
export function barrasDaSilhueta(etapas: readonly TemplateStageInput[]): number[] {
	const dias = etapas.map((etapa) => Math.max(1, etapa.duration_days));
	const maior = Math.max(1, ...dias);
	return dias.map((dia) => Math.max(BARRA_MINIMA_PCT, Math.round((dia / maior) * 100)));
}

/** Páginas numa lista só, sem repetir modelo (a lista pode ter andado entre dois pedidos). */
export function juntarModelos(
	atuais: readonly TemplateRow[],
	novos: readonly TemplateRow[]
): TemplateRow[] {
	const vistos = new Set(atuais.map((modelo) => modelo.id));
	return [...atuais, ...novos.filter((modelo) => !vistos.has(modelo.id))];
}
