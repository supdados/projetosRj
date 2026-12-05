/**
 * Action `use:sombraAoRolar` — liga uma classe no topo fixo quando a página
 * (o documento) rolou: o conteúdo passa por baixo dele e, sem a sombra, o
 * texto parece cortado na borda.
 *
 * A rolagem é limitada ao intervalo real (`rolagemLimitada`): no rebote do iOS
 * o `scrollY` passa do fim e a sombra piscaria.
 *
 * Exemplo:
 *   <header class="topo" use:sombraAoRolar={'sombra'}>…</header>
 *   (CSS: `.topo:global(.sombra) { box-shadow: … }` — a classe entra por JS)
 */

import { rolagemLimitada } from '$lib/utils/encaixeNaTela';

/** Rolagem mínima (px) para contar como "rolou" — ignora tremidas de 1–2px. */
const ROLAGEM_MINIMA_PX = 4;

interface SombraReturn {
	destroy(): void;
}

export function sombraAoRolar(node: HTMLElement, classe: string): SombraReturn {
	let agendado = false;

	function atualizar(): void {
		agendado = false;
		const maxima = document.documentElement.scrollHeight - window.innerHeight;
		node.classList.toggle(classe, rolagemLimitada(window.scrollY, maxima) > ROLAGEM_MINIMA_PX);
	}

	function aoRolar(): void {
		if (agendado) return;
		agendado = true;
		requestAnimationFrame(atualizar);
	}

	atualizar();
	window.addEventListener('scroll', aoRolar, { passive: true });
	window.addEventListener('resize', aoRolar);

	return {
		destroy(): void {
			window.removeEventListener('scroll', aoRolar);
			window.removeEventListener('resize', aoRolar);
		}
	};
}
