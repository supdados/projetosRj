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
	buscarDocumentos,
	enviarDocumento,
	enviarMiniatura,
	excluirDocumento,
	guardarDocumentosNoCache,
	restaurarDocumento
} from '$lib/api/projetoConteudo';
import { LIMITE_DO_ARQUIVO, tamanhoLegivel } from './arquivos';
import { gerarMiniaturaDeImagem } from './miniatura';
import type { Origem } from './miniatura';
import type { Avisar, DocumentoDoProjeto, DocumentoNaTela, FalhaNoEnvio } from './tipos';

export interface OpcoesDosDocumentos {
	projetoId: number;
	avisar: Avisar;
	/** A lista gravada, sem o que ainda está sendo enviado. */
	aoMudar: (lista: DocumentoDoProjeto[]) => void;
	/** Padrão: só de imagem. O computador faz a da primeira página de qualquer documento. */
	gerarMiniatura?: (origem: Origem) => Promise<Blob | null>;
	/**
	 * O envio que falha continua na lista, com `falha`, até `tentarDeNovo` ou `descartar`. Sem isto
	 * ele sai da lista e vira recado em `avisar`.
	 */
	guardarFalhas?: boolean;
	/** Cada envio que falhou, na hora. Só com `guardarFalhas`. */
	aoFalhar?: (documento: DocumentoNaTela) => void;
	/** No lugar do recado "Documento excluído": a tela mostra o dela. */
	aoExcluir?: (documento: DocumentoDoProjeto, desfazer: () => Promise<void>) => void;
}

/** Só a mensagem do servidor vale para a tela; a do navegador ("Failed to fetch") é em inglês. */
function mensagemDoErro(erro: unknown, padrao: string): string {
	return erro instanceof ApiClientError ? erro.message : padrao;
}

const naoExiste = (erro: unknown): boolean => erro instanceof ApiClientError && erro.status === 404;

/** O motivo em poucas letras; o arquivo recusado não adianta mandar de novo. */
function falhaDoErro(erro: unknown): FalhaNoEnvio {
	const detalhe = mensagemDoErro(erro, 'Não foi possível enviar o documento.');
	if (!(erro instanceof ApiClientError)) return { texto: 'Sem conexão', detalhe, podeRepetir: true };
	if (erro.status === 413) return { texto: 'Acima de 10 MB', detalhe, podeRepetir: false };
	if (erro.status === 422) return { texto: 'Arquivo recusado', detalhe, podeRepetir: false };
	return { texto: 'Não enviado', detalhe, podeRepetir: erro.status >= 500 };
}

function maisNovoPrimeiro(a: DocumentoDoProjeto, b: DocumentoDoProjeto): number {
	return b.enviado_em.localeCompare(a.enviado_em) || b.id - a.id;
}

function semMarcasDaTela(naTela: DocumentoNaTela): DocumentoDoProjeto {
	const { enviando: _e, novo: _n, progresso: _p, falha: _f, chave: _c, ...documento } = naTela;
	return documento;
}

async function baixarBytes(url: string): Promise<ArrayBuffer> {
	const resposta = await fetch(url, { credentials: 'include' });
	if (!resposta.ok) throw new Error(`Documento respondeu ${resposta.status}; esperado 200.`);
	return resposta.arrayBuffer();
}

const semGravar = (d: DocumentoNaTela): boolean => !!d.enviando || !!d.falha;

export class DocumentosDoProjeto {
	readonly #op: OpcoesDosDocumentos;
	#lista = $state.raw<DocumentoNaTela[]>([]);
	/** Excluídos nesta tela: uma leitura que saiu antes da exclusão não os traz de volta. */
	readonly #excluidos = new Set<number>();
	/** Para tentar de novo, pelo id provisório. */
	readonly #arquivos = new Map<number, File>();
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
			const marcas = new Map(this.#lista.map(({ id, novo, chave }) => [id, { novo, chave }]));
			const gravados = lista
				.filter((d) => !this.#excluidos.has(d.id))
				.map((d) => ({ ...d, ...marcas.get(d.id) }));
			this.#lista = [...this.#lista.filter((d) => d.falha), ...gravados];
		});
	}

	/** Manda os arquivos em sequência. Um arquivo recusado não para os outros. */
	enviar(arquivos: Iterable<File>): Promise<void> {
		const itens = [...arquivos].flatMap((arquivo) => this.#novoItem(arquivo) ?? []);
		this.#lista = [...itens.toReversed(), ...this.#lista];
		return this.#enfileirar(itens.filter((d) => d.enviando));
	}

	tentarDeNovo(id: number): Promise<void> {
		const item = this.#lista.find((d) => d.id === id);
		if (!item?.falha || !this.#arquivos.has(id)) return Promise.resolve();
		this.#mudar(id, { falha: undefined, enviando: true, progresso: 0 });
		return this.#enfileirar([item]);
	}

	/** Tira da lista um envio que falhou. */
	descartar(id: number): void {
		this.#arquivos.delete(id);
		this.#lista = this.#lista.filter((d) => d.id !== id);
	}

	/**
	 * O servidor não entregou estes: relê a lista e tira os que não estão mais nela. O que perdeu só o
	 * arquivo continua, para poder ser excluído. Sem resposta, nada muda.
	 */
	async conferir(ids: readonly number[]): Promise<void> {
		const atuais = await buscarDocumentos(this.#op.projetoId).catch(() => null);
		if (!atuais) return;
		const saem = ids.filter((id) => !atuais.some((d) => d.id === id));
		if (saem.length === 0) return;
		saem.forEach((id) => this.#excluidos.add(id));
		this.#lista = this.#lista.filter((d) => !saem.includes(d.id));
		this.#avisarMudanca();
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
			const desfazer = (): Promise<void> => this.#desfazer(naTela);
			if (this.#op.aoExcluir) this.#op.aoExcluir(documento, desfazer);
			else this.#op.avisar('Documento excluído', () => void desfazer());
		} catch (erro) {
			this.#emCurso -= 1;
			if (naoExiste(erro)) return this.#jaNaoExiste();
			this.#excluidos.delete(id);
			this.#por(naTela);
			this.#op.avisar(mensagemDoErro(erro, 'Não foi possível excluir o documento.'));
		}
	}

	/**
	 * Dá a miniatura da primeira página a um documento antigo que não tem. Só para quem pode
	 * excluí-lo, que é quem o servidor aceita. Falhar aqui não atrapalha a leitura.
	 */
	async porMiniaturaQueFalta({ id }: DocumentoDoProjeto): Promise<void> {
		const documento = this.#lista.find((d) => d.id === id);
		if (!documento?.pode_excluir || documento.url_miniatura || !this.#op.gerarMiniatura) return;
		try {
			const miniatura = await this.#op.gerarMiniatura({
				name: documento.nome,
				arrayBuffer: () => baixarBytes(documento.url)
			});
			if (!miniatura) return;
			const { documento: novo } = await enviarMiniatura(id, miniatura);
			this.#mudar(id, novo);
			this.#avisarMudanca();
		} catch {
			// Continua com o desenho do tipo.
		}
	}

	/** 404 ao excluir: já não existe, ou a pessoa perdeu o acesso. */
	#jaNaoExiste(): void {
		this.#avisarMudanca();
		this.#op.avisar('Este documento não está mais disponível.');
	}

	#mudar(id: number, mudanca: Partial<DocumentoNaTela>): void {
		this.#lista = this.#lista.map((d) => (d.id === id ? { ...d, ...mudanca } : d));
	}

	/** Um item da lista para o arquivo; `null` se ele nem entra nela. */
	#novoItem(arquivo: File): DocumentoNaTela | null {
		const item = this.#provisorioDe(arquivo);
		if (arquivo.size <= LIMITE_DO_ARQUIVO) {
			this.#arquivos.set(item.id, arquivo);
			return { ...item, enviando: true, progresso: 0 };
		}
		const detalhe = `O arquivo tem ${tamanhoLegivel(arquivo.size)}; o limite é 10 MB.`;
		if (this.#op.guardarFalhas) {
			return this.#comFalha(item, { texto: 'Acima de 10 MB', detalhe, podeRepetir: false });
		}
		this.#op.avisar(detalhe);
		return null;
	}

	#comFalha(item: DocumentoNaTela, falha: FalhaNoEnvio): DocumentoNaTela {
		const falho = { ...item, falha };
		this.#op.aoFalhar?.(falho);
		return falho;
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
			novo: true
		};
	}

	#enfileirar(itens: readonly DocumentoNaTela[]): Promise<void> {
		this.#emCurso += itens.length;
		this.#fila = this.#fila.then(async () => {
			for (const { id } of itens) await this.#enviarUm(id);
		});
		return this.#fila;
	}

	async #enviarUm(provisorio: number): Promise<void> {
		const arquivo = this.#arquivos.get(provisorio);
		if (!arquivo) return void (this.#emCurso -= 1);
		try {
			const miniatura = await (this.#op.gerarMiniatura ?? gerarMiniaturaDeImagem)(arquivo);
			const aoProgredir = (progresso: number): void => this.#mudar(provisorio, { progresso });
			const { documento } = await enviarDocumento(this.#op.projetoId, arquivo, miniatura, aoProgredir);
			this.#emCurso -= 1;
			this.#arquivos.delete(provisorio);
			this.#lista = this.#lista.filter((d) => d.id !== documento.id && d.id !== provisorio);
			this.#por({ ...documento, chave: provisorio });
			this.#avisarMudanca();
		} catch (erro) {
			this.#emCurso -= 1;
			this.#falhou(provisorio, erro);
		}
	}

	#falhou(provisorio: number, erro: unknown): void {
		const falha = falhaDoErro(erro);
		if (this.#op.guardarFalhas) {
			const item = this.#lista.find((d) => d.id === provisorio);
			if (item) this.#mudar(provisorio, this.#comFalha({ ...item, enviando: undefined }, falha));
			if (!falha.podeRepetir) this.#arquivos.delete(provisorio);
			return;
		}
		this.descartar(provisorio);
		this.#op.avisar(falha.detalhe);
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

	/** Entra no lugar certo: os que faltam gravar primeiro, depois do mais novo ao mais antigo. */
	#por(documento: DocumentoNaTela): void {
		const pendentes = this.#lista.filter(semGravar);
		const gravados = [...this.#lista.filter((d) => !semGravar(d)), documento];
		this.#lista = [...pendentes, ...gravados.sort(maisNovoPrimeiro)];
	}

	#avisarMudanca(): void {
		const gravados = this.#lista.filter((d) => !semGravar(d)).map(semMarcasDaTela);
		guardarDocumentosNoCache(this.#op.projetoId, gravados);
		this.#op.aoMudar(gravados);
	}
}
