/**
 * Action `use:crescerComTexto={valor}` — o `<textarea>` cresce e encolhe com o
 * texto (altura = conteúdo), sem barra de rolagem própria. Num formulário do
 * celular, um título ou descrição longos cortados numa caixa fixa escondiam o
 * fim do texto (o "Editar etapa" já tinha o mesmo cuidado no nome).
 *
 * O parâmetro é o valor ligado ao campo: quando ele muda por fora (abrir a
 * folha com outro projeto), a altura é refeita.
 *
 * Exemplo:
 *   <textarea rows="1" bind:value={titulo} use:crescerComTexto={titulo}></textarea>
 */

interface CrescerComTextoReturn {
	update(): void;
	destroy(): void;
}

/** Ajusta a altura do campo ao conteúdo. */
function ajustarAltura(campo: HTMLTextAreaElement): void {
	campo.style.height = 'auto';
	campo.style.height = `${campo.scrollHeight}px`;
}

export function crescerComTexto(campo: HTMLTextAreaElement, _valor: string): CrescerComTextoReturn {
	const aoDigitar = (): void => ajustarAltura(campo);
	ajustarAltura(campo);
	campo.addEventListener('input', aoDigitar);
	return {
		update: aoDigitar,
		destroy(): void {
			campo.removeEventListener('input', aoDigitar);
		}
	};
}
