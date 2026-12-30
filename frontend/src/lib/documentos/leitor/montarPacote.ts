/** Escreve um ZIP sem compressão: quem o abrir depois não tem mais nada a descomprimir. */

const TABELA = Uint32Array.from({ length: 256 }, (_, n) => {
	let c = n;
	for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
	return c;
});

function crc32(bytes: Uint8Array): number {
	let c = 0xffffffff;
	for (const byte of bytes) c = TABELA[(c ^ byte) & 0xff] ^ (c >>> 8);
	return (c ^ 0xffffffff) >>> 0;
}

/** Campos em pares [bytes, valor], na ordem do formato. */
function cabecalho(campos: readonly (readonly [2 | 4, number])[]): Uint8Array {
	const saida = new Uint8Array(campos.reduce((soma, [bytes]) => soma + bytes, 0));
	const dados = new DataView(saida.buffer);
	let i = 0;
	for (const [bytes, valor] of campos) {
		if (bytes === 2) dados.setUint16(i, valor, true);
		else dados.setUint32(i, valor, true);
		i += bytes;
	}
	return saida;
}

const UTF8 = 0x0800;

/** `montarPacote(new Map([['word/document.xml', bytes]]))` → os bytes do ZIP */
export function montarPacote(arquivos: ReadonlyMap<string, Uint8Array>): Uint8Array {
	const partes: Uint8Array[] = [];
	const diretorio: Uint8Array[] = [];
	let posicao = 0;
	const por = (onde: Uint8Array[], ...novas: Uint8Array[]): number => {
		onde.push(...novas);
		return novas.reduce((soma, parte) => soma + parte.byteLength, 0);
	};
	for (const [caminho, bytes] of arquivos) {
		const nome = new TextEncoder().encode(caminho);
		const comuns = [
			[2, 20], [2, UTF8], [2, 0], [4, 0], [4, crc32(bytes)],
			[4, bytes.byteLength], [4, bytes.byteLength], [2, nome.byteLength], [2, 0]
		] as const;
		const resto = [[2, 0], [2, 0], [2, 0], [4, 0], [4, posicao]] as const;
		por(diretorio, cabecalho([[4, 0x02014b50], [2, 20], ...comuns, ...resto]), nome);
		posicao += por(partes, cabecalho([[4, 0x04034b50], ...comuns]), nome, bytes);
	}
	const tamanho = diretorio.reduce((soma, parte) => soma + parte.byteLength, 0);
	const quantos = arquivos.size;
	const fim = cabecalho([
		[4, 0x06054b50], [2, 0], [2, 0], [2, quantos], [2, quantos], [4, tamanho], [4, posicao], [2, 0]
	]);
	return juntar([...partes, ...diretorio, fim]);
}

function juntar(partes: readonly Uint8Array[]): Uint8Array {
	const tudo = new Uint8Array(partes.reduce((soma, parte) => soma + parte.byteLength, 0));
	let i = 0;
	for (const parte of partes) {
		tudo.set(parte, i);
		i += parte.byteLength;
	}
	return tudo;
}
