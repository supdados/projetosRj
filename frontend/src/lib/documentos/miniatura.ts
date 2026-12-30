/** Miniatura dos documentos, feita no navegador: o servidor não tem biblioteca de imagem. */

import { tipoDe } from './arquivos';
import { imagemCabe, lerImagem } from './leitor/imagem';

/** Lado maior, em px: o dobro do que a tela mostra, para continuar nítida em tela densa. */
const LADO = 480;
const LADO_MENOR = 320;
/** O servidor recusa acima de 60 KB. */
const MAIOR_ARQUIVO = 60 * 1024;
const ESPERA_MS = 12_000;

/** O arquivo que a pessoa escolheu ou o conteúdo de um documento já enviado. */
export interface Origem {
	name: string;
	arrayBuffer: () => Promise<ArrayBuffer>;
}

const emJpeg = (canvas: HTMLCanvasElement, qualidade: number): Promise<Blob | null> =>
	new Promise((pronto) => canvas.toBlob(pronto, 'image/jpeg', qualidade));

/** A melhor qualidade que cabe no limite. */
async function comprimir(canvas: HTMLCanvasElement): Promise<Blob | null> {
	for (const qualidade of [0.86, 0.72, 0.55, 0.4]) {
		const jpeg = await emJpeg(canvas, qualidade);
		if (jpeg && jpeg.size <= MAIOR_ARQUIVO) return jpeg;
	}
	return null;
}

async function desenharImagem(bytes: Uint8Array, lado: number): Promise<HTMLCanvasElement | null> {
	const lida = lerImagem(bytes);
	if (!lida || !imagemCabe(lida)) return null;
	const imagem = await createImageBitmap(new Blob([bytes as Uint8Array<ArrayBuffer>]));
	const escala = Math.min(1, lado / Math.max(imagem.width, imagem.height));
	const canvas = document.createElement('canvas');
	canvas.width = Math.max(1, Math.round(imagem.width * escala));
	canvas.height = Math.max(1, Math.round(imagem.height * escala));
	const contexto = canvas.getContext('2d');
	if (!contexto) return null;
	contexto.fillStyle = '#fff'; // PNG transparente não vira preto no JPEG
	contexto.fillRect(0, 0, canvas.width, canvas.height);
	contexto.imageSmoothingQuality = 'high';
	contexto.drawImage(imagem, 0, 0, canvas.width, canvas.height);
	imagem.close();
	return canvas;
}

async function gerar(origem: Origem, soImagem: boolean): Promise<Blob | null> {
	const imagem = tipoDe(origem.name) === 'imagem';
	if (soImagem && !imagem) return null;
	const bytes = new Uint8Array(await origem.arrayBuffer());
	for (const lado of [LADO, LADO_MENOR]) {
		const canvas = imagem
			? await desenharImagem(bytes, lado)
			: // Cópia: o pdf.js leva os bytes embora para o worker dele.
				await (await import('./leitor/primeiraPagina')).desenharPrimeiraPagina(origem.name, bytes.slice(), lado);
		const jpeg = canvas && (await comprimir(canvas));
		if (jpeg || !canvas) return jpeg;
	}
	return null;
}

/** Sem miniatura, o documento é enviado do mesmo jeito e aparece com o desenho do tipo. */
function semFalhar(geracao: Promise<Blob | null>): Promise<Blob | null> {
	const prazo = new Promise<null>((pronto) => setTimeout(() => pronto(null), ESPERA_MS));
	return Promise.race([geracao.catch(() => null), prazo]);
}

/** JPEG na proporção da primeira página ou da imagem, ou `null` quando não dá para fazer. */
export function gerarMiniatura(origem: Origem): Promise<Blob | null> {
	return semFalhar(gerar(origem, false));
}

/** Só de imagem, sem baixar nenhuma biblioteca: a do celular. */
export function gerarMiniaturaDeImagem(origem: Origem): Promise<Blob | null> {
	return semFalhar(gerar(origem, true));
}
