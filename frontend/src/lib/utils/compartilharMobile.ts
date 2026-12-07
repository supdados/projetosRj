/**
 * Regras e textos do Compartilhar do projeto no celular
 * (`projeto-mobile/CompartilharProjetoFolha`), copiados do modal do desktop
 * (`CompartilharProjetoModal`): resumo de quem tem acesso, validade e
 * procedência de cada concessão, ações por status e os recibos de cada ação.
 * As regras de convite comuns aos dois (papéis, períodos, filtro, erros) vêm de
 * `$lib/utils/projectMembers`.
 *
 * Exemplo:
 *   resumoDosAcessos(diretos, herdados) // → '2 pessoas e 1 área com acesso'
 *   acoesDaConcessao({ status: 'expirado' }) // → ['renovar', 'revogar']
 */

import { ApiClientError } from '$lib/api/client';
import type {
	ConvitePapel,
	ProjectMemberDireto,
	ProjectMemberHerdado
} from '$lib/types/projectMembers';
import {
	CONVITE_PERIODO_PADRAO_DIAS,
	contarAreasHerdadas,
	conviteErrorMessage,
	convitePapelLabel
} from '$lib/utils/projectMembers';
import { plural } from '$lib/utils/colecaoCapa';
import { formatIsoDateBR } from '$lib/utils/dateFormat';
import { RETICENCIAS_DO_CAMINHO, textoDoCaminhoCurto } from '$lib/utils/orgaoTree';

/** Telas da folha: convidar (início), a lista de concessões e uma concessão. */
export type TelaDoCompartilhar = 'convite' | 'acessos' | 'concessao';

/** Ações de uma concessão (o menu "⋯" da linha no desktop). */
export type AcaoDaConcessao = 'revogar' | 'renovar' | 'reativar';

/** Rótulos das ações de uma concessão (os do menu do desktop). */
export const ROTULOS_DAS_ACOES_DA_CONCESSAO: Readonly<Record<AcaoDaConcessao, string>> = {
	revogar: 'Revogar acesso',
	renovar: `Renovar por ${CONVITE_PERIODO_PADRAO_DIAS} dias`,
	reativar: 'Reativar convite'
};

/** Falha de cada ação (o texto padrão do desktop quando a API não diz nada). */
const FALHAS_DAS_ACOES: Readonly<Record<AcaoDaConcessao, string>> = {
	revogar: 'Falha ao revogar o convite.',
	renovar: 'Falha ao renovar o convite.',
	reativar: 'Falha ao reativar o convite.'
};

/**
 * Resumo do rodapé do convite: só conta quem entra HOJE (expirado e revogado
 * não abrem porta) e as áreas distintas de quem herda o acesso.
 *
 * Exemplo: 2 diretos ativos e 1 área herdada → '2 pessoas e 1 área com acesso'.
 */
export function resumoDosAcessos(
	diretos: readonly Pick<ProjectMemberDireto, 'status'>[],
	herdados: ProjectMemberHerdado[]
): string {
	const pessoas = diretos.filter((membro) => membro.status === 'ativo').length;
	const areas = contarAreasHerdadas(herdados);
	if (pessoas === 0 && areas === 0) return 'Ninguém com acesso ainda';
	if (pessoas === 0) return `${plural(areas, 'área')} com acesso`;
	if (areas === 0) return `${plural(pessoas, 'pessoa')} com acesso`;
	return `${plural(pessoas, 'pessoa')} e ${plural(areas, 'área')} com acesso`;
}

/** "3 concessões" / "1 concessão": a contagem da tela "Gerenciar acesso". */
export function contagemDeConcessoes(total: number): string {
	return plural(total, 'concessão', 'concessões');
}

/** Validade da concessão: "Até 05/01/2027", "Expirou em …", "Sem expiração", "Revogado". */
export function validadeDaConcessao(
	membro: Pick<ProjectMemberDireto, 'status' | 'expires_at'>
): string {
	if (membro.status === 'revogado') return 'Revogado';
	if (!membro.expires_at) return 'Sem expiração';
	if (membro.status === 'expirado') return `Expirou em ${formatIsoDateBR(membro.expires_at)}`;
	return `Até ${formatIsoDateBR(membro.expires_at)}`;
}

/** "SUPIM · convidado por Ana" (sem órgão: "Sem órgão"). */
export function procedenciaDaConcessao(
	membro: Pick<ProjectMemberDireto, 'user_orgao_sigla' | 'granted_by_name'>
): string {
	const partes = [membro.user_orgao_sigla ?? 'Sem órgão'];
	if (membro.granted_by_name) partes.push(`convidado por ${membro.granted_by_name}`);
	return partes.join(' · ');
}

/** Ações que o status permite, na ordem do menu do desktop. */
export function acoesDaConcessao(membro: Pick<ProjectMemberDireto, 'status'>): AcaoDaConcessao[] {
	if (membro.status === 'revogado') return ['reativar'];
	if (membro.status === 'expirado') return ['renovar', 'revogar'];
	return ['revogar'];
}

/** Recibo de cada ação que deu certo (o texto que o desktop mostra no rodapé). */
export function reciboDaAcao(acao: AcaoDaConcessao, nome: string): string {
	if (acao === 'renovar') return `Convite de ${nome} renovado por ${CONVITE_PERIODO_PADRAO_DIAS} dias.`;
	if (acao === 'reativar') return `${nome} reativado(a) no projeto.`;
	return `Acesso de ${nome} revogado.`;
}

/** Texto padrão da falha de cada ação. */
export function falhaDaAcao(acao: AcaoDaConcessao): string {
	return FALHAS_DAS_ACOES[acao];
}

/** Recibo do convite de UMA pessoa: "Ana agora tem acesso como Leitor." */
export function reciboDoConvite(nome: string, papel: ConvitePapel): string {
	return `${nome} agora tem acesso como ${convitePapelLabel(papel)}.`;
}

/** Pergunta antes de revogar (revogar tira o acesso na hora). */
export function confirmacaoDeRevogar(nome: string): {
	titulo: string;
	mensagem: string;
	rotuloConfirmar: string;
	rotuloCancelar: string;
} {
	return {
		titulo: `Revogar o acesso de ${nome}?`,
		mensagem: `${nome} perde o acesso a este projeto imediatamente. Dá para reativar o convite depois, se precisar.`,
		rotuloConfirmar: 'Revogar acesso',
		rotuloCancelar: 'Cancelar'
	};
}

/**
 * Caminho curto de uma área na busca do convite, no formato da folha "Área"
 * do celular: os 2 ancestrais mais próximos, com "…" quando há mais. Recebe o
 * caminho completo de `flattenTreeWithPath` ("SETD › SUBEDD › SUPIM").
 *
 * Exemplo: caminhoCurtoDoCaminho('A › B › C') // → 'em … › B › C'
 */
export function caminhoCurtoDoCaminho(caminho: string, max = 2): string | null {
	const partes = caminho
		.split(' › ')
		.map((parte) => parte.trim())
		.filter(Boolean);
	const proximos = partes.slice(Math.max(partes.length - max, 0));
	const segmentos = partes.length > max ? [RETICENCIAS_DO_CAMINHO, ...proximos] : proximos;
	return textoDoCaminhoCurto(segmentos);
}

/**
 * Texto de uma falha das rotas de membro, como no modal do desktop: erro da API
 * vira a mensagem fixa do contrato anti-enumeração (`conviteErrorMessage`);
 * outro erro, a própria mensagem; sem mensagem, `padrao`.
 *
 * Exemplo: mensagemDaFalhaDoConvite(new ApiClientError('forbidden', 'x', 403), 'Falhou.')
 *   // → 'Você não pode gerenciar os membros deste projeto.'
 */
export function mensagemDaFalhaDoConvite(falha: unknown, padrao: string): string {
	if (falha instanceof ApiClientError) return conviteErrorMessage(falha.status, falha.code);
	if (falha instanceof Error && falha.message.trim()) return falha.message;
	return padrao;
}
