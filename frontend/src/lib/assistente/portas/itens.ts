/** Porta `itens`: o que a Observação pode mencionar, e o destaque de um item na página. */

import { itensDeMencao } from '$lib/observacao/itens';
import type { ItemDeMencao } from '$lib/observacao/tipos';
import { ponteAtual } from '../ponte/atual';

const DESTAQUE_MS = 1800;

function itens(): ItemDeMencao[] {
	const detalhe = ponteAtual()?.detalhe();
	return detalhe ? itensDeMencao(detalhe).filter((item) => !item.oculto) : [];
}

/** `acharMencao('Protótipo')` → `{ tipo: 'etapa', id: '12', nome: 'Protótipo' }`; `null` sem ele. */
export const acharMencao = (nome: string): ItemDeMencao | null =>
	itens().find((item) => item.nome === nome) ?? null;

let relogio: ReturnType<typeof setTimeout> | undefined;

function limpar(): void {
	clearTimeout(relogio);
	document.querySelectorAll('.destaque').forEach((el) => el.classList.remove('destaque'));
}

/** Acende os itens por um instante, com o mesmo desenho de quem segue uma menção. */
export function destacar(elementos: (HTMLElement | null)[]): void {
	const alvos = elementos.filter((el) => el !== null);
	if (alvos.length === 0) return;
	limpar();
	alvos.forEach((el) => el.classList.add('destaque'));
	relogio = setTimeout(limpar, DESTAQUE_MS);
}
