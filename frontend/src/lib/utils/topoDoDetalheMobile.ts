/**
 * Regras PURAS do topo do detalhe da tarefa e da etapa no celular (proposta
 * "5 + 7 + 6", aprovada em 07/12/2026): o código do cabeçalho ("Tarefa #561",
 * o título do drawer do desktop; "Etapa 3.19", o código da tabela de etapas),
 * o texto do cartão (com ou sem nome derivado), a cor da pílula de situação,
 * a rolagem do "Ler mais"/"Ler menos", as etapas vizinhas das setas ‹ › e os
 * responsáveis da célula da grade. O nome e o chapéu tirados do texto ficam
 * em `mancheteDoTexto`.
 *
 * Exemplo:
 *   codigoDaTarefa(561)                     // → 'Tarefa #561'
 *   codigoDaEtapa(codigoDaEtapaNoProjeto(3, etapas, 3942)) // → 'Etapa 3.19'
 *   corDaPilulaDaEtapa('em_andamento')      // → 'brand' (mesmo vencida)
 *   rolagemAoAlternarTexto({ topoAntes: 80, topoDepois: 80, recolheu: false, margem: 12 }) // → 0
 *   etapasVizinhas([{ id: 1 }, { id: 2 }], 2) // → { anterior: { id: 1 }, proxima: null }
 */

import type { TaskAssignee } from '$lib/types/tasks';
import type { FluxoDaEtapa } from '$lib/utils/etapasMobile';
import { mancheteDoTexto, type MancheteDoTexto } from '$lib/utils/mancheteDoTexto';
import { normalizeStatus, type TaskStatus } from '$lib/utils/taskStatus';

/** Avatares empilhados na célula "Responsáveis" (o resto aparece só nos nomes). */
export const AVATARES_NA_GRADE = 3;

/** "Tarefa #561": o rótulo do topo do drawer de tarefa do desktop. */
export function codigoDaTarefa(id: number): string {
	return `Tarefa #${id}`;
}

/** Campos de uma etapa que a posição na tabela lê. */
export interface EtapaNaTabela {
	id: number;
	ordem: number | null;
}

/**
 * Código "projeto.posição" da etapa, a regra da tabela de etapas do desktop
 * (`StageList.displayNumber`) e do backend (`etapa_position_sort_key`): a
 * posição conta TODAS as etapas do projeto (reuniões e concluídas inclusive),
 * ordenadas por `ordem` (nulo vale 0) e depois por `id`. `null` se a etapa não
 * está na lista.
 *
 * Exemplo: `codigoDaEtapaNoProjeto(3, [{ id: 9, ordem: 1 }, { id: 4, ordem: null }], 9)` → `'3.2'`
 */
export function codigoDaEtapaNoProjeto(
	projetoId: number,
	etapas: readonly EtapaNaTabela[],
	etapaId: number
): string | null {
	const ordenadas = [...etapas].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0) || a.id - b.id);
	const indice = ordenadas.findIndex((etapa) => etapa.id === etapaId);
	return indice < 0 ? null : `${projetoId}.${indice + 1}`;
}

/** "Etapa 3.19": "Etapa" + o código "projeto.posição". Sem código, só "Etapa". */
export function codigoDaEtapa(codigo: string | null | undefined): string {
	const limpo = (codigo ?? '').trim();
	return limpo ? `Etapa ${limpo}` : 'Etapa';
}

/**
 * O texto do cartão do topo. ETAPA (`comNome`): chapéu + nome em negrito +
 * corpo, pela regra de `mancheteDoTexto`. TAREFA (pedido do usuário de
 * 07/12/2026): o texto como foi gravado, inteiro no corpo e num estilo só —
 * sem nome derivado nem chapéu do " | ", com todos os sinais e quebras de
 * linha; só os espaços das pontas saem.
 *
 * Exemplo: `textoDoTopo('Substituir pelo texto: "Olá!"', false)`
 * → `{ chapeu: null, nome: null, corpo: 'Substituir pelo texto: "Olá!"', corte: 'sem_corte' }`
 */
export function textoDoTopo(texto: string | null | undefined, comNome: boolean): MancheteDoTexto {
	if (comNome) return mancheteDoTexto(texto);
	const corpo = (texto ?? '').trim();
	return { chapeu: null, nome: null, corpo, corte: corpo ? 'sem_corte' : 'vazio' };
}

/**
 * Cor da pílula de situação do topo: a família do chip de situação do desktop
 * (fundo 100, borda 200, texto 600 da régua). Só a situação decide; o atraso
 * nunca pinta a pílula (pedido de 07/12/2026): quem avisa é a faixa "Venceu há…".
 */
export type CorDaPilula = 'neutral' | 'brand' | 'warning' | 'attention' | 'success';

/** Tarefa = chip de status do desktop (`statusTone` + `chipClass`, `utils/taskLabels.ts`). */
const COR_DA_TAREFA: Readonly<Record<TaskStatus, CorDaPilula>> = {
	nao_iniciada: 'neutral',
	em_andamento: 'brand',
	para_validacao: 'warning',
	para_ajustes: 'attention',
	finalizada: 'success'
};

/** Etapa = botão de situação da tabela de etapas (`styles/stage-chips.css`: idle, started, done). */
const COR_DA_ETAPA: Readonly<Record<FluxoDaEtapa, CorDaPilula>> = {
	nao_iniciada: 'neutral',
	em_andamento: 'brand',
	concluida: 'success'
};

/** Cor da pílula da tarefa; status desconhecido cai em "Não iniciada", como o rótulo. */
export function corDaPilulaDaTarefa(status: string | null | undefined): CorDaPilula {
	return COR_DA_TAREFA[normalizeStatus(status)];
}

/** Cor da pílula da etapa pelo FLUXO (o que a pílula escreve), nunca pela etapa vencida. */
export function corDaPilulaDaEtapa(fluxo: FluxoDaEtapa): CorDaPilula {
	return COR_DA_ETAPA[fluxo];
}

/** Medidas do "Ler mais"/"Ler menos" do topo: antes e depois de abrir ou recolher o texto. */
export interface AlternanciaDoTexto {
	/** Topo do cartão na tela (px, `getBoundingClientRect().top`) antes do toque. */
	topoAntes: number;
	/** O mesmo topo depois que o texto abriu ou recolheu. */
	topoDepois: number;
	/** `true` quando o toque recolheu o texto ("Ler menos"). */
	recolheu: boolean;
	/** Onde o topo deve parar quando volta à tela (o `scroll-margin-top` do cartão). */
	margem: number;
}

/**
 * Quanto rolar (`window.scrollBy(0, n)`) depois de abrir ou recolher o texto no
 * cartão, para o topo do cartão não pular: volta o topo para onde estava
 * (desfaz o ajuste automático de rolagem do navegador). Ao recolher lendo lá
 * embaixo, com o topo acima da tela, traz o topo de volta até `margem`.
 *
 * Exemplo: `rolagemAoAlternarTexto({ topoAntes: 120, topoDepois: 120, recolheu: false, margem: 12 })` → `0`;
 * recolhendo com o topo em -800 → `topoDepois - 12` (o topo para em 12).
 */
export function rolagemAoAlternarTexto(medidas: AlternanciaDoTexto): number {
	const { topoAntes, topoDepois, recolheu, margem } = medidas;
	if (recolheu && topoAntes < margem) return topoDepois - margem;
	return topoDepois - topoAntes;
}

/** Uma seta ‹ › do pé do topo da etapa: nome acessível ("Etapa 2404.9") e o toque. */
export interface SetaDoTopo {
	rotulo: string;
	aoTocar: () => void;
}

export interface EtapasVizinhas<T> {
	anterior: T | null;
	proxima: T | null;
}

/**
 * A etapa antes e a depois de `etapaId` na lista recebida (as etapas de fluxo,
 * a mesma conta do "10 de 14"). `null` quando a etapa não está na lista
 * (reunião): sem setas.
 */
export function etapasVizinhas<T extends { id: number }>(
	etapas: readonly T[],
	etapaId: number
): EtapasVizinhas<T> | null {
	const indice = etapas.findIndex((etapa) => etapa.id === etapaId);
	if (indice < 0) return null;
	return { anterior: etapas[indice - 1] ?? null, proxima: etapas[indice + 1] ?? null };
}

export interface ResponsaveisDaGrade {
	/** Até `AVATARES_NA_GRADE` pessoas, na ordem recebida. */
	avatares: TaskAssignee[];
	/** Quem passou dos avatares: o "+N" ao lado da pilha (0 = sem "+N"). */
	extras: number;
	/** Todos os nomes, separados por vírgula: o nome acessível da pilha (a tela não os escreve). */
	nomes: string;
}

/**
 * Célula "Responsáveis" da grade da tarefa (meia largura, ajuste de
 * 07/12/2026): só os avatares empilhados, "+N" para o resto, e todos os nomes
 * para o leitor de tela.
 *
 * Exemplo: 5 pessoas → `{ avatares: [3 primeiras], extras: 2, nomes: 'Ana, Bia, …' }`
 */
export function responsaveisDaGrade(responsaveis: readonly TaskAssignee[]): ResponsaveisDaGrade {
	return {
		avatares: responsaveis.slice(0, AVATARES_NA_GRADE),
		extras: Math.max(0, responsaveis.length - AVATARES_NA_GRADE),
		nomes: responsaveis
			.map((pessoa) => pessoa.name.trim())
			.filter(Boolean)
			.join(', ')
	};
}
