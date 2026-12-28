import { describe, expect, it } from 'vitest';
import { ApiClientError } from '$lib/api/client';
import type { ProjectDetailPermissions } from '$lib/types/projectDetail';
import type { ProjectStatus } from '$lib/types/entities';
import {
	ROTULOS_DAS_ACOES_DO_PROJETO,
	acoesDoProjeto,
	concluirLiberado,
	confirmacaoDeExcluirProjeto,
	confirmacaoDeReabrirProjeto,
	hrefDoHistorico,
	tomDaRecusaDeConcluir,
	type ProjetoParaAcoes
} from './acoesProjetoMobile';

/** Projeto mínimo: só status e permissões mudam entre os casos. */
function projetoDeTeste(status: ProjectStatus, permissoes: ProjectDetailPermissions): ProjetoParaAcoes {
	return { project: { status }, permissions: permissoes };
}

const LEITOR: ProjectDetailPermissions = { can_edit: false };
const EDITOR: ProjectDetailPermissions = { can_edit: true, can_manage: false };
const GESTOR: ProjectDetailPermissions = { can_edit: true, can_manage: true, can_manage_members: true };

describe('acoesDoProjeto', () => {
	it('leitor vê só Projetos relacionados e Ver histórico', () => {
		expect(acoesDoProjeto(projetoDeTeste('Vigente', LEITOR))).toEqual(['relacionados', 'historico']);
	});

	it('editor de projeto Vigente ganha Editar, Importar modelo e Concluir, mas não Excluir nem Compartilhar', () => {
		expect(acoesDoProjeto(projetoDeTeste('Vigente', EDITOR))).toEqual([
			'editar',
			'importar',
			'relacionados',
			'historico',
			'concluir'
		]);
	});

	it('projeto Finalizado troca Concluir por Reabrir e fica sem Editar nem Importar (só leitura)', () => {
		expect(acoesDoProjeto(projetoDeTeste('Finalizado', EDITOR))).toEqual([
			'relacionados',
			'historico',
			'reabrir'
		]);
	});

	it('status legado (Suspenso, fora do tipo atual) não tem Concluir nem Reabrir, mas edita', () => {
		const suspenso = 'Suspenso' as unknown as ProjectStatus;
		expect(acoesDoProjeto(projetoDeTeste(suspenso, EDITOR))).toEqual(['editar', 'importar', 'relacionados', 'historico']);
	});

	it('gestor vê tudo, com Editar no topo e Excluir por último', () => {
		expect(acoesDoProjeto(projetoDeTeste('Vigente', GESTOR))).toEqual([
			'editar',
			'importar',
			'compartilhar',
			'relacionados',
			'historico',
			'concluir',
			'excluir'
		]);
	});

	it('Compartilhar segue só can_manage_members (convites desligados = sem a linha)', () => {
		const semConvites = { ...GESTOR, can_manage_members: false };
		expect(acoesDoProjeto(projetoDeTeste('Vigente', semConvites))).not.toContain('compartilhar');
	});

	it('chaves ausentes (backend antigo) valem como negadas', () => {
		expect(acoesDoProjeto(projetoDeTeste('Vigente', { can_edit: true }))).toEqual([
			'editar',
			'importar',
			'relacionados',
			'historico',
			'concluir'
		]);
	});
});

describe('concluirLiberado', () => {
	it('acende só com todas as etapas concluídas', () => {
		const derivado = { data_inicio_projeto: null, data_fim_projeto: null, total_workflow_etapas: 3 };
		expect(concluirLiberado({ derived: { ...derivado, todas_etapas_concluidas: true } })).toBe(true);
		expect(concluirLiberado({ derived: { ...derivado, todas_etapas_concluidas: false } })).toBe(false);
	});
});

describe('tomDaRecusaDeConcluir', () => {
	it('403 é erro; validação é alerta', () => {
		expect(tomDaRecusaDeConcluir(new ApiClientError('forbidden', 'Sem permissão', 403))).toBe('danger');
		expect(tomDaRecusaDeConcluir(new ApiClientError('validation', 'Etapas pendentes', 400))).toBe('warning');
		expect(tomDaRecusaDeConcluir(new Error('rede'))).toBe('warning');
	});
});

describe('textos', () => {
	it('rótulos em caixa de frase, com os verbos do desktop', () => {
		expect(ROTULOS_DAS_ACOES_DO_PROJETO.editar).toBe('Editar projeto');
		expect(ROTULOS_DAS_ACOES_DO_PROJETO.importar).toBe('Importar modelo');
		expect(ROTULOS_DAS_ACOES_DO_PROJETO.historico).toBe('Ver histórico');
		expect(ROTULOS_DAS_ACOES_DO_PROJETO.excluir).toBe('Excluir projeto');
	});

	it('link do histórico respeita o base path', () => {
		expect(hrefDoHistorico('/app', 114)).toBe('/app/projetos/114/historico');
	});

	it('confirmação de excluir copia o texto da lista do desktop', () => {
		expect(confirmacaoDeExcluirProjeto('Painel DEGASE')).toEqual({
			titulo: 'Excluir projeto?',
			mensagem:
				'"Painel DEGASE" e todas as suas etapas, tarefas e anexos serão apagados. Esta ação não pode ser desfeita.',
			rotuloConfirmar: 'Excluir projeto',
			rotuloCancelar: 'Cancelar'
		});
	});

	it('confirmação de reabrir copia o texto do detalhe do desktop', () => {
		const pergunta = confirmacaoDeReabrirProjeto('Painel DEGASE');
		expect(pergunta.titulo).toBe('Reabrir projeto finalizado?');
		expect(pergunta.mensagem).toBe(
			'"Painel DEGASE" volta para o status Vigente e a edição de campos e etapas é liberada novamente.'
		);
		expect(pergunta.rotuloConfirmar).toBe('Reabrir projeto');
	});
});
