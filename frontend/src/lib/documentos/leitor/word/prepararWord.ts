/**
 * O que sai de um .docx antes de ele ser desenhado. Roda no worker.
 *
 * Do pacote só passam os XML do texto e as imagens conferidas, já descomprimidos. Ficam de fora:
 * endereços externos (menos link de internet), HTML embutido (altChunk), objetos, macros e fontes.
 */

import { atributo, lerXml, textoDoXml } from '../xml';
import { imagemCabe, lerImagem } from '../imagem';
import {
	BYTES_DE_UM_XML,
	BYTES_DO_PACOTE,
	ELEMENTOS_DO_WORD,
	NIVEIS_DO_WORD,
	PIXELS_DO_WORD,
	TABELAS_UMA_NA_OUTRA
} from '../limites';
import { montarPacote } from '../montarPacote';
import { Pacote } from '../pacote';
import { SemPrevia } from '../recusa';
import { enderecoSeguro } from './endereco';

/** Última parte do tipo da relação. O que não está aqui não é seguido. */
const RELACOES = new Set([
	'officeDocument', 'styles', 'numbering', 'theme', 'settings', 'header', 'footer',
	'footnotes', 'endnotes', 'image', 'hyperlink'
]);
const FORA = /^(?:docProps|customXml)\//;
/** A biblioteca desenha o conteúdo de um trecho sobrescrito duas vezes: um dentro do outro, dobra. */
const TRECHOS_UM_NO_OUTRO = 6;
const MAIS_FUNDO: Record<string, number> = { tbl: TABELAS_UMA_NA_OUTRA, r: TRECHOS_UM_NO_OUTRO };

class Contagem {
	elementos = 0;

	conferir(xml: string): void {
		const abertos: Record<string, number> = { tbl: 0, r: 0 };
		let nivel = 0;
		lerXml(xml, {
			abre: (nome) => {
				nivel += 1;
				if (++this.elementos > ELEMENTOS_DO_WORD) throw new SemPrevia('grande', 'elementos');
				if (nivel > NIVEIS_DO_WORD) throw new SemPrevia('grande', 'níveis');
				if (nome in abertos && ++abertos[nome] > MAIS_FUNDO[nome]) {
					throw new SemPrevia('grande', `${nome} dentro de ${nome}`);
				}
			},
			fecha: (nome) => {
				nivel -= 1;
				if (nome in abertos) abertos[nome] -= 1;
			}
		});
	}
}

const escapar = (texto: string): string =>
	texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/** `relacao` do XML que pode ficar, já refeita; `''` para as outras. */
function filtrarRelacao(atributos: string): string {
	const tipo = atributo(atributos, 'Type') ?? '';
	const nome = tipo.slice(tipo.lastIndexOf('/') + 1);
	if (!RELACOES.has(nome)) return '';
	const externa = atributo(atributos, 'TargetMode')?.toLowerCase() === 'external';
	let alvo = atributo(atributos, 'Target') ?? '';
	if (externa || nome === 'hyperlink') {
		const seguro = nome === 'hyperlink' ? enderecoSeguro(alvo) : null;
		if (!seguro) return '';
		alvo = seguro;
	}
	const modo = externa ? ' TargetMode="External"' : '';
	const id = escapar(atributo(atributos, 'Id') ?? '');
	return `<Relationship Id="${id}" Type="${escapar(tipo)}" Target="${escapar(alvo)}"${modo}/>`;
}

/** Refaz um `.rels` só com as relações que a prévia segue. */
export function filtrarRelacoes(xml: string): string {
	let saida = '';
	lerXml(xml, {
		abre: (nome, atributos) => {
			if (nome === 'Relationship') saida += filtrarRelacao(atributos);
		}
	});
	return `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${saida}</Relationships>`;
}

/**
 * O estilo de parágrafo tem um par para trechos de texto, com os mesmos valores ou com valores
 * velhos. A biblioteca põe o do par por cima; sem a ligação, vale o do parágrafo, como no Word.
 */
const LIGACAO_DE_ESTILOS = /<w:link\s[^>]*>/g;

function limparParte(nome: string, xml: string): string {
	if (nome.endsWith('.rels')) return filtrarRelacoes(xml);
	return nome.endsWith('/styles.xml') ? xml.replace(LIGACAO_DE_ESTILOS, '') : xml;
}

/** O .docx refeito e as imagens dele, que seguem por fora. */
export interface WordPreparado {
	pacote: Uint8Array;
	imagens: { mime: string; bytes: Uint8Array }[];
}

/** Guarda as imagens que cabem. No pacote fica só o número: a biblioteca copia a imagem a cada uso. */
class Imagens {
	readonly guardadas: WordPreparado['imagens'] = [];
	#pixels = 0;

	/** A ficha que entra no lugar da imagem, ou `null` se ela não serve. */
	guardar(bytes: Uint8Array): Uint8Array | null {
		const medidas = lerImagem(bytes);
		if (!medidas || !imagemCabe(medidas)) return null;
		this.#pixels += medidas.larg * medidas.alt;
		if (this.#pixels > PIXELS_DO_WORD) return null;
		this.guardadas.push({ mime: medidas.mime, bytes });
		return new TextEncoder().encode(`imagem:${this.guardadas.length - 1}`);
	}
}

/** `await prepararWord(bytes)` → um .docx novo, sem compressão e só com o que a prévia usa. */
export async function prepararWord(bytes: Uint8Array): Promise<WordPreparado> {
	const pacote = new Pacote(bytes);
	const contagem = new Contagem();
	const imagens = new Imagens();
	const ficam = new Map<string, Uint8Array>();
	for (const nome of pacote.nomes) {
		if (FORA.test(nome) || nome.endsWith('/')) continue;
		if (/\.(?:xml|rels)$/i.test(nome)) {
			const xml = textoDoXml(await pacote.ler(nome, BYTES_DE_UM_XML));
			contagem.conferir(xml);
			ficam.set(nome, new TextEncoder().encode(limparParte(nome, xml)));
		} else if (/^word\/media\//i.test(nome)) {
			const ficha = imagens.guardar(await pacote.ler(nome, BYTES_DO_PACOTE));
			if (ficha) ficam.set(nome, ficha);
		}
	}
	return { pacote: montarPacote(ficam), imagens: imagens.guardadas };
}
