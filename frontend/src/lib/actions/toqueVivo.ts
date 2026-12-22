/**
 * Vida curta dos ícones pequenos do Início (atalhos e capas de coleção): avisa o
 * componente quando o toque firma. Não segura a navegação.
 *
 * Exemplo:
 *   <a use:toqueVivo={(ativo) => (vivo = ativo)}>…</a>
 *   <div use:crescerNaPrimeiraVez={colecao.id}>…</div>
 */
import { prefersReducedMotion } from '$lib/utils/animateHeight';

/** A rolagem cancela o toque antes disso. */
const ESPERA_DO_TOQUE_MS = 50;
/** Dura mais que as animações do CSS (até 420ms) e deixa o visto ser lido. */
const VIDA_MS = 600;

/**
 * Chama `aoMudar(true)` quando o toque firma e `aoMudar(false)` depois de
 * `VIDA_MS`, com ou sem o dedo na tela: o ícone nunca fica preso. Se o toque
 * vira rolagem (`pointercancel`), volta na hora.
 */
export function toqueVivo(no: HTMLElement, aoMudar: (ativo: boolean) => void): { destroy(): void } {
	let espera: number | undefined;
	let vida: number | undefined;

	function limpar(): void {
		clearTimeout(espera);
		clearTimeout(vida);
		espera = undefined;
		vida = undefined;
	}
	function apagar(): void {
		limpar();
		aoMudar(false);
	}
	function acender(): void {
		limpar();
		aoMudar(true);
		vida = window.setTimeout(apagar, VIDA_MS);
	}
	function aoTocar(evento: PointerEvent): void {
		if (!evento.isPrimary || evento.button !== 0) return;
		apagar();
		espera = window.setTimeout(acender, ESPERA_DO_TOQUE_MS);
	}
	/** Toque mais rápido que a espera: acende ao soltar. */
	function aoSoltar(): void {
		if (espera !== undefined) acender();
	}
	/** `detail` 0 = teclado ou leitor de tela, que não passam pelo dedo. */
	function aoClicar(evento: MouseEvent): void {
		if (evento.detail === 0) acender();
	}

	no.addEventListener('pointerdown', aoTocar);
	no.addEventListener('pointerup', aoSoltar);
	no.addEventListener('pointercancel', apagar);
	no.addEventListener('click', aoClicar);

	return {
		destroy() {
			limpar();
			no.removeEventListener('pointerdown', aoTocar);
			no.removeEventListener('pointerup', aoSoltar);
			no.removeEventListener('pointercancel', apagar);
			no.removeEventListener('click', aoClicar);
		}
	};
}

const CRESCER_MS = 500;
/** Coleções cuja barra já cresceu nesta sessão. */
const crescidas = new Set<number>();

/**
 * O filho do elemento cresce da esquerda na primeira vez que o elemento entra
 * na tela. Observa o pai, que não encolhe: com `scaleX(0)` o filho não tem área.
 */
export function crescerNaPrimeiraVez(no: HTMLElement, id: number): { destroy(): void } | void {
	const barra = no.firstElementChild;
	if (!(barra instanceof HTMLElement) || crescidas.has(id) || prefersReducedMotion()) return;

	barra.style.transform = 'scaleX(0)';
	const observador = new IntersectionObserver((entradas) => {
		if (!entradas.some((entrada) => entrada.isIntersecting)) return;
		observador.disconnect();
		crescidas.add(id);
		barra.style.transform = '';
		barra.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], {
			duration: CRESCER_MS,
			easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
		});
	});
	observador.observe(no);

	return { destroy: () => observador.disconnect() };
}
