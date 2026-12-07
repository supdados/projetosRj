import { describe, expect, it } from 'vitest';
import {
	CONFIRMACAO_DE_EXCLUIR_COMENTARIO,
	ROTULOS_DAS_ACOES_DO_ANEXO,
	ROTULOS_DAS_ACOES_DO_COMENTARIO,
	acoesDoAnexo,
	acoesDoComentario,
	confirmacaoDeExcluirAnexo,
	podeAdicionarAnexo
} from './acoesComentarioAnexoMobile';

describe('acoesDoComentario', () => {
	it('o autor edita e exclui o próprio comentário', () => {
		expect(acoesDoComentario({ can_edit: true, can_delete: true })).toEqual(['editar', 'excluir']);
	});

	it('comentário de outra pessoa: nenhuma ação (o toque não abre folha)', () => {
		expect(acoesDoComentario({ can_edit: false, can_delete: false })).toEqual([]);
	});

	it('cada ação segue a permissão do servidor', () => {
		expect(acoesDoComentario({ can_edit: false, can_delete: true })).toEqual(['excluir']);
	});
});

describe('acoesDoAnexo', () => {
	it('quem edita a tarefa abre e exclui', () => {
		expect(acoesDoAnexo({ can_edit: true })).toEqual(['abrir', 'excluir']);
	});

	it('quem não edita: sem folha (o toque abre o arquivo)', () => {
		expect(acoesDoAnexo({ can_edit: false })).toEqual([]);
	});
});

describe('podeAdicionarAnexo', () => {
	it('quem edita a tarefa vê "Adicionar anexo"', () => {
		expect(podeAdicionarAnexo({ can_edit: true })).toBe(true);
	});

	// Regressão da dúvida 40 (07/12/2026): aparecia para todos no celular.
	it('quem não edita não vê, como no drawer do desktop', () => {
		expect(podeAdicionarAnexo({ can_edit: false })).toBe(false);
	});
});

describe('textos do desktop', () => {
	it('rótulos das ações', () => {
		expect(ROTULOS_DAS_ACOES_DO_COMENTARIO).toEqual({
			editar: 'Editar comentário',
			excluir: 'Excluir comentário'
		});
		expect(ROTULOS_DAS_ACOES_DO_ANEXO.excluir).toBe('Excluir anexo');
	});

	it('confirmação do comentário é só a pergunta', () => {
		expect(CONFIRMACAO_DE_EXCLUIR_COMENTARIO.titulo).toBe('Excluir este comentário?');
		expect(CONFIRMACAO_DE_EXCLUIR_COMENTARIO.mensagem).toBe('');
	});

	it('confirmação do anexo cita o arquivo', () => {
		expect(confirmacaoDeExcluirAnexo('ata.pdf')).toEqual({
			titulo: 'Excluir anexo?',
			mensagem: '"ata.pdf" será removido desta tarefa. Esta ação não pode ser desfeita.',
			rotuloConfirmar: 'Excluir anexo',
			rotuloCancelar: 'Cancelar'
		});
	});
});
