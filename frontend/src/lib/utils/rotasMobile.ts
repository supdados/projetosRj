/**
 * Quais telas já têm o desenho mobile e, por isso, usam o shell mobile do
 * grupo `(app)` (`components/mobile/ShellMobile.svelte`): sem topnav, sem
 * rodapé e sem o `<main>` rolável — a página rola o DOCUMENTO, para o Safari
 * do iPhone mostrar o conteúdo por trás da barra de endereço.
 *
 * Fonte ÚNICA dessa decisão: uma tela nova redesenhada entra aqui (e ganha o
 * shell) sem mexer no layout. As demais continuam no shell do desktop mesmo no
 * celular, até serem redesenhadas.
 *
 * Exemplo: `usaShellMobile('/projetos/114', '')` → `true`;
 *          `usaShellMobile('/tarefas/arquivadas', '')` → `false`.
 */

/** Caminhos (sem o `base`) das telas mobile: Início, Projetos, Detalhe do projeto, Histórico do projeto, Pendentes, Coleções, Tarefas, Busca, Notificações, Ajustes e Administração. */
const ROTAS_DO_SHELL_MOBILE: readonly RegExp[] = [
	/^\/dashboard$/,
	/^\/projetos$/,
	/^\/projetos\/\d+$/,
	/^\/projetos\/\d+\/historico$/,
	/^\/projetos\/pendentes$/,
	/^\/colecoes$/,
	/^\/colecoes\/\d+$/,
	/^\/tarefas$/,
	/^\/busca$/,
	/^\/notificacoes$/,
	/^\/conta\/ajustes$/,
	/^\/administracao$/,
	/^\/admin\/(usuarios|orgaos|templates|novidades)$/,
	/^\/admin\/usuarios\/(novo|\d+)$/
];

/** Tira o `base` do começo e a barra final (`/projetos/` → `/projetos`). */
function caminhoSemBase(caminho: string, base: string): string {
	const semBase = base && caminho.startsWith(base) ? caminho.slice(base.length) : caminho;
	const semBarraFinal = semBase.length > 1 ? semBase.replace(/\/+$/, '') : semBase;
	return semBarraFinal || '/';
}

/** A rota tem desenho mobile (e usa o shell mobile quando a tela é de celular)? */
export function usaShellMobile(caminho: string, base: string): boolean {
	const alvo = caminhoSemBase(caminho, base);
	return ROTAS_DO_SHELL_MOBILE.some((rota) => rota.test(alvo));
}
