/**
 * Os documentos de um projeto na tela: enviar, excluir e desfazer. Um por tela aberta.
 *
 * A lista muda por item (entra, sai, volta), nunca pela lista inteira de uma resposta: envio e
 * exclusão andam ao mesmo tempo, e a resposta de um não sabe do outro.
 *
 * Exemplo:
 *   const documentos = new DocumentosDoProjeto({ projetoId, avisar, aoMudar: onDocumentosMudaram });
 *   documentos.receber(dados.documentos ?? []);
 *   await documentos.enviar(campo.files ?? []);
 */

import { untrack } from 'svelte';
import { ApiClientError } from '$lib/api/client';
import {
	enviarDocumento,
	excluirDocumento,
	guardarDocumentosNoCache,
	restaurarDocumento
} from '$lib/api/projetoConteudo';
import { LIMITE_DO_ARQUIVO, tamanhoLegivel } from './arquivos';
import { gerarMiniatura } from './miniatura';
import type { Avisar, DocumentoDoProjeto, DocumentoNaTela } from './tipos';

export interface OpcoesDosDocumentos {
	projetoId: number;
	avisar: Avisar;
	/** A lista gravada, sem o que ainda está sendo enviado. */
	aoMudar: (lista: DocumentoDoProjeto[]) => void;
}

/** Só a mensagem do servidor vale para a tela; a do navegador ("Failed to fetch") é em inglês. */
function mensagemDoErro(erro: unknown, padrao: string): string {
	return erro instanceof ApiClientError ? erro.message : padrao;
}

function maisNovoPrimeiro(a: DocumentoDoProjeto, b: DocumentoDoProjeto): number {
	return b.enviado_em.localeCompare(a.enviado_em) || b.id - a.id;
}

function semMarcasDaTela({ enviando: _e, novo: _n, ...documento }: DocumentoNaTela): DocumentoDoProjeto {
	return documento;
}

export class DocumentosDoProjeto {
	readonly #op: OpcoesDosDocumentos;
	#lista = $state.raw<DocumentoNaTela[]>([]);
	/** Excluídos nesta tela: uma leitura que saiu antes da exclusão não os traz de volta. */
	readonly #excluidos = new Set<number>();
	#fila: Promise<void> = Promise.resolve();
	#emCurso = 0;
	#proximoProvisorio = -1;

	constructor(op: OpcoesDosDocumentos) {
		this.#op = op;
	}

	/** Reativa; o mais novo primeiro. */
	get lista(): DocumentoNaTela[] {
		return this.#lista;
	}

	/** A lista do servidor. Ignorada durante envio ou exclusão. */
	receber(lista: readonly DocumentoDoProjeto[]): void {
		untrack(() => {
			if (this.#emCurso > 0) return;
			const novos = new Set(this.#lista.filter((d) => d.novo).map((d) => d.id));
			this.#lista = lista
				.filter((d) => !this.#excluidos.has(d.id))
				.map((d) => (novos.has(d.id) ? { ...d, novo: true } : d));
		});
	}

	/** Manda os arquivos em sequência. Um arquivo recusado não para os outros. */
	enviar(arquivos: Iterable<File>): Promise<void> {
		const aceitos = [...arquivos].filter((arquivo) => this.#cabe(arquivo));
		if (aceitos.length === 0) return Promise.resolve();
		const pares = aceitos.map((arquivo) => ({ arquivo, provisorio: this.#provisorioDe(arquivo) }));
		this.#lista = [...pares.map((par) => par.provisorio).reverse(), ...this.#lista];
		this.#emCurso += pares.length;
		this.#fila = this.#fila.then(async () => {
			for (const { arquivo, provisorio } of pares) await this.#enviarUm(arquivo, provisorio.id);
		});
		return this.#fila;
	}

	/** Some na hora; se o servidor recusar, volta com a mensagem dele. */
	async excluir(documento: DocumentoDoProjeto): Promise<void> {
		const { id } = documento;
		if (this.#excluidos.has(id)) return;
		const naTela = this.#lista.find((d) => d.id === id) ?? documento;
		this.#excluidos.add(id);
		this.#emCurso += 1;
		this.#lista = this.#lista.filter((d) => d.id !== id);
		try {
			await excluirDocumento(id);
			this.#emCurso -= 1;
			this.#avisarMudanca();
			this.#op.avisar('Documento excluído', () => void this.#desfazer(naTela));
		} catch (erro) {
			this.#emCurso -= 1;
			this.#excluidos.delete(id);
			this.#por(naTela);
			this.#op.avisar(mensagemDoErro(erro, 'Não foi possível excluir o documento.'));
		}
	}

	#cabe(arquivo: File): boolean {
		if (arquivo.size <= LIMITE_DO_ARQUIVO) return true;
		this.#op.avisar(`O arquivo tem ${tamanhoLegivel(arquivo.size)}; o limite é 10 MB.`);
		return false;
	}

	#provisorioDe(arquivo: File): DocumentoNaTela {
		return {
			id: this.#proximoProvisorio--,
			nome: arquivo.name,
			tamanho: arquivo.size,
			enviado_por: '',
			enviado_por_mim: true,
			enviado_em: new Date().toISOString(),
			url: '',
			url_miniatura: null,
			pode_excluir: false,
			enviando: true,
			novo: true
		};
	}

	async #enviarUm(arquivo: File, provisorio: number): Promise<void> {
		try {
			const miniatura = await gerarMiniatura(arquivo);
			const { documento } = await enviarDocumento(this.#op.projetoId, arquivo, miniatura);
			this.#emCurso -= 1;
			this.#lista = this.#lista.filter((d) => d.id !== documento.id && d.id !== provisorio);
			this.#por(documento);
			this.#avisarMudanca();
		} catch (erro) {
			this.#emCurso -= 1;
			this.#lista = this.#lista.filter((d) => d.id !== provisorio);
			this.#op.avisar(mensagemDoErro(erro, 'Não foi possível enviar o documento.'));
		}
	}

	async #desfazer(documento: DocumentoNaTela): Promise<void> {
		this.#emCurso += 1;
		try {
			const { documento: devolta } = await restaurarDocumento(documento.id);
			this.#emCurso -= 1;
			this.#excluidos.delete(documento.id);
			this.#lista = this.#lista.filter((d) => d.id !== documento.id);
			this.#por({ ...devolta, novo: true });
			this.#avisarMudanca();
		} catch (erro) {
			this.#emCurso -= 1;
			this.#op.avisar(mensagemDoErro(erro, 'Não foi possível restaurar o documento.'));
		}
	}

	/** Entra no lugar certo: os que estão sendo enviados primeiro, depois do mais novo ao mais antigo. */
	#por(documento: DocumentoNaTela): void {
		const enviando = this.#lista.filter((d) => d.enviando);
		const gravados = [...this.#lista.filter((d) => !d.enviando), documento];
		this.#lista = [...enviando, ...gravados.sort(maisNovoPrimeiro)];
	}

	#avisarMudanca(): void {
		const gravados = this.#lista.filter((d) => !d.enviando).map(semMarcasDaTela);
		guardarDocumentosNoCache(this.#op.projetoId, gravados);
		this.#op.aoMudar(gravados);
	}
}
