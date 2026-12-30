/** A prévia cresce e vira janela, e o documento vai da miniatura para a mesa. */

import type { Caixa } from '$lib/documentos/leitor/leitor.svelte';

export const PESO = 'cubic-bezier(.25,.9,.25,1)';
export const VOLTA = 'cubic-bezier(.35,0,.15,1)';
/** A janela que veio da prévia sai no lugar, no ritmo em que a prévia sai. */
const SAIR_MS = 160;
export const calmo = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

const SOMBRA_DA_PREVIA = '0 0 0 1px rgba(28,30,33,.1),0 12px 32px rgba(28,30,33,.16)';
const SOMBRA_DA_JANELA = '0 0 0 1px rgba(28,30,33,.1),0 28px 80px rgba(6,12,18,.34)';

/** O recorte que mostra só a área `menor` de uma caixa `maior`. */
function recorte(menor: Caixa, maior: Caixa): string {
	const lados = [
		menor.top - maior.top,
		maior.left + maior.width - menor.left - menor.width,
		maior.top + maior.height - menor.top - menor.height,
		menor.left - maior.left
	];
	return `inset(${lados.map((lado) => `${lado}px`).join(' ')} round 12px)`;
}

export class Movimento {
	readonly #tela: HTMLElement;
	/** Só a sombra: a janela vai recortada, e o recorte levaria a sombra junto. */
	readonly #casca: HTMLElement;
	#ativas: Animation[] = [];
	#sobras: Element[] = [];
	#fim: (() => void) | null = null;

	constructor(tela: HTMLElement, casca: HTMLElement) {
		this.#tela = tela;
		this.#casca = casca;
	}

	get andando(): boolean {
		return this.#ativas.length > 0;
	}

	/** Leva o que estiver no meio do caminho até o fim, já com a limpeza. */
	terminar(): void {
		if (!this.andando) return;
		const [fim, ativas, sobras] = [this.#fim, this.#ativas, this.#sobras];
		this.#fim = null;
		this.#ativas = [];
		this.#sobras = [];
		this.#casca.style.display = 'none';
		fim?.();
		ativas.forEach((animacao) => animacao.cancel());
		sobras.forEach((no) => no.remove());
	}

	/** Volta pelo mesmo caminho, a partir do ponto em que está. */
	inverter(fim: () => void): void {
		this.#fim = fim;
		this.#ativas.forEach((animacao) => animacao.reverse());
	}

	animar(no: Element | null, quadros: Keyframe[], dur: number, opcoes: KeyframeAnimationOptions = {}): void {
		if (!no) return;
		this.#ativas.push(no.animate(quadros, { duration: dur, easing: PESO, fill: 'both', ...opcoes }));
	}

	comecar(dur: number, fim: () => void): void {
		this.#fim = fim;
		const parado = { outlineColor: 'transparent' };
		const relogio = this.#casca.animate([parado, parado], { duration: dur, fill: 'both' });
		this.#ativas.push(relogio);
		// O fim de um movimento já trocado por outro não pode encerrar o novo.
		relogio.onfinish = () => this.#ativas.includes(relogio) && this.terminar();
	}

	/** Tudo se apaga onde está, mesmo no meio da abertura. */
	sumir(janela: HTMLElement | null, fim: () => void): void {
		const parada = !this.andando;
		this.#ativas.forEach((animacao) => animacao.pause());
		const opcoes = { easing: 'ease-in' };
		this.animar(this.#tela, [{ opacity: 1 }, { opacity: 0 }], SAIR_MS, opcoes);
		const recuo = [{ transform: 'none' }, { transform: 'scale(.985)' }];
		if (parada) this.animar(janela, recuo, SAIR_MS, opcoes);
		this.comecar(SAIR_MS, fim);
	}

	/** Uma cópia da miniatura vai de um lugar ao outro, por cima de tudo. */
	voar(src: string, de: Caixa, para: Caixa, dur: number, curva: string): void {
		const t = this.#tela.getBoundingClientRect();
		const grande = de.width > para.width ? de : para;
		const imagem = new Image();
		Object.assign(imagem, { src, alt: '', className: 'voo' });
		Object.assign(imagem.style, { width: `${grande.width}px`, height: `${grande.height}px` });
		const em = (r: Caixa): Keyframe => ({
			transform: `translate(${r.left - t.left}px,${r.top - t.top}px) scale(${r.width / grande.width},${r.height / grande.height})`
		});
		this.#tela.append(imagem);
		this.#sobras.push(imagem);
		this.animar(imagem, [em(de), em(para)], dur, { easing: curva });
	}

	/** A moldura (sombra) e o recorte da janela andam juntos. */
	moldura(janela: HTMLElement, menor: Caixa, abrindo: boolean, dur: number, curva: string): void {
		const t = this.#tela.getBoundingClientRect();
		const maior = janela.getBoundingClientRect();
		const lado = (r: Caixa, boxShadow: string): Keyframe => ({
			left: `${r.left - t.left}px`,
			top: `${r.top - t.top}px`,
			width: `${r.width}px`,
			height: `${r.height}px`,
			boxShadow
		});
		const lados = [lado(menor, SOMBRA_DA_PREVIA), lado(maior, SOMBRA_DA_JANELA)];
		const cortes = [{ clipPath: recorte(menor, maior) }, { clipPath: recorte(maior, maior) }];
		this.#casca.style.display = 'block';
		this.animar(this.#casca, abrindo ? lados : lados.reverse(), dur, { easing: curva });
		this.animar(janela, abrindo ? cortes : cortes.reverse(), dur, { easing: curva });
	}
}

/** `animate:acomodar` — os itens que ficam vão para o lugar novo quando um entra ou sai. */
export function acomodar(
	_no: Element,
	{ from, to }: { from: DOMRect; to: DOMRect }
): { duration: number; easing: (t: number) => number; css: (t: number, u: number) => string } {
	const [x, y] = [from.left - to.left, from.top - to.top];
	const parado = calmo() || (!x && !y);
	return {
		duration: parado ? 0 : 240,
		easing: (t) => 1 - (1 - t) ** 4,
		css: (_t, u) => `transform:translate(${x * u}px,${y * u}px)`
	};
}

/** `in:surgir` — item que acabou de entrar na lista. */
export function surgir(_no: Element): { duration: number; easing: (t: number) => number; css: (t: number) => string } {
	return {
		duration: calmo() ? 0 : 200,
		easing: (t) => 1 - (1 - t) ** 4,
		css: (t) => `opacity:${t};transform:scale(${0.9 + 0.1 * t})`
	};
}
