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
/** Partes que a prévia não segue. Um gráfico tem milhares de elementos, e aqui só vale o lugar dele. */
const FORA = /^(?:docProps|customXml|word\/(?:charts|diagrams|embeddings|glossary|ink|activeX))\//;
/** A biblioteca desenha o conteúdo de um trecho sobrescrito duas vezes: um dentro do outro, dobra. */
const TRECHOS_UM_NO_OUTRO = 6;
const MAIS_FUNDO = new Map([['tbl', TABELAS_UMA_NA_OUTRA], ['r', TRECHOS_UM_NO_OUTRO]]);
const IMAGEM_DE_FORA = /\/image"[^>]*TargetMode="External"|TargetMode="External"[^>]*\/image"/;
/** `c:chart` e `dgm:relIds`: gráfico e SmartArt, que a biblioteca não desenha. */
const GRAFICOS = new Set(['chart', 'relIds']);

class Contagem {
	elementos = 0;
	graficos = 0;

	conferir(xml: string): void {
		const abertos = new Map([...MAIS_FUNDO.keys()].map((nome) => [nome, 0]));
		let nivel = 0;
		let emEscolha = 0; // `mc:Choice`: quem vale é a reserva dele, que costuma trazer uma imagem
		lerXml(xml, {
			abre: (nome) => {
				nivel += 1;
				if (++this.elementos > ELEMENTOS_DO_WORD) throw new SemPrevia('grande', 'elementos');
				if (nivel > NIVEIS_DO_WORD) throw new SemPrevia('grande', 'níveis');
				if (nome === 'Choice') emEscolha += 1;
				if (GRAFICOS.has(nome) && emEscolha === 0) this.graficos += 1;
				const fundo = abertos.get(nome);
				if (fundo === undefined) return;
				if (fundo + 1 > (MAIS_FUNDO.get(nome) ?? 0)) throw new SemPrevia('grande', `${nome} dentro de ${nome}`);
				abertos.set(nome, fundo + 1);
			},
			fecha: (nome) => {
				nivel -= 1;
				if (nome === 'Choice') emEscolha -= 1;
				const fundo = abertos.get(nome);
				if (fundo !== undefined) abertos.set(nome, fundo - 1);
			}
		});
	}
}

const escapar = (texto: string): string =>
	texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/** `relacao` do XML que pode ficar, já refeita; `''` para as outras. */
function filtrarRelacao(atributos: string, seguidas: ReadonlySet<string>): string {
	const tipo = atributo(atributos, 'Type') ?? '';
	const nome = tipo.slice(tipo.lastIndexOf('/') + 1);
	if (!seguidas.has(nome)) return '';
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
export function filtrarRelacoes(xml: string, seguidas: ReadonlySet<string> = RELACOES): string {
	let saida = '';
	lerXml(xml, {
		abre: (nome, atributos) => {
			if (nome === 'Relationship') saida += filtrarRelacao(atributos, seguidas);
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
	/** Há imagem ou gráfico no arquivo que a prévia não mostra. */
	faltam: { imagens: boolean; graficos: boolean };
}

/** Guarda as imagens que cabem. No pacote fica só o número: a biblioteca copia a imagem a cada uso. */
class Imagens {
	readonly guardadas: WordPreparado['imagens'] = [];
	/** Alguma ficou de fora: formato que o navegador não abre, ou acima do limite. */
	faltam = false;
	#pixels = 0;

	/** A ficha que entra no lugar da imagem, ou `null` se ela não serve. */
	guardar(bytes: Uint8Array): Uint8Array | null {
		const medidas = lerImagem(bytes);
		const pixels = medidas ? medidas.larg * medidas.alt : 0;
		if (!medidas || !imagemCabe(medidas) || this.#pixels + pixels > PIXELS_DO_WORD) {
			this.faltam = true;
			return null;
		}
		this.#pixels += pixels;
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
			if (nome.endsWith('.rels') && IMAGEM_DE_FORA.test(xml)) imagens.faltam = true;
			ficam.set(nome, new TextEncoder().encode(limparParte(nome, xml)));
		} else if (/^word\/media\//i.test(nome)) {
			const ficha = imagens.guardar(await pacote.ler(nome, BYTES_DO_PACOTE));
			if (ficha) ficam.set(nome, ficha);
		}
	}
	const faltam = { imagens: imagens.faltam, graficos: contagem.graficos > 0 };
	return { pacote: montarPacote(ficam), imagens: imagens.guardadas, faltam };
}

const ESSENCIAIS = new Set(['officeDocument', 'image', 'hyperlink']);

/** Só o texto e as imagens, sem estilos, listas e cabeçalhos: para quando o resto não se deixa ler. */
export async function soOEssencial(preparado: WordPreparado): Promise<WordPreparado> {
	const pacote = new Pacote(preparado.pacote);
	const ficam = new Map<string, Uint8Array>();
	for (const nome of pacote.nomes) {
		const bytes = await pacote.ler(nome, BYTES_DO_PACOTE);
		const xml = nome.endsWith('.rels') && filtrarRelacoes(textoDoXml(bytes), ESSENCIAIS);
		ficam.set(nome, xml ? new TextEncoder().encode(xml) : bytes);
	}
	return { ...preparado, pacote: montarPacote(ficam) };
}
