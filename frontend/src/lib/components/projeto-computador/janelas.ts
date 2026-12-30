/**
 * Há diálogo ou gaveta por cima da página? O Esc e os arquivos soltos são dela, não da tela.
 * `salvo` diz quais não contam (a tela que pergunta não quer achar a própria janela).
 */
export function temJanelaAberta(salvo: (janela: Element) => boolean = () => false): boolean {
	const janelas = document.querySelectorAll('dialog[open], [role="dialog"], [role="alertdialog"]');
	return [...janelas].some((janela) => janela.getClientRects().length > 0 && !salvo(janela));
}
