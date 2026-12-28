/**
 * Ações do "⋯" do detalhe do projeto no celular (`projeto-mobile/ProjetoAcoesFolha`):
 * quais linhas a pessoa vê e os textos das confirmações, com a MESMA regra e os
 * MESMOS textos do desktop.
 *
 * Onde mora cada ação no desktop e quem a vê:
 * - Editar projeto: no desktop cada campo do detalhe se edita no lugar (e a
 *   lista de projetos tem o lápis "Editar projeto"); só com `can_edit` e fora
 *   de Finalizado (`fieldsLocked`). No celular os campos se editam juntos numa
 *   folha (`EditarProjetoFolha`).
 * - Importar modelo: botão do cabeçalho da seção Etapas do desktop, para quem cria
 *   etapas (a mesma regra do Editar). No celular mora aqui e, no projeto sem
 *   etapas, também no vazio da aba Etapas.
 * - Compartilhar: botão do `ProjectHeader`, só com `permissions.can_manage_members`
 *   (o servidor já embute a flag de convites e o papel gestor por área).
 * - Projetos relacionados e Ver histórico: botões do divisor "Detalhes do Projeto",
 *   para todo mundo que abre o projeto (vincular exige `can_edit`, decidido na folha).
 * - Concluir projeto: `can_edit` + status Vigente; só liberado com todas as etapas
 *   concluídas. Reabrir projeto: `can_edit` + status Finalizado.
 * - Excluir projeto: no desktop fica na LISTA de projetos; o backend só aceita
 *   gestor (`DELETE /api/projetos/<id>` → `require_project_rank(PAPEL_GESTOR)`),
 *   que o detalhe expõe como `permissions.can_manage`.
 *
 * Exemplo:
 *   acoesDoProjeto({ project: { status: 'Vigente' }, permissions: { can_edit: true } })
 *   // → ['editar', 'importar', 'relacionados', 'historico', 'concluir']
 */

import { ApiClientError } from '$lib/api/client';
import { projetoEditavel } from '$lib/utils/permissaoDoProjetoMobile';
import type { ProjectDetailData } from '$lib/types/projectDetail';

export type AcaoDoProjeto =
	| 'editar'
	| 'importar'
	| 'compartilhar'
	| 'relacionados'
	| 'historico'
	| 'concluir'
	| 'reabrir'
	| 'excluir';

/** O que as regras leem do detalhe (só o necessário, para testar sem o payload todo). */
export interface ProjetoParaAcoes {
	project: Pick<ProjectDetailData['project'], 'status'>;
	permissions: ProjectDetailData['permissions'];
}

/** Pergunta de confirmação no formato da `ConfirmacaoMobile`. */
export interface ConfirmacaoDoProjeto {
	titulo: string;
	mensagem: string;
	rotuloConfirmar: string;
	rotuloCancelar: string;
}

/**
 * Rótulos das linhas da folha. Textos do desktop em caixa de frase (o desktop
 * escreve "Projetos Relacionados", "Ver Histórico", "Concluir Projeto" e
 * "Reabrir Projeto" nos botões; "Reabrir projeto" e "Excluir projeto" nas
 * confirmações).
 */
export const ROTULOS_DAS_ACOES_DO_PROJETO: Readonly<Record<AcaoDoProjeto, string>> = {
	editar: 'Editar projeto',
	importar: 'Importar modelo',
	compartilhar: 'Compartilhar',
	relacionados: 'Projetos relacionados',
	historico: 'Ver histórico',
	concluir: 'Concluir projeto',
	reabrir: 'Reabrir projeto',
	excluir: 'Excluir projeto'
};

/** Rótulo do Concluir enquanto o pedido está no ar (o do botão do desktop). */
export const ROTULO_CONCLUINDO = 'Concluindo...';

/** Por que o Concluir está apagado (o `title` do botão desativado no desktop). */
export const NOTA_DE_CONCLUIR_BLOQUEADO = 'Todas as etapas devem estar iniciadas e concluídas';

/** Concluir/Reabrir: quem edita, conforme o status (Suspenso não tem nenhum dos dois). */
function acaoDeStatus(dados: ProjetoParaAcoes): AcaoDoProjeto | null {
	if (!dados.permissions.can_edit) return null;
	if (dados.project.status === 'Vigente') return 'concluir';
	if (dados.project.status === 'Finalizado') return 'reabrir';
	return null;
}

/**
 * Linhas da folha do "⋯", na ordem: Editar projeto, Importar modelo,
 * Compartilhar, Projetos relacionados, Ver histórico, Concluir/Reabrir e, por
 * último, Excluir (a única destrutiva).
 *
 * Exemplo:
 *   acoesDoProjeto({ project: { status: 'Finalizado' },
 *     permissions: { can_edit: true, can_manage: true, can_manage_members: true } })
 *   // → ['compartilhar', 'relacionados', 'historico', 'reabrir', 'excluir']  (Finalizado: sem Editar nem Importar)
 */
export function acoesDoProjeto(dados: ProjetoParaAcoes): AcaoDoProjeto[] {
	const acoes: AcaoDoProjeto[] = [];
	if (projetoEditavel(dados)) acoes.push('editar', 'importar');
	if (dados.permissions.can_manage_members) acoes.push('compartilhar');
	acoes.push('relacionados', 'historico');
	const status = acaoDeStatus(dados);
	if (status) acoes.push(status);
	if (dados.permissions.can_manage) acoes.push('excluir');
	return acoes;
}

/** Concluir só acende com todas as etapas concluídas (mesma conta do desktop). */
export function concluirLiberado(dados: Pick<ProjectDetailData, 'derived'>): boolean {
	return dados.derived.todas_etapas_concluidas;
}

/**
 * Tom do aviso quando o backend recusa o Concluir, como no desktop: falta de
 * permissão (403) é erro; etapa pendente ou status errado (400) é alerta.
 */
export function tomDaRecusaDeConcluir(falha: unknown): 'danger' | 'warning' {
	return falha instanceof ApiClientError && falha.code === 'forbidden' ? 'danger' : 'warning';
}

/** Link da linha "Ver histórico": a página do histórico do projeto. */
export function hrefDoHistorico(base: string, projetoId: number): string {
	return `${base}/projetos/${projetoId}/historico`;
}

/** Confirmação de excluir: os textos do `requestDelete` da lista do desktop. */
export function confirmacaoDeExcluirProjeto(titulo: string): ConfirmacaoDoProjeto {
	return {
		titulo: 'Excluir projeto?',
		mensagem: `"${titulo}" e todas as suas etapas, tarefas e anexos serão apagados. Esta ação não pode ser desfeita.`,
		rotuloConfirmar: 'Excluir projeto',
		rotuloCancelar: 'Cancelar'
	};
}

/** Confirmação de reabrir: os textos do `onReopenProject` do detalhe do desktop. */
export function confirmacaoDeReabrirProjeto(titulo: string): ConfirmacaoDoProjeto {
	return {
		titulo: 'Reabrir projeto finalizado?',
		mensagem: `"${titulo}" volta para o status Vigente e a edição de campos e etapas é liberada novamente.`,
		rotuloConfirmar: 'Reabrir projeto',
		rotuloCancelar: 'Cancelar'
	};
}
