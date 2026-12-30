import { expect, it } from 'vitest';
import { imagemCabe, lerImagem } from './imagem';

function bytes(...partes: (string | number[])[]): Uint8Array {
	const juntas = partes.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : p));
	return Uint8Array.from([...juntas, ...Array(40).fill(0)]);
}

it.each([
	['PNG', bytes('\x89PNG\r\n\x1a\n', [0, 0, 0, 13], 'IHDR', [0, 0, 1, 44, 0, 0, 0, 200]), 'image/png'],
	['GIF', bytes('GIF89a', [44, 1, 200, 0]), 'image/gif'],
	['JPEG', bytes([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, 0, 200, 1, 44]), 'image/jpeg'],
	['WebP', bytes('RIFF....WEBPVP8X', [0, 0, 0, 0, 0, 0, 0, 0, 43, 1, 0, 199, 0, 0]), 'image/webp']
])('mede %s pelo cabeçalho', (_nome, arquivo, mime) => {
	expect(lerImagem(arquivo)).toEqual({ mime, larg: 300, alt: 200 });
});

it('o que não é imagem não é imagem', () => {
	expect(lerImagem(bytes('<svg onload=alert(1)>'))).toBeNull();
});

it('imagem que abriria em bilhões de pixels não cabe', () => {
	expect(imagemCabe({ larg: 6000, alt: 8000 })).toBe(true);
	expect(imagemCabe({ larg: 50_000, alt: 50_000 })).toBe(false);
});
