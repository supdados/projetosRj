/** Liga a menção ao lugar da página em que o item aparece. */

import type { RefDaMencao } from './tipos';

const DURACAO_DO_DESTAQUE_MS = 1800;
/** Altura da barra do alto: item atrás dela conta como fora da tela. */
const TOPO_COBERTO = 56;

function chave({ tipo, id }: RefDaMencao): string {
	return `${tipo}:${encodeURIComponent(tipo === 'sei' ? id.toLowerCase() : id)}`;
}

/**
 * Valor de `data-mencao` do elemento que mostra o item (ou os itens).
 *
 * Exemplo: `<td data-mencao={ancora({ tipo: 'data', id: `inicio-${etapa.id}` })}>`
 */
export function ancora(...refs: RefDaMencao[]): string {
	return refs.map(chave).join(' ');
}

let apagar: ReturnType<typeof setTimeout> | undefined;

function limparDestaque(): void {
	clearTimeout(apagar);
	document.querySelectorAll('.destaque').forEach((e) => e.classList.remove('destaque'));
}

/** Rola até o item e o destaca por 1,8 s; `false` se ele não está à vista na página. */
export function destacarMencao(raiz: ParentNode, ref: RefDaMencao): boolean {
	const alvos = [...raiz.querySelectorAll(`[data-mencao~="${chave(ref)}"]`)].filter(
		(e) => e.getClientRects().length > 0
	);
	if (alvos.length === 0) return false;
	limparDestaque();
	const { top, bottom } = alvos[0].getBoundingClientRect();
	if (top < TOPO_COBERTO || bottom > innerHeight - 16) {
		const calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;
		alvos[0].scrollIntoView({ block: 'center', behavior: calmo ? 'auto' : 'smooth' });
	}
	alvos.forEach((e) => e.classList.add('destaque'));
	apagar = setTimeout(limparDestaque, DURACAO_DO_DESTAQUE_MS);
	return true;
}

/**
 * Onde o texto acaba na tela, em px: diz se há mais abaixo do corte (o degradê). Linha em branco no
 * fim não conta. `raiz` envolve a leitura ou o editor.
 */
export function fimDoTexto(raiz: ParentNode): number {
	const cheios = [...raiz.querySelectorAll('.obs-rica>:not(.colunas), .coluna>*')].filter(
		(e) => e.textContent?.trim() || e.matches('ul,ol,.tabela')
	);
	return Math.max(0, ...cheios.map((e) => e.getBoundingClientRect().bottom));
}
