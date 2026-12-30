import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { BYTES_DO_PACOTE } from './limites';
import { montarPacote } from './montarPacote';
import { Pacote } from './pacote';

const letras = (texto: string): Uint8Array => new TextEncoder().encode(texto);
const ler = (bytes: Uint8Array): string => new TextDecoder().decode(bytes);
const comprimido = (arquivos: Record<string, string | Uint8Array>): Promise<Uint8Array> => {
	const zip = new JSZip();
	for (const [nome, conteudo] of Object.entries(arquivos)) zip.file(nome, conteudo);
	return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
};

describe('Pacote', () => {
	it('lê o que outro programa comprimiu', async () => {
		const pacote = new Pacote(await comprimido({ 'word/document.xml': 'olá '.repeat(500), 'b.txt': '' }));
		expect(pacote.nomes.filter((n) => !n.endsWith('/'))).toEqual(['word/document.xml', 'b.txt']);
		expect(ler(await pacote.ler('word/document.xml', 10_000))).toBe('olá '.repeat(500));
	});

	it('para no teto pelos bytes que saem, não pelo tamanho declarado', async () => {
		const bytes = await comprimido({ 'a.xml': new Uint8Array(3_000_000) });
		const dados = new DataView(bytes.buffer, bytes.byteOffset);
		for (let i = 0; i < bytes.length - 4; i++) {
			if (dados.getUint32(i, true) === 0x02014b50) dados.setUint32(i + 24, 10, true); // mente
		}
		await expect(new Pacote(bytes).ler('a.xml', 1_000_000)).rejects.toMatchObject({ motivo: 'grande' });
	});

	it('soma o que sai de todas as entradas', async () => {
		const pacote = new Pacote(await comprimido({ 'a.xml': new Uint8Array(BYTES_DO_PACOTE - 10) }));
		await pacote.ler('a.xml', BYTES_DO_PACOTE);
		await expect(pacote.ler('a.xml', BYTES_DO_PACOTE)).rejects.toMatchObject({ motivo: 'grande' });
	});

	it('percorrer deixa de descomprimir quando ninguém quer mais', async () => {
		const pacote = new Pacote(await comprimido({ 'a.xml': new Uint8Array(5_000_000) }));
		let lidos = 0;
		await pacote.percorrer('a.xml', (pedaco) => {
			lidos += pedaco.byteLength;
			return lidos < 100_000;
		});
		expect(lidos).toBeLessThan(1_000_000);
	});

	it.each([
		['vazio', new Uint8Array()],
		['só o começo', letras('PK\x03\x04' + '0'.repeat(500))]
	])('arquivo quebrado (%s) é "corrompido"', (_nome, bytes) => {
		expect(() => new Pacote(bytes)).toThrow(expect.objectContaining({ motivo: 'corrompido' }));
	});
});

it('montarPacote faz um ZIP que os outros leem', async () => {
	const bytes = montarPacote(new Map([['a/ção.xml', letras('conteúdo')], ['b', letras('')]]));
	const zip = await JSZip.loadAsync(bytes, { checkCRC32: true });
	expect(await zip.file('a/ção.xml')?.async('string')).toBe('conteúdo');
	expect(ler(await new Pacote(bytes).ler('a/ção.xml', 100))).toBe('conteúdo');
});
