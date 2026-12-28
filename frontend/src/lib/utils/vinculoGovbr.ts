/**
 * Resultado do vínculo gov.br, que volta para Ajustes em `?govbr=<codigo>`.
 *
 * O código vem de uma lista fechada, igual à de `routes/govbr_link.py`
 * (`REFUSAL_CODES` + `vinculado`). Fora dela, nada aparece na tela.
 */

import type { GovbrStatus } from '$lib/api/account';

export const PARAM_VINCULO = 'govbr';

export interface AvisoVinculo {
	tom: 'sucesso' | 'info' | 'erro';
	texto: string;
}

const erro = (texto: string): AvisoVinculo => ({ tom: 'erro', texto });

const AVISOS: Record<string, AvisoVinculo> = {
	vinculado: { tom: 'sucesso', texto: 'Conta gov.br vinculada.' },
	cancelado: { tom: 'info', texto: 'Vínculo cancelado.' },
	pedido_expirado: erro('O pedido expirou. Tente de novo.'),
	pedido_invalido: erro('Não foi possível confirmar o pedido. Tente de novo.'),
	reautenticacao: erro('Não foi possível confirmar sua entrada no gov.br. Tente de novo.'),
	sem_confirmacao: erro('O gov.br não confirmou sua entrada. Procure o administrador.'),
	indisponivel: erro('Acesso gov.br indisponível no momento.'),
	falha: erro('Não foi possível vincular a conta gov.br. Tente de novo.'),
	sem_cpf: erro('O gov.br não informou um CPF válido. Procure o administrador.'),
	cpf_diferente: erro(
		'O CPF da conta gov.br é diferente do cadastrado aqui. Procure o administrador.'
	),
	outra_conta_govbr: erro(
		'Sua conta já está vinculada a outra conta gov.br. Procure o administrador.'
	),
	conta_em_uso: erro('Esta conta gov.br não pode ser vinculada. Procure o administrador.')
};

/**
 * Aviso a mostrar para o código da URL, ou `null`.
 *
 * O sucesso depende do estado real da conta: qualquer um pode mandar um link com
 * `?govbr=vinculado`.
 *
 * Exemplo:
 *   avisoDoVinculo('cancelado', 'nenhum'); // { tom: 'info', texto: 'Vínculo cancelado.' }
 */
export function avisoDoVinculo(codigo: string | null, status: GovbrStatus): AvisoVinculo | null {
	if (codigo === null || !Object.hasOwn(AVISOS, codigo)) return null;
	const aviso = AVISOS[codigo];
	return aviso.tom === 'sucesso' && status !== 'vinculado' ? null : aviso;
}
