/**
 * Tira do Tab e do leitor de tela tudo que está no `<body>`, menos `salvo`. Devolve como desfazer.
 *
 * Exemplo: `const descobrir = cobrirPagina(janela); … descobrir();`
 */
export function cobrirPagina(salvo: Element | null): () => void {
	const cobertos = [...document.body.children].filter(
		(no): no is HTMLElement => no instanceof HTMLElement && no !== salvo && !no.inert
	);
	cobertos.forEach((no) => (no.inert = true));
	return () => cobertos.splice(0).forEach((no) => (no.inert = false));
}
