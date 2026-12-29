/** Há diálogo ou gaveta por cima da página? O Esc e os arquivos soltos são dela, não da tela. */
export function temJanelaAberta(): boolean {
	const janelas = document.querySelectorAll('dialog[open], [role="dialog"], [role="alertdialog"]');
	return [...janelas].some((janela) => janela.getClientRects().length > 0);
}
