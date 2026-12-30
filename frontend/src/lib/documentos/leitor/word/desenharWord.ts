/**
 * .docx → desenho em dados, com a docx-preview, dentro do worker. Se ela demorar ou desenhar demais,
 * quem para é o worker; a página nem fica sabendo.
 */

import { parseAsync, renderDocument } from 'docx-preview';
import type { Options } from 'docx-preview';
import { LETRAS_DO_CSS } from '../limites';
import { SemPrevia } from '../recusa';
import { lerArvore } from './arvoreXml';
import { Bancada, Peca } from './pecas';
import type { PecaDoDesenho } from './pecas';
import type { WordPreparado } from './prepararWord';

/** O que a página recebe para montar. */
export interface DesenhoEmDados {
	/** `div.docx-wrapper` com uma `section` por página. */
	capa: PecaDoDesenho;
	css: string[];
	/** Citadas no desenho por `imagem:N`; cada uma vem uma vez, por mais que se repita. */
	imagens: { mime: string; bytes: Uint8Array }[];
}

const OPCOES: Partial<Options> = {
	className: 'docx',
	inWrapper: true,
	ignoreFonts: true,
	ignoreLastRenderedPageBreak: false,
	renderAltChunks: false,
	renderComments: false,
	useBase64URL: true
};

/** O que a biblioteca espera do navegador e o worker não tem. */
function porNoWorker(): void {
	Object.assign(globalThis, {
		DOMParser: class {
			parseFromString = lerArvore;
		},
		Node: class {
			static readonly ELEMENT_NODE = 1;
		},
		// Ela mede formas antigas (VML) no quadro seguinte; sem página, não há o que medir.
		requestAnimationFrame: () => 0
	});
}

export async function desenharWord({ pacote, imagens }: WordPreparado): Promise<DesenhoEmDados> {
	porNoWorker();
	const opcoes = { ...OPCOES, h: new Bancada().h as unknown as Options['h'] };
	const documento = await parseAsync(new Blob([pacote as Uint8Array<ArrayBuffer>]), opcoes);
	const nos = (await renderDocument(documento, opcoes)) as unknown as Peca[];
	const dados = nos.filter((no) => no.nome !== '#comment').map((no) => no.emDados());
	const css = dados.filter((no) => no.nome === 'style').map((no) => no.filhos.join(''));
	if (css.reduce((soma, texto) => soma + texto.length, 0) > LETRAS_DO_CSS) {
		throw new SemPrevia('grande', 'estilos');
	}
	const capa = dados.find((no) => no.atributos?.class === 'docx-wrapper');
	if (!capa) throw new SemPrevia('corrompido', 'desenho sem a capa .docx-wrapper');
	return { capa, css, imagens };
}
