/** Medidas de uma imagem lidas do cabeçalho, sem abri-la: abrir é justamente o perigo. */

import { PIXELS_DA_IMAGEM } from './limites';

export interface Medidas {
	larg: number;
	alt: number;
}

const letras = (bytes: Uint8Array, de: number, ate: number): string =>
	String.fromCharCode(...bytes.subarray(de, ate));

function doJpeg(dados: DataView): Medidas | null {
	let i = 2;
	while (i + 9 <= dados.byteLength && dados.getUint8(i) === 0xff) {
		const bloco = dados.getUint8(i + 1);
		if (bloco >= 0xc0 && bloco <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(bloco)) {
			return { alt: dados.getUint16(i + 5), larg: dados.getUint16(i + 7) };
		}
		// 0xFF de enchimento entre os blocos.
		i += bloco === 0xff ? 1 : 2 + Math.max(2, dados.getUint16(i + 2));
	}
	return null;
}

function doWebp(bytes: Uint8Array, dados: DataView): Medidas | null {
	const tipo = letras(bytes, 12, 16);
	const tres = (i: number): number => dados.getUint16(i, true) + (dados.getUint8(i + 2) << 16);
	if (tipo === 'VP8X') return { larg: tres(24) + 1, alt: tres(27) + 1 };
	if (tipo === 'VP8 ') {
		return { larg: dados.getUint16(26, true) & 0x3fff, alt: dados.getUint16(28, true) & 0x3fff };
	}
	if (tipo !== 'VP8L') return null;
	const bits = dados.getUint32(21, true);
	return { larg: (bits & 0x3fff) + 1, alt: ((bits >>> 14) & 0x3fff) + 1 };
}

/** Tipo e medidas de PNG, JPEG, GIF ou WebP; `null` para o resto. */
export function lerImagem(bytes: Uint8Array): (Medidas & { mime: string }) | null {
	if (bytes.byteLength < 32) return null;
	const dados = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	if (letras(bytes, 1, 4) === 'PNG') {
		return { mime: 'image/png', larg: dados.getUint32(16), alt: dados.getUint32(20) };
	}
	if (letras(bytes, 0, 4) === 'GIF8') {
		return { mime: 'image/gif', larg: dados.getUint16(6, true), alt: dados.getUint16(8, true) };
	}
	const [mime, medidas] =
		letras(bytes, 8, 12) === 'WEBP'
			? ['image/webp', doWebp(bytes, dados)]
			: dados.getUint16(0) === 0xffd8
				? ['image/jpeg', doJpeg(dados)]
				: ['', null];
	return medidas && { mime, ...medidas };
}

export function imagemCabe({ larg, alt }: Medidas): boolean {
	return larg > 0 && alt > 0 && larg * alt <= PIXELS_DA_IMAGEM;
}
