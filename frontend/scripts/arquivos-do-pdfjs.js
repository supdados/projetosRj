/*
 * Os arquivos que o pdf.js busca em tempo de uso: worker de leitura, worker de
 * desenho, fontes padrao do PDF e mapas de letras. No build, copiar-pdfjs.js os
 * poe no bundle; no `vite dev`, `servirPdfjs` os entrega direto do node_modules.
 *
 * O pdf.js monta esses enderecos com o nome original do arquivo, entao eles nao
 * podem passar pelo hash do Vite. A versao fica na pasta: `_app/immutable/` sai
 * com cache de 1 ano, e trocar de versao troca o endereco.
 *
 * Os workers viram `.js`: servidor que nao conhece `.mjs` os entregaria com tipo
 * generico, e o navegador recusa (nosniff).
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, normalize, sep } from 'node:path';

const { resolve } = createRequire(import.meta.url);
export const pacote = dirname(resolve('pdfjs-dist/package.json'));
export const { version } = JSON.parse(readFileSync(join(pacote, 'package.json'), 'utf8'));
export const pasta = `_app/immutable/pdfjs-${version}`;

// [no pacote, no bundle]. Sem os .wasm: a CSP do sistema nao os executa. Para JPEG 2000 e JBIG2 ha
// a versao em JavaScript.
export const ARQUIVOS = [
	['LICENSE', 'LICENSE'],
	['legacy/build/pdf.worker.min.mjs', 'pdf.worker.min.js'],
	['legacy/build/pdf.renderer.min.mjs', 'pdf.renderer.min.js'],
	['standard_fonts', 'standard_fonts'],
	['cmaps', 'cmaps'],
	['wasm/openjpeg_nowasm_fallback.js', 'wasm/openjpeg_nowasm_fallback.js'],
	['wasm/jbig2_nowasm_fallback.js', 'wasm/jbig2_nowasm_fallback.js'],
	['wasm/LICENSE_OPENJPEG', 'wasm/LICENSE_OPENJPEG'],
	['wasm/LICENSE_PDFJS_OPENJPEG', 'wasm/LICENSE_PDFJS_OPENJPEG'],
	['wasm/LICENSE_JBIG2', 'wasm/LICENSE_JBIG2'],
	['wasm/LICENSE_PDFJS_JBIG2', 'wasm/LICENSE_PDFJS_JBIG2']
];

/**
 * Caminho no node_modules do que o navegador pediu, ou `null` se nao for do pdf.js.
 *
 * @param {string} url
 * @returns {string | null}
 */
export function acharNoPacote(url) {
	const inicio = `/${pasta}/`;
	const caminho = decodeURIComponent(url.split('?')[0]);
	if (!caminho.startsWith(inicio)) return null;
	const pedido = normalize(caminho.slice(inicio.length));
	const achado = ARQUIVOS.find(([, para]) => pedido === para || pedido.startsWith(para + sep));
	if (!achado) return null;
	const [de, para] = achado;
	const arquivo = join(pacote, de, pedido.slice(para.length));
	return existsSync(arquivo) && statSync(arquivo).isFile() ? arquivo : null;
}

/** @returns {import('vite').Plugin} */
export function servirPdfjs() {
	return {
		name: 'servir-pdfjs',
		apply: 'serve',
		configureServer(server) {
			server.middlewares.use((pedido, resposta, proximo) => {
				const arquivo = acharNoPacote(pedido.url ?? '');
				if (!arquivo) return proximo();
				const script = /\.m?js$/.test(arquivo);
				resposta.setHeader('Content-Type', script ? 'text/javascript' : 'application/octet-stream');
				resposta.end(readFileSync(arquivo));
			});
		}
	};
}
