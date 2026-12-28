/**
 * Avisos do celular não terminam com ponto; os do computador, sim. Muitos textos
 * são os mesmos nos dois, então o ponto sai na hora de mostrar
 * (`stores/avisoMobile` e `FlashToasts`), não na origem.
 *
 * Exemplo:
 *   semPontoFinal('Tarefa desarquivada.') // → 'Tarefa desarquivada'
 *   semPontoFinal('Aguarde...')           // → 'Aguarde...'
 */
export function semPontoFinal(texto: string): string {
	const aparado = texto.trimEnd();
	return aparado.endsWith('.') && !aparado.endsWith('..') ? aparado.slice(0, -1) : texto;
}

interface TextosDoToast {
	message: string;
	description?: string;
}

/**
 * Título e descrição de um toast conforme a tela, e a frase lida pelo leitor de tela.
 *
 * Exemplo:
 *   textosDoToast({ message: 'Projeto vinculado.' }, true).message // → 'Projeto vinculado'
 */
export function textosDoToast(item: TextosDoToast, noCelular: boolean): TextosDoToast & { completo: string } {
	const { message, description } = item;
	const completo = description ? `${message} ${description}` : message;
	if (!noCelular) return { message, description, completo };
	return {
		message: semPontoFinal(message),
		description: description && semPontoFinal(description),
		completo: semPontoFinal(completo)
	};
}
