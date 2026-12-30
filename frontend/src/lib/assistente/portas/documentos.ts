/** Porta `documentos`: a janela de leitura, a prévia e o que se faz com cada documento. */

import { NOME_DO_TIPO } from '$lib/documentos/arquivos';
import { urlDeBaixar } from '$lib/api/projetoConteudo';
import { ponteAtual } from '../ponte/atual';
import { numeroDe, type DocumentoEspelhado } from '../ponte/tabelas';
import { visivel } from './base';
import { camadas, fecharCamada } from './camadas';
import { atual, por, tab, tirar } from './loja';
import { exigirAberto, Recusa } from './regras';

/** `TIPOS.pdf.nome` → "PDF" */
export const TIPOS = Object.fromEntries(
	Object.entries(NOME_DO_TIPO).map(([tipo, nome]) => [tipo, { nome }])
) as Record<DocumentoEspelhado['tipo'], { nome: string }>;

/** O mesmo texto do servidor (routes/api/project_documents.py). */
const SO_QUEM_ENVIOU = 'Somente quem enviou o documento ou um administrador pode excluí-lo.';

/** O documento da janela aberta; a prévia, que mostra vários, não conta. */
export function docAberto(): DocumentoEspelhado | null {
	const id = ponteAtual()?.tela.documentos.aberto();
	return (id != null && tab.documentos[`d${id}`]) || null;
}

/** Abre a janela no documento, ou troca o que está nela. */
export async function ver({ id }: DocumentoEspelhado): Promise<void> {
	const naLista = visivel(`.janela.aberta li[data-ref="${id}"] button.abre`);
	if (naLista) return naLista.click();
	await ponteAtual()?.tela.documentos.abrir(numeroDe(id));
}

/** Fecha a janela ou a prévia; diz se havia uma. */
export function fecharDoc(): boolean {
	const aberta = camadas().findLast(({ nome }) => nome === 'documento' || nome === 'previa');
	if (aberta) fecharCamada(aberta);
	return !!aberta;
}

/** Mostra a prévia de todos, a caixa que nasce do botão Documentos. */
export function abrirPrevia(): void {
	if (camadas().some(({ nome }) => nome === 'documento' || nome === 'previa')) return;
	visivel('[data-ref="projeto.documentos"]')?.click();
}

/** O botão "Baixar" do documento aberto, para a seta ir até ele. */
export const botaoDeBaixar = (): HTMLElement | null => visivel('.janela.aberta header a[download]');

export function baixar({ nome, url }: DocumentoEspelhado): void {
	const link = document.createElement('a');
	link.href = urlDeBaixar({ url });
	link.download = nome;
	link.click();
}

/** Tira do espelho; quem exclui de verdade é a gravação. */
export function excluirDoc(id: string): void {
	exigirAberto();
	const documento = tab.documentos[id];
	if (!documento) return;
	if (!documento.pode_excluir) throw new Recusa(SO_QUEM_ENVIOU);
	const projeto = atual();
	por('projetos', projeto.id, { documentos: projeto.documentos.filter((x) => x !== documento.id) });
	tirar('documentos', documento.id);
}
