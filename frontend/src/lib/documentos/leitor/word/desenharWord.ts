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
import { soOEssencial } from './prepararWord';
import type { WordPreparado } from './prepararWord';
import { pulados } from './pulados';
import { envolverDesenho, envolverLeitura } from './semDerrubar';

/** O que a página recebe para montar. */
export interface DesenhoEmDados {
	/** `div.docx-wrapper` com uma `section` por página. */
	capa: PecaDoDesenho;
	css: string[];
	/** Citadas no desenho por `imagem:N`; cada uma vem uma vez, por mais que se repita. */
	imagens: { mime: string; bytes: Uint8Array }[];
	/** O que o arquivo tem e a prévia não mostra: `['imagens', 'gráficos']`. */
	faltam: string[];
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
export function porNoWorker(): void {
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

async function desenhar(pacote: Uint8Array): Promise<Peca[]> {
	const { h } = new Bancada();
	let envolvido = false;
	const opcoes = {
		...OPCOES,
		// Função comum, e não seta: `this` é o desenho deste documento.
		h: function (this: object, pedido: Parameters<typeof h>[0]) {
			if (!envolvido) envolverDesenho(this);
			envolvido = true;
			return h(pedido);
		} as unknown as Options['h']
	};
	const documento = await parseAsync(new Blob([pacote as Uint8Array<ArrayBuffer>]), opcoes);
	return (await renderDocument(documento, opcoes)) as unknown as Peca[];
}

/** O documento inteiro; se os estilos ou outra parte impedirem, só o texto e as imagens. */
async function desenharOQueDer(preparado: WordPreparado): Promise<Peca[]> {
	try {
		return await desenhar(preparado.pacote);
	} catch (erro) {
		if (erro instanceof SemPrevia && erro.motivo === 'grande') throw erro;
		pulados.quantos += 1;
		return desenhar((await soOEssencial(preparado)).pacote);
	}
}

export async function desenharWord(preparado: WordPreparado): Promise<DesenhoEmDados> {
	porNoWorker();
	await envolverLeitura();
	pulados.quantos = 0;
	const nos = await desenharOQueDer(preparado);
	const dados = nos.filter((no) => no.nome !== '#comment').map((no) => no.emDados());
	const css = dados.filter((no) => no.nome === 'style').map((no) => no.filhos.join(''));
	if (css.reduce((soma, texto) => soma + texto.length, 0) > LETRAS_DO_CSS) {
		throw new SemPrevia('grande', 'estilos');
	}
	const capa = dados.find((no) => no.atributos?.class === 'docx-wrapper');
	if (!capa) throw new SemPrevia('corrompido', 'desenho sem a capa .docx-wrapper');
	const faltam = [
		preparado.faltam.imagens && 'imagens',
		preparado.faltam.graficos && 'gráficos',
		pulados.quantos > 0 && 'trechos'
	].filter((falta): falta is string => !!falta);
	return { capa, css, imagens: preparado.imagens, faltam };
}
