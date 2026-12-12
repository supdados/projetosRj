/**
 * Arquivar tarefas finalizadas no celular: as regras e os textos do card
 * "Arquivar concluídas" do desktop (`ArchiveFinalizadasDialog`, commit
 * 12b774f), sobre a mesma consulta e o mesmo lote de `taskArchive`.
 *
 * O celular oferece a ação junto das finalizadas, com o rótulo do botão da
 * etapa do desktop (`ROTULO_DA_ENTRADA`):
 * - página Tarefas: título do grupo "Concluídas N" (no desktop, o
 *   "Arquivar finalizados" da lista);
 * - aba Tarefas do projeto: título do grupo "Concluídas N" (no desktop, o
 *   ícone do cabeçalho do projeto na lista de Tarefas);
 * - detalhe da etapa: título "Tarefas N" (no desktop, o botão do drawer
 *   "Tarefas da etapa").
 * Os filtros do celular rodam no aparelho, então o escopo vai sempre pelos IDs
 * que a tela mostra (`task_ids`), como o grupo de projeto e a etapa do
 * desktop; o servidor revalida a situação e a permissão de cada um.
 *
 * Exemplo:
 *   const ids = idsParaArquivar(grupos.concluidas);
 *   const review = await startArchiveReview(escopoDoProjeto(114, ids));
 *   tituloDoArquivamento(review.candidatas.length); // → 'Arquivar 3 tarefas concluídas?'
 */

import { ApiClientError } from '$lib/api/client';
import type { ArchiveCandidate, ArchiveFinalizadasInput } from '$lib/types/tasks';
import { finalizadaIds, tarefasLabel } from './taskArchive';

/** Tela do celular que pediu o arquivamento (cada uma tem o aviso do desktop). */
export type OrigemDoArquivamento = 'pagina' | 'projeto' | 'etapa';

/** Aviso de "nada a arquivar" no formato do `flash` (título + descrição opcional). */
export interface AvisoSemCandidatas {
	titulo: string;
	descricao?: string;
}

/** Entrada da tela: liga a ação do título e a apaga enquanto a consulta anda. */
export interface EntradaDoArquivamento {
	consultando: boolean;
	onAcionar: () => void;
}

/** Botão do drawer "Tarefas da etapa" do desktop. */
export const ROTULO_DA_ENTRADA = 'Arquivar concluídas';

/**
 * Consulta sem nenhuma tarefa que a pessoa possa arquivar: o texto de cada
 * porta do desktop (banner da lista, banner do grupo de projeto, toast da etapa).
 */
export const AVISO_SEM_CANDIDATAS: Readonly<Record<OrigemDoArquivamento, AvisoSemCandidatas>> = {
	pagina: { titulo: 'Nenhuma tarefa finalizada para arquivar nos filtros atuais.' },
	projeto: { titulo: 'Nenhuma tarefa concluída deste projeto que você possa arquivar.' },
	etapa: {
		titulo: 'Nenhuma tarefa concluída que você possa arquivar.',
		descricao: 'Só o autor da tarefa ou um administrador pode arquivá-la.'
	}
};

export const ERRO_AO_CONSULTAR = 'Erro ao consultar as tarefas.';
export const ERRO_AO_ARQUIVAR = 'Erro ao arquivar tarefas.';

/** Ação de texto do título do grupo ou da seção (forma de `AcaoNoTitulo`, do kit). */
export interface AcaoDeArquivar {
	rotulo: string;
	aoTocar: () => void;
	desativada: boolean;
	abreDialogo: boolean;
}

/**
 * "Arquivar concluídas" à direita do título, apagada enquanto a consulta anda
 * (o desktop desabilita o botão do mesmo jeito).
 *
 * Exemplo: `acaoDeArquivar({ consultando: false, onAcionar: abrir }).rotulo` → `'Arquivar concluídas'`
 */
export function acaoDeArquivar(entrada: EntradaDoArquivamento): AcaoDeArquivar {
	return {
		rotulo: ROTULO_DA_ENTRADA,
		aoTocar: entrada.onAcionar,
		desativada: entrada.consultando,
		abreDialogo: true
	};
}

/**
 * IDs das finalizadas que ainda não foram arquivadas (com "Mostrar
 * arquivadas" ligado, as arquivadas também moram em "Concluídas").
 *
 * Exemplo: `idsParaArquivar([{ id: 1, status: 'finalizada', is_archived: true }])` → `[]`
 */
export function idsParaArquivar(
	tarefas: readonly { id: number; status: string; is_archived?: boolean }[]
): number[] {
	return finalizadaIds(tarefas.filter((tarefa) => !tarefa.is_archived));
}

/**
 * Escopo da página Tarefas: a área do app (o mesmo `?orgao=` da lista) e os
 * IDs visíveis. Sem área, o servidor usa o acesso da pessoa.
 *
 * Exemplo: `escopoDaPagina(7, [3, 4])` → `{ orgao: '7', task_ids: [3, 4] }`
 */
export function escopoDaPagina(area: number | null, ids: readonly number[]): ArchiveFinalizadasInput {
	return { orgao: area === null ? undefined : String(area), task_ids: [...ids] };
}

/**
 * Escopo do projeto (aba Tarefas e etapa): o projeto e os IDs visíveis, como
 * o desktop (`{ project, task_ids }`).
 *
 * Exemplo: `escopoDoProjeto(114, [3])` → `{ project: '114', task_ids: [3] }`
 */
export function escopoDoProjeto(projetoId: number, ids: readonly number[]): ArchiveFinalizadasInput {
	return { project: String(projetoId), task_ids: [...ids] };
}

/** Título do card do desktop: "Arquivar 1 tarefa concluída?" / "Arquivar 3 tarefas concluídas?". */
export function tituloDoArquivamento(selecionadas: number): string {
	return `Arquivar ${tarefasLabel(selecionadas)} ${selecionadas === 1 ? 'concluída' : 'concluídas'}?`;
}

/** Barra da revisão do desktop: "2 de 3 selecionadas". */
export function resumoDaSelecao(selecionadas: number, total: number): string {
	return `${selecionadas} de ${total} selecionadas`;
}

/** Alterna a lista inteira, com o rótulo do desktop. */
export function rotuloDeTodas(todasMarcadas: boolean): string {
	return todasMarcadas ? 'Desmarcar todas' : 'Selecionar todas';
}

/** Abre e fecha a lista da revisão, com o rótulo do desktop. */
export function rotuloDeRevisar(aberta: boolean): string {
	return aberta ? 'Ocultar' : 'Revisar';
}

/** Botão de confirmar, com o rótulo do desktop durante o lote. */
export function rotuloDeArquivar(arquivando: boolean): string {
	return arquivando ? 'Arquivando…' : 'Arquivar';
}

/**
 * As marcadas: o card nasce com tudo marcado e guarda só as DESMARCADAS
 * (como o desktop), sem copiar a lista recebida.
 */
export function selecionadasDaRevisao(
	candidatas: readonly ArchiveCandidate[],
	desmarcadas: readonly number[]
): ArchiveCandidate[] {
	return candidatas.filter((candidata) => !desmarcadas.includes(candidata.id));
}

/** Marca ou desmarca uma tarefa da revisão. */
export function alternarDesmarcada(desmarcadas: readonly number[], id: number): number[] {
	return desmarcadas.includes(id) ? desmarcadas.filter((outro) => outro !== id) : [...desmarcadas, id];
}

/** "Desmarcar todas" desmarca tudo; "Selecionar todas" marca tudo de novo. */
export function desmarcadasAoAlternarTodas(
	candidatas: readonly ArchiveCandidate[],
	desmarcadas: readonly number[]
): number[] {
	return desmarcadas.length === 0 ? candidatas.map((candidata) => candidata.id) : [];
}

/** Lote de vários projetos (página Tarefas): a linha diz de qual projeto é. */
export function mostraProjetoNaRevisao(candidatas: readonly ArchiveCandidate[]): boolean {
	return new Set(candidatas.map((candidata) => candidata.project_titulo)).size > 1;
}

/** Projeto da linha da revisão, com a reserva do desktop. */
export function projetoDaCandidata(candidata: ArchiveCandidate): string {
	return candidata.project_titulo ?? 'Sem projeto';
}

/**
 * Regra de erro do desktop: a mensagem do servidor quando ele respondeu;
 * senão (rede caiu), o texto fixo da tela.
 *
 * Exemplo: `mensagemDaApi(new TypeError('Load failed'), ERRO_AO_ARQUIVAR)` → `'Erro ao arquivar tarefas.'`
 */
export function mensagemDaApi(falha: unknown, padrao: string): string {
	return falha instanceof ApiClientError ? falha.message : padrao;
}
