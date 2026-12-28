/**
 * Lê o deslize horizontal de UM dedo sobre um conteúdo que rola na vertical e
 * avisa quem desenha. Rolagem, diagonal, pinça e toque comum seguem do
 * navegador: até o gesto se provar horizontal, nada é impedido.
 *
 * Eventos de TOQUE, e não de ponteiro: só o `touchmove` impedido segura a
 * rolagem no iPhone. O ouvinte fica no documento, para o gesto valer também no
 * vazio abaixo de um conteúdo curto.
 *
 * Fica de fora o que começa na beirada do "voltar", em campos, no que já rola
 * ou arrasta na horizontal e no que está por cima (folhas, menus, barra fixa).
 *
 * Exemplo:
 *   <div use:deslizeHorizontal={{ aoTocar, aoComecar, aoMover, aoSoltar, aoCancelar }}>…</div>
 */
import {
	BEIRADA_DO_VOLTAR_PX,
	direcaoDoGesto,
	velocidadeAoSoltar,
	type AmostraDoDedo
} from '$lib/utils/deslizeDeAbas';

export interface OuvintesDoDeslize {
	/** Um dedo encostou, em qualquer lugar da tela, antes de se saber o gesto. */
	aoTocar(): void;
	/** O gesto é horizontal: daqui em diante a página não rola. */
	aoComecar(): void;
	/** `dx` contado de onde o gesto se decidiu, para o conteúdo não dar um salto. */
	aoMover(dx: number): void;
	aoSoltar(dx: number, velocidade: number): void;
	/** O sistema tomou o toque ou entrou um segundo dedo. */
	aoCancelar(): void;
}

interface Gesto {
	alvo: Element;
	dedo: number;
	x: number;
	y: number;
	horizontal: boolean;
	amostras: AmostraDoDedo[];
}

const DE_FORA =
	'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [draggable="true"], [role="slider"], dialog, [role="dialog"]';
/** Com a tela ampliada (pinça), deslizar é passear por ela. */
const ESCALA_AMPLIADA = 1.01;

function rolaNaHorizontal(elemento: Element, estilo: CSSStyleDeclaration): boolean {
	return /auto|scroll/.test(estilo.overflowX) && elemento.scrollWidth > elemento.clientWidth;
}

/** Algo entre o alvo e o conteúdo tem gesto próprio ou está por cima dele. */
function temGestoProprio(alvo: Element, conteudo: Element): boolean {
	if (alvo.closest(DE_FORA)) return true;
	for (let no: Element | null = alvo; no && no !== conteudo; no = no.parentElement) {
		const estilo = getComputedStyle(no);
		if (estilo.position === 'fixed' || rolaNaHorizontal(no, estilo)) return true;
	}
	return false;
}

/** No conteúdo, ou no fundo da página abaixo do começo dele. */
function comecaNoConteudo(alvo: Element, y: number, conteudo: Element): boolean {
	if (conteudo.contains(alvo)) return !temGestoProprio(alvo, conteudo);
	return alvo.contains(conteudo) && y >= conteudo.getBoundingClientRect().top;
}

export function deslizeHorizontal(
	conteudo: HTMLElement,
	ouvintes: OuvintesDoDeslize
): { destroy(): void } {
	let gesto: Gesto | null = null;

	function largar(): void {
		gesto?.alvo.removeEventListener('touchmove', seSaiuDaTela);
		gesto?.alvo.removeEventListener('touchend', seSaiuDaTela);
		gesto?.alvo.removeEventListener('touchcancel', seSaiuDaTela);
		gesto = null;
	}

	function cancelar(): void {
		const andava = gesto?.horizontal;
		largar();
		if (andava) ouvintes.aoCancelar();
	}

	function aoEncostar(evento: TouchEvent): void {
		cancelar();
		if (evento.touches.length !== 1) return;
		ouvintes.aoTocar();
		const [toque] = evento.touches;
		const alvo = evento.target;
		if (!(alvo instanceof Element) || toque.clientX < BEIRADA_DO_VOLTAR_PX) return;
		if ((window.visualViewport?.scale ?? 1) > ESCALA_AMPLIADA) return;
		if (!comecaNoConteudo(alvo, toque.clientY, conteudo)) return;
		gesto = {
			alvo,
			dedo: toque.identifier,
			x: toque.clientX,
			y: toque.clientY,
			horizontal: false,
			amostras: []
		};
		alvo.addEventListener('touchmove', seSaiuDaTela, { passive: false });
		alvo.addEventListener('touchend', seSaiuDaTela);
		alvo.addEventListener('touchcancel', seSaiuDaTela);
	}

	/** Falso quando o gesto é da página (e aí ele não volta a ser nosso). */
	function decidir(evento: TouchEvent, atual: Gesto, toque: Touch): boolean {
		const direcao = direcaoDoGesto(toque.clientX - atual.x, toque.clientY - atual.y);
		if (direcao === 'indecisa') return false;
		if (direcao === 'outra' || !evento.cancelable) {
			largar();
			return false;
		}
		atual.horizontal = true;
		atual.x = toque.clientX;
		ouvintes.aoComecar();
		return true;
	}

	function aoArrastar(evento: TouchEvent): void {
		const atual = gesto;
		const toque = [...evento.changedTouches].find((t) => t.identifier === atual?.dedo);
		if (!atual || !toque) return;
		if (!atual.horizontal && !decidir(evento, atual, toque)) return;
		if (evento.cancelable) evento.preventDefault();
		atual.amostras.push({ x: toque.clientX, t: evento.timeStamp });
		ouvintes.aoMover(toque.clientX - atual.x);
	}

	function aoLevantar(evento: TouchEvent): void {
		const atual = gesto;
		largar();
		if (!atual?.horizontal) return;
		// Sem isto, soltar em cima de uma linha poderia abri-la.
		if (evento.cancelable) evento.preventDefault();
		const ultima = atual.amostras[atual.amostras.length - 1];
		const velocidade = velocidadeAoSoltar(atual.amostras, evento.timeStamp);
		ouvintes.aoSoltar(ultima.x - atual.x, velocidade);
	}

	/**
	 * Os eventos seguem saindo do elemento tocado mesmo depois que ele é trocado
	 * por dado novo, mas aí não chegam mais ao documento: o gesto ficaria no meio.
	 */
	function seSaiuDaTela(evento: Event): void {
		if (gesto?.alvo.isConnected) return;
		if (evento.type === 'touchmove') aoArrastar(evento as TouchEvent);
		else if (evento.type === 'touchend') aoLevantar(evento as TouchEvent);
		else cancelar();
	}

	document.addEventListener('touchstart', aoEncostar, { passive: true });
	document.addEventListener('touchmove', aoArrastar, { passive: false });
	document.addEventListener('touchend', aoLevantar, { passive: false });
	document.addEventListener('touchcancel', cancelar);

	return {
		destroy() {
			largar();
			document.removeEventListener('touchstart', aoEncostar);
			document.removeEventListener('touchmove', aoArrastar);
			document.removeEventListener('touchend', aoLevantar);
			document.removeEventListener('touchcancel', cancelar);
		}
	};
}
