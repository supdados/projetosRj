/**
 * Action `use:dialogoMobile` — o comportamento comum das folhas do app mobile
 * (`FolhaInferior`, `FolhaPagina`) enquanto montadas:
 *
 * - Esc fecha, mas só a folha de CIMA (um confirm ou outra folha pode abrir
 *   por cima, e o Esc é dela);
 * - trava a rolagem do documento por trás (as telas mobile rolam o documento,
 *   não um `<main>`), devolvendo o valor anterior ao sair.
 *
 * O foco preso fica com `use:focusTrap` (mesmo nó).
 *
 * Exemplo:
 *   <div role="dialog" tabindex="-1" use:focusTrap use:dialogoMobile={{ aoEsc: fechar }}>…</div>
 */

export interface DialogoMobileParams {
	aoEsc: () => void;
}

interface DialogoMobileReturn {
	update(params: DialogoMobileParams): void;
	destroy(): void;
}

/** O nó é o último diálogo do documento (o que está por cima)? */
function ehODialogoDeCima(node: HTMLElement): boolean {
	const dialogos = document.querySelectorAll('[role="dialog"], [role="alertdialog"]');
	return dialogos[dialogos.length - 1] === node;
}

export function dialogoMobile(node: HTMLElement, params: DialogoMobileParams): DialogoMobileReturn {
	let atual = params;
	const raiz = document.documentElement;
	const overflowAnterior = raiz.style.overflow;
	raiz.style.overflow = 'hidden';

	function aoTeclar(evento: KeyboardEvent): void {
		if (evento.key !== 'Escape' || evento.defaultPrevented || !ehODialogoDeCima(node)) return;
		evento.preventDefault();
		atual.aoEsc();
	}

	window.addEventListener('keydown', aoTeclar);

	return {
		update(novos: DialogoMobileParams): void {
			atual = novos;
		},
		destroy(): void {
			window.removeEventListener('keydown', aoTeclar);
			// Folhas empilhadas fecham na ordem inversa: cada uma devolve o valor
			// que encontrou, e a trava só sai com a última.
			raiz.style.overflow = overflowAnterior;
		}
	};
}
