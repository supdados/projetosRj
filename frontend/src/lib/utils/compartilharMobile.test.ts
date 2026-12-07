import { describe, expect, it } from 'vitest';
import { ApiClientError } from '$lib/api/client';
import type { ProjectMemberHerdado } from '$lib/types/projectMembers';
import {
	ROTULOS_DAS_ACOES_DA_CONCESSAO,
	acoesDaConcessao,
	caminhoCurtoDoCaminho,
	confirmacaoDeRevogar,
	contagemDeConcessoes,
	falhaDaAcao,
	mensagemDaFalhaDoConvite,
	procedenciaDaConcessao,
	reciboDaAcao,
	reciboDoConvite,
	resumoDosAcessos,
	validadeDaConcessao
} from './compartilharMobile';

/** Herdado mínimo: só a área conta para o resumo. */
function herdadoDaArea(orgaoId: number, userId: number): ProjectMemberHerdado {
	return {
		user_id: userId,
		user_name: `Pessoa ${userId}`,
		user_username: `p${userId}`,
		papel: 'editor',
		orgao_id: orgaoId,
		orgao_sigla: null,
		orgao_nome: null
	};
}

describe('resumoDosAcessos', () => {
	it('ninguém', () => {
		expect(resumoDosAcessos([], [])).toBe('Ninguém com acesso ainda');
	});

	it('conta só convites ativos (expirado e revogado não entram)', () => {
		const diretos = [{ status: 'ativo' as const }, { status: 'expirado' as const }, { status: 'revogado' as const }];
		expect(resumoDosAcessos(diretos, [])).toBe('1 pessoa com acesso');
	});

	it('só áreas herdadas, contadas sem repetir', () => {
		expect(resumoDosAcessos([], [herdadoDaArea(7, 1), herdadoDaArea(7, 2)])).toBe('1 área com acesso');
	});

	it('pessoas e áreas juntas', () => {
		const diretos = [{ status: 'ativo' as const }, { status: 'ativo' as const }];
		const herdados = [herdadoDaArea(7, 1), herdadoDaArea(9, 2)];
		expect(resumoDosAcessos(diretos, herdados)).toBe('2 pessoas e 2 áreas com acesso');
	});
});

describe('concessão', () => {
	it('contagem no singular e no plural', () => {
		expect(contagemDeConcessoes(1)).toBe('1 concessão');
		expect(contagemDeConcessoes(4)).toBe('4 concessões');
	});

	it('validade por status', () => {
		expect(validadeDaConcessao({ status: 'revogado', expires_at: '2027-01-05' })).toBe('Revogado');
		expect(validadeDaConcessao({ status: 'ativo', expires_at: null })).toBe('Sem expiração');
		expect(validadeDaConcessao({ status: 'expirado', expires_at: '2026-11-30' })).toBe('Expirou em 30/11/2026');
		expect(validadeDaConcessao({ status: 'ativo', expires_at: '2027-01-05T00:00:00' })).toBe('Até 05/01/2027');
	});

	it('procedência com e sem órgão e quem convidou', () => {
		expect(procedenciaDaConcessao({ user_orgao_sigla: 'SUPIM', granted_by_name: 'Ana Lima' })).toBe(
			'SUPIM · convidado por Ana Lima'
		);
		expect(procedenciaDaConcessao({ user_orgao_sigla: null, granted_by_name: null })).toBe('Sem órgão');
	});

	it('ações por status, na ordem do desktop', () => {
		expect(acoesDaConcessao({ status: 'ativo' })).toEqual(['revogar']);
		expect(acoesDaConcessao({ status: 'expirado' })).toEqual(['renovar', 'revogar']);
		expect(acoesDaConcessao({ status: 'revogado' })).toEqual(['reativar']);
	});

	it('rótulos, recibos e falhas copiam o desktop', () => {
		expect(ROTULOS_DAS_ACOES_DA_CONCESSAO.renovar).toBe('Renovar por 30 dias');
		expect(reciboDaAcao('renovar', 'Ana')).toBe('Convite de Ana renovado por 30 dias.');
		expect(reciboDaAcao('reativar', 'Ana')).toBe('Ana reativado(a) no projeto.');
		expect(reciboDaAcao('revogar', 'Ana')).toBe('Acesso de Ana revogado.');
		expect(falhaDaAcao('revogar')).toBe('Falha ao revogar o convite.');
		expect(reciboDoConvite('Ana', 'editor')).toBe('Ana agora tem acesso como Editor.');
	});

	it('pergunta de revogar cita a pessoa', () => {
		const pergunta = confirmacaoDeRevogar('Ana');
		expect(pergunta.titulo).toBe('Revogar o acesso de Ana?');
		expect(pergunta.rotuloConfirmar).toBe('Revogar acesso');
		expect(pergunta.rotuloCancelar).toBe('Cancelar');
	});
});

describe('caminhoCurtoDoCaminho', () => {
	it('raiz sem caminho some', () => {
		expect(caminhoCurtoDoCaminho('')).toBeNull();
	});

	it('até 2 ancestrais vão inteiros', () => {
		expect(caminhoCurtoDoCaminho('SETD › SUBEDD')).toBe('em SETD › SUBEDD');
	});

	it('mais de 2 ganham reticências no começo', () => {
		expect(caminhoCurtoDoCaminho('SETD › GABSEC › SUBEDD')).toBe('em … › GABSEC › SUBEDD');
	});
});

describe('mensagemDaFalhaDoConvite', () => {
	it('erro da API vira a mensagem fixa do contrato', () => {
		expect(mensagemDaFalhaDoConvite(new ApiClientError('forbidden', 'qualquer', 403), 'Falhou.')).toBe(
			'Você não pode gerenciar os membros deste projeto.'
		);
		expect(mensagemDaFalhaDoConvite(new ApiClientError('validation', 'qualquer', 400), 'Falhou.')).toBe(
			'Dados do convite inválidos.'
		);
	});

	it('outro erro usa a própria mensagem; sem ela, o padrão', () => {
		expect(mensagemDaFalhaDoConvite(new Error('Sem rede'), 'Falhou.')).toBe('Sem rede');
		expect(mensagemDaFalhaDoConvite('x', 'Falhou.')).toBe('Falhou.');
	});
});
