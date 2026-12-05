/**
 * Action `use:acimaDoTeclado` — mantém uma folha `position: fixed; bottom: 0`
 * inteira acima do teclado virtual do celular.
 *
 * No Safari do iOS (e no Chrome do Android, desde o 108) o teclado encolhe só o
 * viewport VISUAL: o elemento fixo continua preso ao fundo do viewport de
 * layout, ATRÁS do teclado, e os campos de baixo ficam escondidos. A action lê
 * o `visualViewport` e escreve no nó duas custom properties, que o CSS usa:
 *
 * - `--teclado`: quanto do fundo do viewport de layout está coberto (px);
 * - `--visivel`: altura visível (px), para limitar a folha e rolar dentro dela.
 *
 * Com zoom de pinça (`scale > 1`) o viewport visual também encolhe, mas não há
 * teclado: nada é ajustado, senão a folha pularia a cada zoom.
 * Sem `visualViewport` (navegador antigo, teste): no-op.
 *
 * Exemplo:
 *   <div class="folha" use:acimaDoTeclado>…</div>
 *   .folha { bottom: var(--teclado, 0px); max-height: calc(var(--visivel, 100dvh) - 12px); }
 */

interface AcimaDoTecladoReturn {
	destroy(): void;
}

/** Folga abaixo da qual a diferença é arredondamento, não teclado. */
const MINIMO_TECLADO_PX = 1;

/** Escreve `--teclado` e `--visivel` no nó a partir do viewport visual. */
function escreverMedidas(node: HTMLElement, vv: VisualViewport): void {
	const comZoom = vv.scale > 1.01;
	const coberto = comZoom ? 0 : window.innerHeight - vv.height - vv.offsetTop;
	const teclado = coberto > MINIMO_TECLADO_PX ? Math.round(coberto) : 0;
	const visivel = comZoom ? window.innerHeight : Math.round(vv.height);
	node.style.setProperty('--teclado', `${teclado}px`);
	node.style.setProperty('--visivel', `${visivel}px`);
}

/**
 * Aplica o ajuste ao nó enquanto ele estiver montado.
 *
 * @param node Folha fixa no fundo da tela.
 */
export function acimaDoTeclado(node: HTMLElement): AcimaDoTecladoReturn {
	const vv = typeof window === 'undefined' ? null : window.visualViewport;
	if (!vv) return { destroy(): void {} };

	const medir = (): void => escreverMedidas(node, vv);
	medir();
	vv.addEventListener('resize', medir);
	vv.addEventListener('scroll', medir);

	return {
		destroy(): void {
			vv.removeEventListener('resize', medir);
			vv.removeEventListener('scroll', medir);
		}
	};
}
