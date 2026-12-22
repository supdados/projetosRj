/**
 * Saída da ficha do usuário para a lista. Quem veio da lista volta pelo
 * histórico (mesma rolagem, sem empilhar telas); quem abriu o endereço direto
 * troca a ficha pela lista.
 *
 * Exemplo: `voltarParaALista(get(page).state)`
 */

import { base } from '$app/paths';
import { goto } from '$app/navigation';

export function voltarParaALista(estado: App.PageState): void {
	if ((estado as { interno?: boolean }).interno) history.back();
	else void goto(`${base}/admin/usuarios`, { replaceState: true });
}

/**
 * Volta à lista depois de gravar, criar ou excluir, só se a pessoa ainda está na
 * ficha (`caminho`): quem saiu durante o pedido voltaria uma tela a mais.
 */
export function voltarDepoisDeGravar(estado: App.PageState, caminho: string): void {
	if (window.location.pathname === caminho) voltarParaALista(estado);
}
