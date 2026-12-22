/**
 * Action `use:dialogoMobile` — o comportamento comum das folhas do app mobile
 * (`FolhaInferior`, `FolhaPagina`) enquanto montadas:
 *
 * - Esc fecha, mas só a folha de CIMA (um confirm ou outra folha pode abrir
 *   por cima, e o Esc é dela);
 * - trava a rolagem do documento por trás (as telas mobile rolam o documento,
 *   não um `<main>`) enquanto houver QUALQUER folha aberta, em qualquer ordem
 *   de abrir e fechar (`folhasAbertas`).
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

/**
 * Folhas montadas agora. A rolagem só trava com alguma aqui: guardar e devolver
 * o valor anterior falhava quando uma folha abria com a outra ainda saindo
 * ("⋯" → Editar): a segunda devolvia "travado" e a página ficava presa até
 * reabrir o app (22/12/2026).
 */
const folhasAbertas = new Set<HTMLElement>();

/**
 * Deixa a trava igual ao que está na tela: presa com folha aberta, solta sem
 * nenhuma. Folha que saiu do documento sem avisar não conta. O `ShellMobile`
 * chama a cada toque, como proteção.
 */
export function conferirTravaDaRolagem(): void {
	for (const folha of folhasAbertas) if (!folha.isConnected) folhasAbertas.delete(folha);
	const valor = folhasAbertas.size > 0 ? 'hidden' : '';
	const estilo = document.documentElement.style;
	if (estilo.overflow !== valor) estilo.overflow = valor;
}

/** O nó é o último diálogo do documento (o que está por cima)? */
function ehODialogoDeCima(node: HTMLElement): boolean {
	const dialogos = document.querySelectorAll('[role="dialog"], [role="alertdialog"]');
	return dialogos[dialogos.length - 1] === node;
}

export function dialogoMobile(node: HTMLElement, params: DialogoMobileParams): DialogoMobileReturn {
	let atual = params;
	folhasAbertas.add(node);
	conferirTravaDaRolagem();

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
			folhasAbertas.delete(node);
			conferirTravaDaRolagem();
		}
	};
}
