/**
 * Página Notificações no celular (`/notificacoes`, opção A de 06/12/2026): as
 * 20 mais recentes em grupos "Não lidas N" e "Lidas N". Abrir a página marca
 * tudo como lido (regra do desktop), mas a lista guarda o `is_unread` de antes:
 * as que eram novas ficam em "Não lidas" enquanto a página está aberta. Sem
 * nenhuma nova (a volta seguinte), a lista vem num cartão só, sem títulos.
 *
 * Exemplo:
 *   secoesDasNotificacoes(itens)
 *   // → [{ chave: 'nao-lidas', rotulo: 'Não lidas', itens: [3] }, { chave: 'lidas', rotulo: 'Lidas', itens: [17] }]
 */

import type { Notificacao } from '$lib/types/notifications';

export type ChaveDaSecaoDeNotificacoes = 'nao-lidas' | 'lidas' | 'todas';

export interface SecaoDeNotificacoes {
	chave: ChaveDaSecaoDeNotificacoes;
	/** Título do grupo; `null` = cartão sem título (nenhuma era nova). */
	rotulo: string | null;
	itens: Notificacao[];
}

/** Grupos da página, na ordem da API (mais recentes primeiro dentro de cada um). */
export function secoesDasNotificacoes(itens: readonly Notificacao[]): SecaoDeNotificacoes[] {
	const naoLidas = itens.filter((item) => item.is_unread);
	if (naoLidas.length === 0) {
		return itens.length > 0 ? [{ chave: 'todas', rotulo: null, itens: [...itens] }] : [];
	}
	const secoes: SecaoDeNotificacoes[] = [{ chave: 'nao-lidas', rotulo: 'Não lidas', itens: naoLidas }];
	const lidas = itens.filter((item) => !item.is_unread);
	if (lidas.length > 0) secoes.push({ chave: 'lidas', rotulo: 'Lidas', itens: lidas });
	return secoes;
}
