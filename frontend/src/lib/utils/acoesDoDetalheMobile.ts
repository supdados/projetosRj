/**
 * "⋯" dos detalhes da ETAPA e da TAREFA no celular: quais ações cada pessoa
 * vê, com os rótulos e as confirmações do desktop.
 *
 * Etapa (tabela de etapas do desktop, `StageRow`): só quem edita o projeto
 * (rank editor e projeto fora de Finalizado) vê alguma ação; reunião Google
 * não entra (no desktop ela se edita e se exclui pelo fluxo de calendário).
 * Excluir vale também para etapa concluída (o botão do desktop só some com a
 * tabela travada); Editar não, porque a etapa concluída trava nome, datas e
 * áreas (`assert_etapa_editavel`).
 *
 * Tarefa (drawer do desktop): Editar descrição com `can_edit` e Excluir com
 * `can_delete` (os dois = autor ou admin, decididos pelo backend). Tarefa
 * ARQUIVADA ganha "Desarquivar tarefa" só para quem o servidor aceita: o
 * autor ou um admin que edite o projeto (`podeDesarquivar`). O botão da gaveta
 * "Tarefas arquivadas" do desktop (`ArchivedTasksDrawer`) segue para todos.
 *
 * Exemplo:
 *   acoesDaEtapa({ done: false, is_google_meeting: false }, true) // → ['editar', 'excluir']
 *   const autor = { can_edit: true, can_edit_project: true, can_delete: true };
 *   acoesDaTarefa(autor)       // → ['editar', 'excluir']
 *   acoesDaTarefa(autor, true) // → ['desarquivar', 'editar', 'excluir']
 */

import { podeDesarquivar } from './permissaoDaTarefa';
import { buscaDaVista, lerVista } from './projetoMobileVista';

export type AcaoDoDetalhe = 'editar' | 'excluir';

/** Ações do "⋯" da tarefa: as do detalhe + desarquivar (só na arquivada). */
export type AcaoDaTarefa = AcaoDoDetalhe | 'desarquivar';

/** Uma linha da folha de ações; `perigo` = texto vermelho (excluir). */
export interface ItemDaFolhaDeAcoes<A extends string> {
	acao: A;
	rotulo: string;
	perigo: boolean;
}

/** Texto de uma confirmação no formato da `ConfirmacaoMobile`. */
export interface TextoDaConfirmacao {
	titulo: string;
	mensagem: string;
	rotuloConfirmar: string;
	rotuloCancelar: string;
}

/** "Editar etapa" não existe no desktop (lá a linha da tabela é o editor). */
export const ROTULOS_DAS_ACOES_DA_ETAPA: Readonly<Record<AcaoDoDetalhe, string>> = {
	editar: 'Editar etapa',
	excluir: 'Excluir etapa'
};

/**
 * Os mesmos da linha da lista de tarefas do desktop (`TaskHubTaskRow`);
 * "Desarquivar tarefa" é o `title` do botão da gaveta de arquivadas.
 */
export const ROTULOS_DAS_ACOES_DA_TAREFA: Readonly<Record<AcaoDaTarefa, string>> = {
	editar: 'Editar descrição',
	desarquivar: 'Desarquivar tarefa',
	excluir: 'Excluir tarefa'
};

/** Avisos do desarquivar da gaveta do desktop (sucesso e falha sem mensagem do servidor). */
export const AVISO_DE_DESARQUIVADA = 'Tarefa desarquivada.';
export const ERRO_AO_DESARQUIVAR = 'Não foi possível desarquivar a tarefa.';

/** Avisos do celular depois de excluir ou editar (o desktop não avisa). */
export const AVISO_DE_ETAPA_EXCLUIDA = 'Etapa excluída';
export const AVISO_DE_TAREFA_EXCLUIDA = 'Tarefa excluída';
export const AVISO_DE_TAREFA_ATUALIZADA = 'Tarefa atualizada';

/** Pergunta do drawer do desktop, partida em título e explicação. */
export const CONFIRMACAO_DE_EXCLUIR_TAREFA: Readonly<TextoDaConfirmacao> = {
	titulo: 'Excluir esta tarefa?',
	mensagem: 'Comentários e anexos serão apagados.',
	rotuloConfirmar: 'Excluir tarefa',
	rotuloCancelar: 'Cancelar'
};

export function acoesDaEtapa(
	etapa: { done: boolean; is_google_meeting: boolean },
	podeEditar: boolean
): AcaoDoDetalhe[] {
	if (!podeEditar || etapa.is_google_meeting) return [];
	return etapa.done ? ['excluir'] : ['editar', 'excluir'];
}

/** Editar com `can_edit`, Excluir com `can_delete` (tarefa e comentário). */
export function acoesPelasPermissoes(permissoes: {
	can_edit: boolean;
	can_delete: boolean;
}): AcaoDoDetalhe[] {
	const acoes: AcaoDoDetalhe[] = [];
	if (permissoes.can_edit) acoes.push('editar');
	if (permissoes.can_delete) acoes.push('excluir');
	return acoes;
}

/** Desarquivar vem primeiro (é o que a arquivada pede); Excluir segue por último. */
export function acoesDaTarefa(
	permissoes: { can_edit: boolean; can_edit_project: boolean; can_delete: boolean },
	arquivada = false
): AcaoDaTarefa[] {
	const acoes = acoesPelasPermissoes(permissoes);
	return arquivada && podeDesarquivar(permissoes) ? ['desarquivar', ...acoes] : acoes;
}

/**
 * Linhas da folha na ordem das ações, com Excluir em vermelho.
 *
 * Exemplo:
 *   itensDaFolha(['editar', 'excluir'], ROTULOS_DAS_ACOES_DA_TAREFA)
 *   // → [{ acao: 'editar', rotulo: 'Editar descrição', perigo: false }, { …, perigo: true }]
 */
export function itensDaFolha<A extends string>(
	acoes: readonly A[],
	rotulos: Readonly<Record<A, string>>
): ItemDaFolhaDeAcoes<A>[] {
	return acoes.map((acao) => ({ acao, rotulo: rotulos[acao], perigo: acao === 'excluir' }));
}

/**
 * Nome da etapa nas confirmações, como o `etapaLabel` do desktop: "114.3 —
 * Nome" (o código da tabela) ou "Etapa 114.3" sem nome.
 */
export function rotuloDaEtapaNaConfirmacao(codigo: string | null, nome: string | null): string {
	const limpo = (nome ?? '').trim();
	if (codigo === null) return limpo || 'Etapa';
	return limpo ? `${codigo} — ${limpo}` : `Etapa ${codigo}`;
}

/**
 * Confirmação de excluir etapa com o texto do desktop (`onDeleteEtapa`):
 * renumeração, tarefas que ficam sem etapa e "não pode ser desfeita".
 *
 * Exemplo:
 *   confirmacaoDeExcluirEtapa('114.3', 'Homologação', 2).mensagem
 *   // → '"114.3 — Homologação" sai do projeto e as etapas seguintes são renumeradas. As 2 …'
 */
export function confirmacaoDeExcluirEtapa(
	codigo: string | null,
	nome: string | null,
	totalDeTarefas: number
): TextoDaConfirmacao {
	const tarefas =
		totalDeTarefas > 0
			? ` As ${totalDeTarefas} tarefa(s) vinculadas não são excluídas, mas ficam sem etapa.`
			: '';
	return {
		titulo: 'Excluir esta etapa?',
		mensagem: `"${rotuloDaEtapaNaConfirmacao(codigo, nome)}" sai do projeto e as etapas seguintes são renumeradas.${tarefas} Esta ação não pode ser desfeita.`,
		rotuloConfirmar: 'Excluir etapa',
		rotuloCancelar: 'Cancelar'
	};
}

/** Para onde a tela vai depois de excluir a etapa aberta. */
export type SaidaDaEtapaExcluida = { tipo: 'voltar' } | { tipo: 'trocar'; busca: string };

/**
 * Depois de excluir, a aba Etapas do projeto. Aberta pela própria aba
 * (`?aba=etapas` e entrada `interno`), o histórico já tem a aba logo atrás:
 * voltar não deixa a etapa morta (nem uma aba repetida) no histórico. Nos
 * outros casos a entrada da etapa é TROCADA pela aba.
 *
 * Exemplo:
 *   saidaDaEtapaExcluida(new URLSearchParams('aba=etapas&etapa=9'), true) // → { tipo: 'voltar' }
 *   saidaDaEtapaExcluida(new URLSearchParams('etapa=9'), true)
 *   // → { tipo: 'trocar', busca: '?aba=etapas' }
 */
export function saidaDaEtapaExcluida(busca: URLSearchParams, interno: boolean): SaidaDaEtapaExcluida {
	const vista = lerVista(busca);
	if (interno && vista.aba === 'etapas' && vista.tarefaId === null) return { tipo: 'voltar' };
	return { tipo: 'trocar', busca: buscaDaVista(busca, { aba: 'etapas', etapaId: null, tarefaId: null }) };
}
