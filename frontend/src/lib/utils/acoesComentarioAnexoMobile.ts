/**
 * Ações nos comentários e anexos do detalhe da tarefa no celular, com as
 * permissões e os textos do drawer do desktop (`InlineCommentsTree` e
 * `AttachmentsPanel`).
 *
 * - Comentário: Editar com `can_edit` e Excluir com `can_delete`, decididos
 *   pelo backend em cada comentário (só o autor mexe no próprio).
 * - Anexo: Excluir só para quem edita a tarefa (`permissions.can_edit` =
 *   autor ou admin, o mesmo `canManage` do desktop). Para os outros o anexo
 *   não tem folha: o toque abre o arquivo, como sempre.
 * - "Adicionar anexo": a mesma trava (`canManage` do `AttachmentsPanel`
 *   esconde a área de envio de quem não edita a tarefa).
 *
 * Exemplo:
 *   acoesDoComentario({ can_edit: true, can_delete: true }) // → ['editar', 'excluir']
 *   acoesDoAnexo({ can_edit: false })                       // → []
 *   podeAdicionarAnexo({ can_edit: false })                 // → false
 */

import { acoesPelasPermissoes, type AcaoDoDetalhe, type TextoDaConfirmacao } from './acoesDoDetalheMobile';

export type AcaoDoAnexo = 'abrir' | 'excluir';

/** Os mesmos `aria-label` dos ícones do desktop. */
export const ROTULOS_DAS_ACOES_DO_COMENTARIO: Readonly<Record<AcaoDoDetalhe, string>> = {
	editar: 'Editar comentário',
	excluir: 'Excluir comentário'
};

/** "Abrir em nova aba" é o botão do preview do anexo no desktop. */
export const ROTULOS_DAS_ACOES_DO_ANEXO: Readonly<Record<AcaoDoAnexo, string>> = {
	abrir: 'Abrir em nova aba',
	excluir: 'Excluir anexo'
};

/** Mini-confirm do desktop: só a pergunta, sem explicação. */
export const CONFIRMACAO_DE_EXCLUIR_COMENTARIO: Readonly<TextoDaConfirmacao> = {
	titulo: 'Excluir este comentário?',
	mensagem: '',
	rotuloConfirmar: 'Excluir comentário',
	rotuloCancelar: 'Cancelar'
};

export function acoesDoComentario(comentario: { can_edit: boolean; can_delete: boolean }): AcaoDoDetalhe[] {
	return acoesPelasPermissoes(comentario);
}

/** Com a exclusão permitida, o toque abre a folha (Abrir + Excluir); sem ela, nada. */
export function acoesDoAnexo(permissoes: { can_edit: boolean }): AcaoDoAnexo[] {
	return permissoes.can_edit ? ['abrir', 'excluir'] : [];
}

/**
 * "Adicionar anexo" do detalhe da tarefa: só para quem edita a tarefa, como a
 * área de envio do drawer do desktop (`AttachmentsPanel`, `canManage`).
 *
 * Exemplo:
 *   podeAdicionarAnexo({ can_edit: true }) // → true
 */
export function podeAdicionarAnexo(permissoes: { can_edit: boolean }): boolean {
	return permissoes.can_edit;
}

/**
 * Confirmação de excluir anexo com o texto do desktop.
 *
 * Exemplo:
 *   confirmacaoDeExcluirAnexo('ata.pdf').mensagem
 *   // → '"ata.pdf" será removido desta tarefa. Esta ação não pode ser desfeita.'
 */
export function confirmacaoDeExcluirAnexo(nomeDoArquivo: string): TextoDaConfirmacao {
	return {
		titulo: 'Excluir anexo?',
		mensagem: `"${nomeDoArquivo}" será removido desta tarefa. Esta ação não pode ser desfeita.`,
		rotuloConfirmar: 'Excluir anexo',
		rotuloCancelar: 'Cancelar'
	};
}
