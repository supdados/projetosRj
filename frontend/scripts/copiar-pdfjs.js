#!/usr/bin/env node
/*
 * Pos-build: copia para o bundle os arquivos do pdf.js (arquivos-do-pdfjs.js) e a
 * licenca da Carlito, a letra de reserva da Calibri: ela entra no bundle pelo Vite,
 * e a licenca dela (OFL) pede que o texto acompanhe a fonte.
 */
import { cpSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ARQUIVOS, pacote, pasta, version } from './arquivos-do-pdfjs.js';

const spa = join(dirname(fileURLToPath(import.meta.url)), '../../static/spa');
const destino = join(spa, pasta);

mkdirSync(join(destino, 'wasm'), { recursive: true });
for (const [de, para] of ARQUIVOS) {
	cpSync(join(pacote, de), join(destino, para), { recursive: true });
}

const carlito = dirname(createRequire(import.meta.url).resolve('@fontsource/carlito/package.json'));
cpSync(join(carlito, 'LICENSE'), join(spa, '_app/immutable/assets/carlito-LICENSE.txt'));
console.log(`[copiar-pdfjs] pdf.js ${version} -> ${destino}`);
