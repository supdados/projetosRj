/** Action: leva o elemento para o fim do `<body>`, fora de qualquer recorte ou empilhamento da página. */
export function noCorpo(elemento: HTMLElement): { destroy: () => void } {
	document.body.append(elemento);
	return { destroy: () => elemento.remove() };
}
