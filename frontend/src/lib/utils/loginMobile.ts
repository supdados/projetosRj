/**
 * O que a tela de login do CELULAR (até 767px) mostra em cada estado: botão
 * Gov.br, acesso por usuário e senha (link discreto ou botão principal) e se a
 * folha do formulário abre sozinha.
 *
 * No celular o formulário vive numa folha (bottom sheet), não no painel; por
 * isso a tabela é outra que a do desktop (`resolveLoginActions`):
 *
 * | Estado                    | Gov.br    | Usuário e senha | Folha abre sozinha |
 * |---------------------------|-----------|-----------------|--------------------|
 * | carregando                | reservado | reservado       | só com `local=1`   |
 * | pronto, Gov.br desligado  | oculto    | botão principal | sim                |
 * | pronto, Gov.br ligado     | visível   | link discreto   | só com `local=1`   |
 * | falhou (erro ou timeout)  | visível   | link discreto   | só com `local=1`   |
 *
 * Na falha a folha NÃO abre sozinha (o desktop abre o formulário): o link já
 * oferece o acesso local a um toque, e a folha cobrindo a tela por um erro
 * passageiro de rede só atrapalharia quem entra pelo Gov.br.
 *
 * Exemplo:
 *   const view = resolveLoginMobile({ status: 'pronto', govbrHabilitado: true, localAberto: false });
 *   // { govbr: 'visivel', acessoLocal: 'link', folhaAutomatica: false }
 */
import type { GovbrSlot, LoginContextoStatus } from './loginActions';

/**
 * - `link`: "Entrar com usuário e senha" discreto, abaixo do Gov.br;
 * - `botao`: a mesma ação como botão principal (Gov.br desligado, é a única);
 * - `reservado`: espaço do link guardado enquanto o contexto carrega.
 */
export type AcessoLocalSlot = 'link' | 'botao' | 'reservado';

export interface LoginMobileInput {
	status: LoginContextoStatus;
	/** `null` enquanto o contexto não chegou (ou se falhou). */
	govbrHabilitado: boolean | null;
	/** `?local=1` na URL (volta de erro do POST, 429, CSRF). */
	localAberto: boolean;
}

export interface LoginMobileView {
	govbr: GovbrSlot;
	acessoLocal: AcessoLocalSlot;
	/** A folha abre sem toque: volta de erro (`local=1`) ou Gov.br desligado. */
	folhaAutomatica: boolean;
}

/** Escolha explícita do usuário sobre a folha; `null` enquanto ele não tocou nela. */
export type EscolhaFolha = 'aberta' | 'fechada' | null;

/**
 * Resolve o painel e a abertura automática da folha para o estado atual.
 *
 * Exemplo:
 *   resolveLoginMobile({ status: 'pronto', govbrHabilitado: false, localAberto: false });
 *   // { govbr: 'oculto', acessoLocal: 'botao', folhaAutomatica: true }
 */
export function resolveLoginMobile(input: LoginMobileInput): LoginMobileView {
	if (input.status === 'carregando') {
		return { govbr: 'reservado', acessoLocal: 'reservado', folhaAutomatica: input.localAberto };
	}
	if (input.status === 'pronto' && input.govbrHabilitado !== true) {
		return { govbr: 'oculto', acessoLocal: 'botao', folhaAutomatica: true };
	}
	return { govbr: 'visivel', acessoLocal: 'link', folhaAutomatica: input.localAberto };
}

/**
 * A folha está aberta? A escolha do usuário (abrir pelo link, fechar pelo X,
 * pelo fundo ou pelo Esc) vence a abertura automática — fechada uma vez, ela
 * não reabre sozinha quando o contexto chega.
 *
 * Exemplo:
 *   folhaEstaAberta(null, true);       // true  (abriu sozinha)
 *   folhaEstaAberta('fechada', true);  // false (o usuário fechou)
 */
export function folhaEstaAberta(escolha: EscolhaFolha, automatica: boolean): boolean {
	if (escolha === null) return automatica;
	return escolha === 'aberta';
}
