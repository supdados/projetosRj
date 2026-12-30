/**
 * Tira a foto de um elemento, para a miniatura: ele vai dentro de um SVG aberto como imagem, onde
 * nada roda e nada é buscado fora. Navegador que não permite ler essa imagem devolve erro, e o
 * documento fica com o desenho do tipo.
 */

import type { Medidas } from './imagem';

const FORA_DO_XML = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g;
const MAIOR_SVG = 12_000_000;

function emSvg(no: HTMLElement, css: string, { larg, alt }: Medidas, escala: number): string {
	const caixa = document.createElement('div');
	caixa.setAttribute('style', `width:${larg}px;height:${alt}px;overflow:hidden;background:#fff`);
	const estilo = document.createElement('style');
	estilo.textContent = css;
	caixa.append(estilo, no);
	const miolo = new XMLSerializer().serializeToString(caixa).replace(FORA_DO_XML, '');
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${larg * escala}" height="${alt * escala}" viewBox="0 0 ${larg} ${alt}"><foreignObject width="${larg}" height="${alt}">${miolo}</foreignObject></svg>`;
}

export async function fotografar(
	no: HTMLElement,
	css: string,
	medidas: Medidas,
	escala: number
): Promise<HTMLCanvasElement> {
	const svg = emSvg(no, css, medidas, escala);
	if (svg.length > MAIOR_SVG) throw new Error(`Miniatura com ${svg.length} letras; o limite é ${MAIOR_SVG}.`);
	const imagem = new Image();
	imagem.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
	await imagem.decode();
	const canvas = document.createElement('canvas');
	canvas.width = Math.round(medidas.larg * escala);
	canvas.height = Math.round(medidas.alt * escala);
	canvas.getContext('2d')?.drawImage(imagem, 0, 0, canvas.width, canvas.height);
	return canvas;
}
