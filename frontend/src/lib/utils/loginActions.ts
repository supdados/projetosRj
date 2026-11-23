/**
 * O que a área de ações da tela de login mostra (botão Gov.br, divisor com o
 * toggle "Entrar com usuário e senha" e formulário local) em cada estado.
 *
 * Função pura para a tabela do contrato ficar testada fora do componente:
 *
 * | Estado                         | Gov.br     | Divisor | Formulário |
 * |--------------------------------|------------|---------|------------|
 * | carregando, sem `local=1`      | oculto (área vazia com altura reservada) |
 * | carregando, com `local=1`      | reservado  | não     | sim (na hora) |
 * | pronto, Gov.br desligado       | oculto     | não     | sim        |
 * | pronto, Gov.br ligado          | visível    | sim     | não        |
 * | pronto, ligado + local/toggle  | visível    | não     | sim        |
 * | falhou (erro ou timeout)       | visível    | não     | sim        |
 *
 * Exemplo:
 *   const view = resolveLoginActions({ status: 'pronto', govbrHabilitado: true,
 *     localAberto: false, expandido: false });
 *   // { govbr: 'visivel', divisor: true, formulario: false, reservarAltura: false }
 */

/** Ciclo de `GET /api/login/contexto`. */
export type LoginContextoStatus = 'carregando' | 'pronto' | 'falhou';

/**
 * - `visivel`: botão renderizado;
 * - `reservado`: espaço do botão guardado sem conteúdo (contexto ainda carregando
 *   com o formulário já aberto — evita o formulário saltar quando o botão chegar);
 * - `oculto`: nada.
 */
export type GovbrSlot = 'visivel' | 'reservado' | 'oculto';

export interface LoginActionsInput {
	status: LoginContextoStatus;
	/** `null` enquanto o contexto não chegou (ou se falhou). */
	govbrHabilitado: boolean | null;
	/** `?local=1` na URL (volta de erro do POST, 429, CSRF). */
	localAberto: boolean;
	/** O usuário clicou no toggle "Entrar com usuário e senha". */
	expandido: boolean;
}

export interface LoginActionsView {
	govbr: GovbrSlot;
	/** Divisor com o toggle (só quando o formulário está recolhido). */
	divisor: boolean;
	/** Formulário local renderizado (recolhido = fora do DOM, não só invisível). */
	formulario: boolean;
	/** Área vazia guardando a altura enquanto o contexto carrega. */
	reservarAltura: boolean;
}

const CARREGANDO_VAZIO: LoginActionsView = {
	govbr: 'oculto',
	divisor: false,
	formulario: false,
	reservarAltura: true
};

/** Formulário aberto, com o slot do Gov.br no estado dado. */
function comFormulario(govbr: GovbrSlot): LoginActionsView {
	return { govbr, divisor: false, formulario: true, reservarAltura: false };
}

/**
 * Resolve a visibilidade da área de ações para o estado atual da tela.
 *
 * Exemplo:
 *   resolveLoginActions({ status: 'falhou', govbrHabilitado: null,
 *     localAberto: false, expandido: false }).formulario; // true
 */
export function resolveLoginActions(input: LoginActionsInput): LoginActionsView {
	const pediuFormulario = input.localAberto || input.expandido;
	if (input.status === 'falhou') return comFormulario('visivel');
	if (input.status === 'carregando') {
		return pediuFormulario ? comFormulario('reservado') : CARREGANDO_VAZIO;
	}
	if (input.govbrHabilitado !== true) return comFormulario('oculto');
	if (pediuFormulario) return comFormulario('visivel');
	return { govbr: 'visivel', divisor: true, formulario: false, reservarAltura: false };
}
