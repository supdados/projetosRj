/**
 * Leitor de ZIP para os arquivos do Office, com teto no que sai dele. O tamanho que o próprio ZIP
 * declara pode mentir: quem conta são os bytes que saem da descompressão, e ela para no teto.
 */

import { BYTES_DO_PACOTE, ENTRADAS_DO_PACOTE } from './limites';
import { SemPrevia } from './recusa';

interface Entrada {
	comprimido: boolean;
	inicio: number;
	tamanho: number;
}

const FIM_DO_DIRETORIO = 0x06054b50;
const NO_DIRETORIO = 0x02014b50;
const ENTRADA_LOCAL = 0x04034b50;

const quebrado = (detalhe: string): SemPrevia => new SemPrevia('corrompido', detalhe);

function acharFim(dados: DataView): number {
	const menor = Math.max(0, dados.byteLength - 22 - 0xffff);
	for (let i = dados.byteLength - 22; i >= menor; i--) {
		if (dados.getUint32(i, true) === FIM_DO_DIRETORIO) return i;
	}
	throw quebrado('ZIP sem diretório');
}

function lerDiretorio(bytes: Uint8Array): Map<string, Entrada> {
	const dados = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	const fim = acharFim(dados);
	const quantas = dados.getUint16(fim + 10, true);
	if (quantas > ENTRADAS_DO_PACOTE) throw new SemPrevia('grande', `${quantas} entradas`);
	const letras = new TextDecoder();
	const entradas = new Map<string, Entrada>();
	let i = dados.getUint32(fim + 16, true);
	for (let n = 0; n < quantas; n++) {
		if (dados.getUint32(i, true) !== NO_DIRETORIO) throw quebrado('diretório do ZIP');
		const nome = letras.decode(bytes.subarray(i + 46, i + 46 + dados.getUint16(i + 28, true)));
		const metodo = dados.getUint16(i + 10, true);
		if (metodo !== 0 && metodo !== 8) throw quebrado(`compressão ${metodo}`);
		entradas.set(nome.replace(/^\/+/, ''), {
			comprimido: metodo === 8,
			inicio: dados.getUint32(i + 42, true),
			tamanho: dados.getUint32(i + 20, true)
		});
		i += 46 + dados.getUint16(i + 28, true) + dados.getUint16(i + 30, true) + dados.getUint16(i + 32, true);
	}
	return entradas;
}

export class Pacote {
	readonly #bytes: Uint8Array;
	readonly #entradas: Map<string, Entrada>;
	#gasto = 0;

	/** `new Pacote(bytes)`; o que não for ZIP levanta `SemPrevia('corrompido')`. */
	constructor(bytes: Uint8Array) {
		this.#bytes = bytes;
		try {
			this.#entradas = lerDiretorio(bytes);
		} catch (erro) {
			throw erro instanceof SemPrevia ? erro : quebrado('ZIP cortado');
		}
	}

	get nomes(): string[] {
		return [...this.#entradas.keys()];
	}

	tem(nome: string): boolean {
		return this.#entradas.has(nome);
	}

	#conteudo(nome: string): { bytes: Uint8Array; comprimido: boolean } {
		const entrada = this.#entradas.get(nome);
		if (!entrada) throw quebrado(`falta ${nome}`);
		const { inicio, tamanho, comprimido } = entrada;
		const dados = new DataView(this.#bytes.buffer, this.#bytes.byteOffset, this.#bytes.byteLength);
		if (inicio + 30 > dados.byteLength || dados.getUint32(inicio, true) !== ENTRADA_LOCAL) {
			throw quebrado(`entrada ${nome}`);
		}
		const de = inicio + 30 + dados.getUint16(inicio + 26, true) + dados.getUint16(inicio + 28, true);
		return { bytes: this.#bytes.subarray(de, de + tamanho), comprimido };
	}

	/**
	 * Entrega o conteúdo em pedaços, na ordem. `receber` devolve `false` para parar: o resto nem
	 * chega a ser descomprimido.
	 */
	async percorrer(nome: string, receber: (pedaco: Uint8Array) => boolean): Promise<void> {
		const { bytes, comprimido } = this.#conteudo(nome);
		const origem = new Blob([bytes as Uint8Array<ArrayBuffer>]).stream();
		const leitor = (
			comprimido ? origem.pipeThrough(new DecompressionStream('deflate-raw')) : origem
		).getReader();
		try {
			for (;;) {
				const { done, value } = await leitor.read();
				if (done) return;
				this.#gasto += value.byteLength;
				if (this.#gasto > BYTES_DO_PACOTE) throw new SemPrevia('grande', 'ZIP descomprimido');
				if (!receber(value)) return;
			}
		} catch (erro) {
			throw erro instanceof SemPrevia ? erro : quebrado(`conteúdo de ${nome}`);
		} finally {
			void leitor.cancel().catch(() => undefined);
		}
	}

	/** O conteúdo inteiro; acima de `maximo` bytes, `SemPrevia('grande')`. */
	async ler(nome: string, maximo: number): Promise<Uint8Array> {
		const pedacos: Uint8Array[] = [];
		let total = 0;
		await this.percorrer(nome, (pedaco) => {
			total += pedaco.byteLength;
			if (total > maximo) throw new SemPrevia('grande', nome);
			pedacos.push(pedaco);
			return true;
		});
		const inteiro = new Uint8Array(total);
		let i = 0;
		for (const pedaco of pedacos) {
			inteiro.set(pedaco, i);
			i += pedaco.byteLength;
		}
		return inteiro;
	}
}
