<script lang="ts">
	/**
	 * A miniatura do documento citado na Observação, ao parar o mouse na citação ou chegar nela pelo
	 * Tab. Escuta a página inteira: a citação é a mesma na leitura, no cartão expandido e dentro do
	 * editor, e nenhum dos três precisa saber disto.
	 */
	import { onDestroy } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import type { DocumentoNaTela } from '$lib/documentos/tipos';
	import Papel from './documentos/Papel.svelte';
	import { caixaDoPapel, lugarDoCartao, paraMostrar, type Area } from './lugarDaMiniatura';
	import { noCorpo } from './noCorpo';

	interface Props {
		documentos: readonly DocumentoNaTela[];
	}

	let { documentos }: Props = $props();

	const CITACAO = '.obs-rica .mencao[data-tipo="documento"]';
	const ESPERA_MS = 250;
	/** Respiro e borda do cartão, dos dois lados. */
	const MOLDURA = 22;

	/** Onde o mouse ou o foco está; continua valendo depois que o cartão some por clique ou tecla. */
	let citacao: HTMLElement | null = null;
	let relogio: ReturnType<typeof setTimeout> | undefined;
	let aberto = $state.raw<{ id: number; em: Area } | null>(null);
	let cartao = $state<HTMLElement | null>(null);

	/** Guardadas para a segunda vez aparecer na hora. */
	const vistas = new Map<string, HTMLImageElement>();
	const quebradas = new SvelteSet<string>();

	const achar = (id: number | undefined): DocumentoNaTela | undefined =>
		documentos.find((d) => d.id === id);
	const documento = $derived.by(() => {
		const achado = achar(aberto?.id);
		return achado && paraMostrar(achado, quebradas);
	});
	const janela = (): { width: number; height: number } => ({ width: innerWidth, height: innerHeight });
	const caixa = $derived(
		aberto && caixaDoPapel(!!documento?.url_miniatura, aberto.em, janela(), MOLDURA)
	);

	$effect(() => {
		void documento;
		if (!cartao || !aberto) return;
		const tamanho = { width: cartao.offsetWidth, height: cartao.offsetHeight };
		const { left, top, acima } = lugarDoCartao(aberto.em, tamanho, janela());
		Object.assign(cartao.style, { left: `${left}px`, top: `${top}px` });
		cartao.classList.toggle('acima', acima);
	});

	const citacaoDe = (alvo: EventTarget | null): HTMLElement | null =>
		alvo instanceof Element ? alvo.closest<HTMLElement>(CITACAO) : null;

	function adiantar(url: string | null | undefined): void {
		if (!url || vistas.has(url)) return;
		const imagem = new Image();
		vistas.set(url, imagem);
		imagem.onload = () => quebradas.delete(url);
		imagem.onerror = () => {
			vistas.delete(url); // da próxima vez tenta de novo
			quebradas.add(url);
		};
		imagem.src = url;
	}

	/** Citação quebrada em duas linhas são dois pedaços: vale o que está sob o mouse. */
	function pedaco(no: HTMLElement, y?: number): Area {
		const pedacos = [...no.getClientRects()].filter((r) => r.width > 0);
		const sob = pedacos.find((r) => y !== undefined && y >= r.top && y <= r.bottom);
		return sob ?? pedacos[0] ?? no.getBoundingClientRect();
	}

	let mostrar = (): void => undefined;
	function esperar(nova: HTMLElement, y?: number): void {
		fechar();
		citacao = nova;
		const id = Number(nova.dataset.id);
		adiantar(achar(id)?.url_miniatura);
		mostrar = () => {
			relogio = undefined;
			if (nova.isConnected) aberto = { id, em: pedaco(nova, y) };
		};
		relogio = setTimeout(mostrar, ESPERA_MS);
	}

	function fechar(): void {
		clearTimeout(relogio);
		relogio = undefined;
		aberto = null;
	}

	function esquecer(): void {
		fechar();
		citacao = null;
	}

	// --- Mouse e teclado ----------------------------------------------------------

	let aperto: PointerEvent | null = null;
	let chegouPeloTab = false;

	/** Com o mouse parado desde o clique, é a janela do documento que saiu de cima dele. */
	const semMover = (e: PointerEvent): boolean =>
		aperto?.clientX === e.clientX && aperto.clientY === e.clientY;

	function entrar(evento: PointerEvent): void {
		const nova = citacaoDe(evento.target);
		if (!nova || nova === citacao || evento.pointerType === 'touch') return;
		if (evento.buttons === 0 && !semMover(evento)) esperar(nova, evento.clientY);
	}

	function sair({ target, relatedTarget }: PointerEvent | FocusEvent): void {
		if (!citacao?.contains(target as Node) || citacao.contains(relatedTarget as Node | null)) return;
		esquecer();
	}

	/** Só pelo Tab: o foco que volta à citação quando a janela fecha não pede miniatura. */
	function focar({ target }: FocusEvent): void {
		const nova = chegouPeloTab ? citacaoDe(target) : null;
		if (nova) esperar(nova);
	}

	function apertar(evento: PointerEvent): void {
		aperto = evento;
		chegouPeloTab = false;
		fechar();
	}

	function teclar({ key }: KeyboardEvent): void {
		chegouPeloTab = key === 'Tab';
		fechar();
	}

	/** O Tab pode rolar o texto até a citação: a espera recomeça, em vez de acabar. */
	function rolar(): void {
		const esperando = relogio !== undefined;
		fechar();
		if (esperando) relogio = setTimeout(mostrar, ESPERA_MS);
	}

	onDestroy(fechar);
</script>

<svelte:window onresize={fechar} onblur={fechar} />
<svelte:document
	onpointerover={entrar}
	onpointerout={sair}
	onfocusin={focar}
	onfocusout={sair}
	onpointerdowncapture={apertar}
	onkeydowncapture={teclar}
	onscrollcapture={rolar}
/>

{#if documento && caixa}
	<!-- O nome já está na citação: para o leitor de tela, isto não acrescenta nada. -->
	<div bind:this={cartao} class="cartao" class:so-arte={!documento.url_miniatura} aria-hidden="true" use:noCorpo>
		<Papel {documento} larg={caixa.width} alt={caixa.height} />
	</div>
{/if}

<style>
	/* A mesma caixa da lista de menções. Sem receber o mouse, nunca fica entre ele e a citação. */
	.cartao {
		--de: -4px;
		position: fixed;
		left: 0;
		top: 0;
		z-index: calc(var(--ds-z-modal, 1050) + 1);
		padding: 10px;
		border: 1px solid var(--ds-color-border-base);
		border-radius: 8px;
		background: var(--ds-color-surface-base);
		box-shadow: 0 8px 24px rgb(28 30 33 / 0.16);
		pointer-events: none;
		animation: surgir 0.12s ease-out;
	}
	.cartao:global(.acima) {
		--de: 4px;
	}
	.so-arte {
		--selo-so: 56px;
	}
	@keyframes surgir {
		from {
			opacity: 0;
			transform: translateY(var(--de));
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.cartao {
			animation: none;
		}
	}
</style>
