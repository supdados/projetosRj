/** O editor (Tiptap) só é baixado quando a pessoa vai escrever; a leitura não precisa dele. */

type ModuloDoEditor = typeof import('./editor/criarEditor');

let carregando: Promise<ModuloDoEditor> | null = null;

/** Uma carga por página. Se falhar (rede), a próxima chamada tenta de novo. */
export function carregarEditor(): Promise<ModuloDoEditor> {
	carregando ??= import('./editor/criarEditor').catch((erro: unknown) => {
		carregando = null;
		throw erro;
	});
	return carregando;
}
