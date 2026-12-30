/**
 * Observação formatada e Documentos do projeto (routes/api/project_observacao.py e
 * routes/api/project_documents.py).
 *
 * Toda escrita atualiza o cache do detalhe: reabrir o projeto não pode mostrar o texto ou a lista
 * de antes. Erros sobem como `ApiClientError`; 409 `conflito` é outra pessoa ter gravado antes.
 */

import type { DocumentoDoProjeto } from '$lib/documentos/tipos';
import type { DocObservacao, ObservacaoSalva } from '$lib/observacao/tipos';
import type { ProjectDetailData } from '$lib/types/projectDetail';
import type { AoProgredir } from './envioComProgresso';
import { getQuiet, post, postForm, postFormQuiet, putQuiet } from './client';
import { patchProjectDetailCache } from './projectDetail';

/** O navegador recusa `keepalive` acima de 64 KiB somados; abaixo disto passa com folga. */
const LIMITE_DO_KEEPALIVE = 60_000;

/**
 * Grava a observação. Com `keepalive`, o pedido termina mesmo que a página feche. 401 sobe como
 * erro em vez de levar ao login, que apagaria o que a pessoa escreveu.
 */
export async function salvarObservacao(
	projetoId: number,
	doc: DocObservacao | null,
	versao: number
): Promise<ObservacaoSalva> {
	const corpo = { doc, versao };
	const bytes = new TextEncoder().encode(JSON.stringify(corpo)).length;
	const salva = await putQuiet<ObservacaoSalva>(`/api/projetos/${projetoId}/observacao`, corpo, {
		keepalive: bytes < LIMITE_DO_KEEPALIVE
	});
	patchProjectDetailCache(projetoId, (d) => ({ ...d, project: { ...d.project, ...salva } }));
	return salva;
}

/** A observação como está no servidor agora (relê o detalhe), para depois de um conflito. */
export async function buscarObservacaoAtual(
	projetoId: number
): Promise<{ doc: DocObservacao | null; versao: number; observacao: string | null }> {
	const { project } = await getQuiet<ProjectDetailData>(`/api/projetos/${projetoId}/detalhe`);
	const atual: ObservacaoSalva = {
		observacao: project.observacao,
		observacao_doc: project.observacao_doc ?? null,
		observacao_versao: project.observacao_versao ?? 0
	};
	patchProjectDetailCache(projetoId, (d) => ({ ...d, project: { ...d.project, ...atual } }));
	return { doc: atual.observacao_doc, versao: atual.observacao_versao, observacao: atual.observacao };
}

/** Um arquivo por pedido. 422 (tipo, conteúdo) e 413 (tamanho) trazem a mensagem para a tela. */
export function enviarDocumento(
	projetoId: number,
	arquivo: File,
	miniatura: Blob | null,
	aoProgredir?: AoProgredir
): Promise<{ documento: DocumentoDoProjeto; documentos: DocumentoDoProjeto[] }> {
	const formulario = new FormData();
	formulario.append('file', arquivo);
	if (miniatura) formulario.append('miniatura', miniatura, 'miniatura.jpg');
	return postForm(`/api/projetos/${projetoId}/documentos`, formulario, undefined, aoProgredir);
}

/** A lista como está no servidor agora; em segundo plano, sem levar ao login. */
export async function buscarDocumentos(projetoId: number): Promise<DocumentoDoProjeto[]> {
	const detalhe = await getQuiet<ProjectDetailData>(`/api/projetos/${projetoId}/detalhe`);
	return detalhe.documentos ?? [];
}

/** Põe a miniatura num documento que não tem; a que já existe o servidor não troca. */
export function enviarMiniatura(
	id: number,
	miniatura: Blob
): Promise<{ documento: DocumentoDoProjeto; documentos: DocumentoDoProjeto[] }> {
	const formulario = new FormData();
	formulario.append('miniatura', miniatura, 'miniatura.jpg');
	return postFormQuiet(`/api/documentos/${id}/miniatura`, formulario);
}

export function excluirDocumento(
	id: number
): Promise<{ documento_id: number; documentos: DocumentoDoProjeto[] }> {
	return post(`/api/documentos/${id}/delete`);
}

/** Desfaz a exclusão: o mesmo id volta, e as menções a ele também. */
export function restaurarDocumento(
	id: number
): Promise<{ documento: DocumentoDoProjeto; documentos: DocumentoDoProjeto[] }> {
	return post(`/api/documentos/${id}/restaurar`);
}

/** Põe a lista no cache do detalhe; quem sabe o projeto é `DocumentosDoProjeto`. */
export function guardarDocumentosNoCache(
	projetoId: number,
	documentos: DocumentoDoProjeto[]
): void {
	patchProjectDetailCache(projetoId, (d) => ({ ...d, documentos }));
}

/** Endereço que baixa em vez de abrir. */
export function urlDeBaixar(documento: Pick<DocumentoDoProjeto, 'url'>): string {
	return `${documento.url}?baixar=1`;
}
