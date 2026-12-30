/** O HTML que se cola, acertado antes de o editor ler. */

import { prepararTabelas } from './tabelaColada';

/** O Google Docs embrulha tudo num `<b>` que não é negrito. */
function tirarNegritoFalso(pagina: Document): void {
	pagina.querySelectorAll('b[style*="font-weight"]').forEach((b) => {
		if (/font-weight:\s*(normal|400)/.test(b.getAttribute('style') ?? '')) {
			b.replaceWith(...b.childNodes);
		}
	});
}

/** O HTML colado, no que o editor sabe ler. */
export function prepararColado(html: string): string {
	const pagina = new DOMParser().parseFromString(html, 'text/html');
	tirarNegritoFalso(pagina);
	prepararTabelas(pagina);
	return pagina.body.innerHTML;
}
