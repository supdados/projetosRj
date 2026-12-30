import { expect, it } from 'vitest';
import { acharNoPacote, pasta } from '../../../../../scripts/arquivos-do-pdfjs.js';

it.each([
	['pdf.worker.min.js', /legacy.build.pdf\.worker\.min\.mjs$/],
	['pdf.renderer.min.js?x=1', /pdf\.renderer\.min\.mjs$/],
	['cmaps/Adobe-Japan1-UCS2.bcmap', /cmaps.Adobe-Japan1-UCS2\.bcmap$/]
])('o vite dev acha %s no pacote', (pedido, arquivo) => {
	expect(acharNoPacote(`/${pasta}/${pedido}`)).toMatch(arquivo);
});

it.each(['/projetos/1', `/${pasta}/../../../package.json`, `/${pasta}/cmaps/../package.json`, `/${pasta}/cmaps`])(
	'e nada além dos arquivos dele: %s',
	(pedido) => {
		expect(acharNoPacote(pedido)).toBeNull();
	}
);
