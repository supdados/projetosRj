/** Um .xlsx aberto no worker: as abas são lidas uma a uma, quando a pessoa pede. */

import { format, formatColor, getFormatFromId } from 'numfmt';
import { ABAS, BYTES_DE_UM_XML, TEXTOS_DA_PLANILHA } from '../limites';
import { Pacote } from '../pacote';
import { SemPrevia } from '../recusa';
import { LeitorDeXml, atributo, lerXml, textoDoXml } from '../xml';
import { lerTema } from './cores';
import { lerEstilos } from './estilos';
import type { EstilosDaPlanilha } from './estilos';
import { LeituraDaAba } from './lerAba';
import type { OQueEscrever } from './lerAba';
import type { AbaLida, PlanilhaLida } from './tipos';

const BR = { locale: 'pt-BR', throws: false } as const;
/** Dias entre as duas origens de data do Excel (1900 e 1904). */
const DIAS_ATE_1904 = 1462;
const NOMES_DE_COR: Record<string, string> = {
	black: '#1c1e21', blue: '#0000ff', cyan: '#00a0a0', green: '#008000',
	magenta: '#c000c0', red: '#c00000', white: '#ffffff', yellow: '#b08000'
};

/** `caminho('xl/workbook.xml', 'worksheets/sheet1.xml')` → `'xl/worksheets/sheet1.xml'` */
function caminho(de: string, alvo: string): string {
	return decodeURIComponent(new URL(alvo, `http://pacote/${de}`).pathname).replace(/^\/+/, '');
}

export class Planilha {
	readonly #pacote: Pacote;
	#abas: { nome: string; caminho: string }[] = [];
	#estilos: EstilosDaPlanilha = { estilos: [], formatos: [] };
	#textos: string[] = [];
	#de1904 = false;

	private constructor(pacote: Pacote) {
		this.#pacote = pacote;
	}

	/** `const planilha = await Planilha.abrir(bytes); planilha.resumo.abas` → `['Cronograma', …]` */
	static async abrir(bytes: Uint8Array): Promise<Planilha> {
		const planilha = new Planilha(new Pacote(bytes));
		await planilha.#lerLivro();
		return planilha;
	}

	get resumo(): PlanilhaLida {
		return { abas: this.#abas.map((aba) => aba.nome), estilos: this.#estilos.estilos };
	}

	async aba(indice: number): Promise<AbaLida> {
		const leitura = new LeituraDaAba((tipo, valor, estilo) => this.#escrever(tipo, valor, estilo));
		const letras = new TextDecoder();
		await this.#pacote.percorrer(this.#abas[indice].caminho, (pedaco) =>
			leitura.receber(letras.decode(pedaco, { stream: true }))
		);
		return leitura.aba;
	}

	async #xml(nome: string): Promise<string> {
		return textoDoXml(await this.#pacote.ler(nome, BYTES_DE_UM_XML));
	}

	/** Relações de uma parte: id → { tipo, alvo }. */
	async #relacoes(de: string): Promise<Map<string, { tipo: string; alvo: string }>> {
		const corte = de.lastIndexOf('/') + 1;
		const relacoes = new Map<string, { tipo: string; alvo: string }>();
		const nome = `${de.slice(0, corte)}_rels/${de.slice(corte)}.rels`;
		if (!this.#pacote.tem(nome)) return relacoes;
		lerXml(await this.#xml(nome), {
			abre: (marca, atributos) => {
				if (marca !== 'Relationship' || atributo(atributos, 'TargetMode') === 'External') return;
				const tipo = atributo(atributos, 'Type') ?? '';
				relacoes.set(atributo(atributos, 'Id') ?? '', {
					tipo: tipo.slice(tipo.lastIndexOf('/') + 1),
					alvo: caminho(de, atributo(atributos, 'Target') ?? '')
				});
			}
		});
		return relacoes;
	}

	async #lerLivro(): Promise<void> {
		const inicio = [...(await this.#relacoes('')).values()].find((r) => r.tipo === 'officeDocument');
		const livro = inicio?.alvo ?? 'xl/workbook.xml';
		const relacoes = await this.#relacoes(livro);
		lerXml(await this.#xml(livro), {
			abre: (nome, atributos) => {
				if (nome === 'workbookPr') this.#de1904 = ['1', 'true'].includes(atributo(atributos, 'date1904') ?? '');
				if (nome !== 'sheet' || (atributo(atributos, 'state') ?? 'visible') !== 'visible') return;
				const relacao = relacoes.get(atributo(atributos, '\\w+:id') ?? '');
				if (relacao?.tipo !== 'worksheet' || this.#abas.length >= ABAS) return;
				this.#abas.push({ nome: atributo(atributos, 'name') ?? '', caminho: relacao.alvo });
			}
		});
		if (this.#abas.length === 0) throw new SemPrevia('corrompido', 'planilha sem aba');
		const alvo = (tipo: string): string | undefined =>
			[...relacoes.values()].find((r) => r.tipo === tipo && this.#pacote.tem(r.alvo))?.alvo;
		const [tema, estilos, textos] = [alvo('theme'), alvo('styles'), alvo('sharedStrings')];
		const cores = lerTema(tema ? await this.#xml(tema) : '');
		if (estilos) this.#estilos = lerEstilos(await this.#xml(estilos), cores);
		if (textos) await this.#lerTextos(textos);
	}

	/** Os textos ficam num arquivo só, para todas as abas. Os que passam do limite saem em branco. */
	async #lerTextos(nome: string): Promise<void> {
		let atual: string | null = null;
		let lendo = false;
		let naPronuncia = false; // leitura em japonês, que o Excel não mostra na célula
		const xml = new LeitorDeXml({
			abre: (marca) => {
				if (marca === 'si') atual = '';
				else if (marca === 'rPh') naPronuncia = true;
				else if (marca === 't') lendo = atual !== null && !naPronuncia;
			},
			texto: (texto) => {
				if (lendo && atual !== null && atual.length < 2000) atual += texto;
			},
			fecha: (marca) => {
				if (marca === 't') lendo = false;
				if (marca === 'rPh') naPronuncia = false;
				if (marca !== 'si') return;
				this.#textos.push(atual ?? '');
				atual = null;
			}
		});
		const letras = new TextDecoder();
		let bytes = 0;
		await this.#pacote.percorrer(nome, (pedaco) => {
			bytes += pedaco.byteLength;
			xml.escrever(letras.decode(pedaco, { stream: true }));
			return this.#textos.length < TEXTOS_DA_PLANILHA && bytes < BYTES_DE_UM_XML;
		});
	}

	#escrever(tipo: string, valor: string, estilo: number): OQueEscrever {
		if (tipo === 's') return { texto: this.#textos[Number(valor)] ?? '' };
		if (tipo === 'b') return { texto: valor === '1' ? 'VERDADEIRO' : 'FALSO' };
		if (tipo !== 'n') return { texto: valor };
		const numero = Number(valor);
		if (!Number.isFinite(numero)) return { texto: valor };
		return { numero: true, ...this.#formatar(numero, this.#estilos.formatos[estilo] ?? 0) };
	}

	#formatar(numero: number, formato: string | number): OQueEscrever {
		const codigo = typeof formato === 'string' ? formato : getFormatFromId(formato, 'pt-BR');
		const data = this.#de1904 && /[dmyhs]/i.test(codigo.replace(/"[^"]*"|\[[^\]]*\]/g, ''));
		const valor = data ? numero + DIAS_ATE_1904 : numero;
		const cor = codigo.includes('[') ? formatColor(codigo, valor, { throws: false }) : null;
		return {
			texto: format(codigo || 'General', valor, BR).trim(),
			cor: typeof cor === 'string' ? NOMES_DE_COR[cor] : undefined
		};
	}
}
