/** Um .txt numa folha comprida, com a letra de largura fixa do sistema. */

import type { Folhas } from './folhas';
import { folhasDePapel } from './folhas';
import { LETRAS_DO_TEXTO } from './limites';

const TEXTO_CSS = `
.papel{width:794px;min-height:1123px;padding:64px 72px;font:14px/22px "ChivoMonoVariable",Menlo,Consolas,monospace;color:#1c1e21;white-space:pre-wrap;overflow-wrap:anywhere}`;

export function papelDeTexto(texto: string): HTMLElement {
	const papel = document.createElement('div');
	papel.className = 'papel';
	papel.textContent = texto.slice(0, LETRAS_DO_TEXTO).replace(/\n$/, '');
	return papel;
}

export function abrirTexto(texto: string, bancada: HTMLElement): Folhas {
	const folhas = folhasDePapel([papelDeTexto(texto)], TEXTO_CSS);
	bancada.append(folhas.host);
	return { ...folhas, medidas: folhas.medir() };
}

export { TEXTO_CSS };
