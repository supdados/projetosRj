/** Miniatura das imagens, feita no navegador: o servidor não tem biblioteca de imagem. */

import { tipoDe } from './arquivos';

const LARGURA = 240;
const ALTURA = 168;

/**
 * JPEG de 240 × 168 que cobre a caixa inteira, ou `null` quando o arquivo não é imagem ou o
 * navegador não o abre (o desenho do tipo aparece no lugar).
 *
 * Sem `URL.createObjectURL`: a CSP do sistema só aceita imagem de `self` e `data:`.
 */
export async function gerarMiniatura(arquivo: File): Promise<Blob | null> {
	if (tipoDe(arquivo.name) !== 'imagem') return null;
	try {
		const imagem = await createImageBitmap(arquivo);
		const tela = document.createElement('canvas');
		tela.width = LARGURA;
		tela.height = ALTURA;
		const contexto = tela.getContext('2d');
		if (!contexto) return null;
		const escala = Math.max(LARGURA / imagem.width, ALTURA / imagem.height);
		const largura = imagem.width * escala;
		const altura = imagem.height * escala;
		contexto.fillStyle = '#fff'; // PNG transparente não vira preto no JPEG
		contexto.fillRect(0, 0, LARGURA, ALTURA);
		contexto.drawImage(imagem, (LARGURA - largura) / 2, (ALTURA - altura) / 2, largura, altura);
		imagem.close();
		return await new Promise((pronto) => tela.toBlob(pronto, 'image/jpeg', 0.85));
	} catch {
		return null;
	}
}
