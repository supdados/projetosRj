<script lang="ts" generics="T extends string">
	/**
	 * Conteúdo das abas de um `ControleSegmentado`, que também troca deslizando
	 * para os lados, como as páginas do iOS: segue o dedo com a aba vizinha
	 * entrando ao lado e, ao soltar, completa ou volta (`utils/deslizeDeAbas`).
	 * Parado, é só o painel da aba escolhida no fluxo da página: nenhum estilo,
	 * nenhum sinal de que desliza.
	 *
	 * Quem escolhe a aba segue sendo o dono (`valor`/`onEscolher`): trocar por
	 * fora é instantâneo. `painel` recebe a aba e se ela está `montada` (à vista,
	 * ou entrando com o gesto): monte o conteúdo pesado só com ela.
	 *
	 * Rolagem: com o começo do conteúdo à vista, a página fica onde está. Com ele
	 * já rolado para fora, a aba entra pelo começo, no alto da tela; se for curta,
	 * o fim da página segura a altura até a pessoa rolar de volta.
	 *
	 * Exemplo:
	 *   <ControleSegmentado controla="projeto-aba" valor={aba} onEscolher={escolher} … />
	 *   <AbasDeslizantes controla="projeto-aba" {abas} valor={aba} onEscolher={escolher}>
	 *     {#snippet painel(aba, montada)}
	 *       {#if aba === 'resumo'}{#if montada}<Resumo />{/if}{:else}<Tarefas />{/if}
	 *     {/snippet}
	 *   </AbasDeslizantes>
	 */
	import { flushSync, untrack, type Snippet } from 'svelte';
	import { deslizeHorizontal } from '$lib/actions/deslizeHorizontal';
	import { prefersReducedMotion } from '$lib/utils/animateHeight';
	import {
		abaVizinha,
		CURVA_DO_ASSENTO,
		deslocamentoDaAba,
		deveTrocarDeAba,
		duracaoDoAssento
	} from '$lib/utils/deslizeDeAbas';
	import { larguraMudou } from '$lib/utils/encaixeNaTela';

	interface Props {
		/** Na ordem do controle segmentado; `rotulo` é o nome acessível do painel. */
		abas: readonly { valor: T; rotulo: string }[];
		valor: T;
		/** Pode ser assíncrono (a aba na URL): a tela não espera por ele. */
		onEscolher: (valor: T) => void | Promise<void>;
		/** Prefixo do id dos painéis, o mesmo do `ControleSegmentado`. */
		controla: string;
		painel: Snippet<[aba: T, montada: boolean]>;
	}

	let { abas, valor, onEscolher, controla, painel }: Props = $props();

	let caixa: HTMLElement;
	let trilho: HTMLElement;

	/** Aba no fluxo da página durante o gesto: dado ou URL nova não a troca no meio. */
	let presa = $state<T | null>(null);
	/** Escolhida pelo gesto, com o `valor` do dono ainda a caminho. */
	let pedida = $state<T | null>(null);
	let vizinha = $state<T | null>(null);
	const atual = $derived(presa ?? pedida ?? valor);
	const indice = $derived(abas.findIndex((aba) => aba.valor === atual));

	// Fora do estado do Svelte: mudam a cada quadro do gesto.
	let largura = 0;
	let andou = 0;
	let assento: { animacao: Animation; destino: T | null } | null = null;
	let pedidos = 0;

	// --- Gesto ----------------------------------------------------------------

	function comecar(): void {
		const { left, top } = caixa.getBoundingClientRect();
		largura = window.innerWidth;
		caixa.style.setProperty('--largura', `${largura}px`);
		caixa.style.setProperty('--margem', `${left}px`);
		caixa.style.setProperty('--topo', `${top}px`);
		presa = atual;
	}

	function mover(dx: number): void {
		if (presa === null) return;
		const proxima = abaVizinha(dx, indice, abas.length);
		const entrando = proxima === null ? null : abas[proxima].valor;
		if (entrando !== vizinha && dx !== 0) {
			vizinha = entrando;
			flushSync();
		}
		andou = deslocamentoDaAba(dx, entrando !== null, largura);
		trilho.style.transform = `translate3d(${andou}px, 0, 0)`;
	}

	function soltar(dx: number, velocidade: number): void {
		if (presa === null) return;
		const troca = vizinha !== null && deveTrocarDeAba(dx, velocidade, largura);
		assentar(troca ? vizinha : null, velocidade);
	}

	/** Leva o conteúdo até a aba de destino (`null` = de volta para a de antes). */
	function assentar(destino: T | null, velocidade: number): void {
		if (presa === null) return;
		if (destino !== null) pedir(destino);
		const fim = destino === null ? 0 : Math.sign(andou) * largura;
		if (fim === andou || prefersReducedMotion()) {
			concluir(destino);
			return;
		}
		const animacao = trilho.animate(
			[trilho.style.transform, `translate3d(${fim}px, 0, 0)`].map((transform) => ({ transform })),
			{
				duration: duracaoDoAssento(fim - andou, velocidade),
				easing: CURVA_DO_ASSENTO,
				fill: 'forwards'
			}
		);
		assento = { animacao, destino };
		animacao.onfinish = terminarAssento;
	}

	/** O controle segmentado muda já ao soltar; se o dono recusar, a aba volta à dele. */
	function pedir(destino: T): void {
		const pedido = ++pedidos;
		pedida = destino;
		void Promise.resolve(onEscolher(destino)).finally(() => {
			if (pedido === pedidos) pedida = null;
		});
	}

	function terminarAssento(): void {
		if (assento) concluir(assento.destino);
	}

	/** Fim do gesto, sempre numa aba inteira: ela entra no fluxo sem sair do lugar na tela. */
	function concluir(destino: T | null): void {
		const entrou = destino === null ? 0 : alturaEmQueEntrou();
		const rolagem = window.scrollY - entrou;
		if (destino !== null) levarOFoco(destino);
		recolher();
		flushSync();
		if (destino !== null) pousar(rolagem);
	}

	/** Tira tudo o que só existe durante o gesto. */
	function recolher(): void {
		assento?.animacao.cancel();
		assento = null;
		presa = null;
		vizinha = null;
		andou = 0;
		trilho.style.transform = '';
	}

	// --- Rolagem e foco ---------------------------------------------------------

	/** Quanto a aba vizinha entrou abaixo do começo do conteúdo (página já rolada). */
	function alturaEmQueEntrou(): number {
		const painelDela = trilho.querySelector(':scope > .vizinha');
		if (!painelDela) return 0;
		return painelDela.getBoundingClientRect().top - trilho.getBoundingClientRect().top;
	}

	/** Rola até `rolagem`; se a aba nova é curta demais para isso, a página guarda a altura. */
	function pousar(rolagem: number): void {
		const raiz = document.documentElement;
		const fimDaTela = rolagem + window.innerHeight;
		if (raiz.scrollHeight < fimDaTela) {
			const topo = caixa.getBoundingClientRect().top + window.scrollY;
			const altura = fimDaTela - topo;
			caixa.style.minHeight = `${altura}px`;
			// O que há abaixo da caixa também conta: desconta o que passou.
			caixa.style.minHeight = `${altura - (raiz.scrollHeight - fimDaTela)}px`;
			window.addEventListener('scroll', aoRolar, { passive: true });
		}
		window.scrollTo({ top: rolagem, behavior: 'instant' });
	}

	/** Rolou de volta até onde a página chega sozinha: a altura guardada sobra. */
	function aoRolar(): void {
		const guardada = caixa.offsetHeight - trilho.offsetHeight;
		const alcance = document.documentElement.scrollHeight - guardada - window.innerHeight;
		if (window.scrollY <= Math.max(0, alcance)) soltarAltura();
	}

	function soltarAltura(): void {
		window.removeEventListener('scroll', aoRolar);
		caixa?.style.removeProperty('min-height');
	}

	/** O foco não some com o painel que sai: segue na aba aberta, como em "Ver todas". */
	function levarOFoco(destino: T): void {
		const saindo = document.getElementById(`${controla}-${atual}`);
		if (!saindo?.contains(document.activeElement)) return;
		document
			.querySelector<HTMLElement>(`[aria-controls="${controla}-${destino}"]`)
			?.focus({ preventScroll: true });
	}

	// --- O que interrompe o gesto -----------------------------------------------

	// O dono trocou de aba no meio (voltar, "Ver"…): vale a dele, na hora.
	$effect.pre(() => {
		const doDono = valor;
		untrack(() => {
			if (presa === null || doDono === presa || doDono === pedida) return;
			pedida = null;
			recolher();
		});
	});

	$effect(() => {
		void atual;
		return soltarAltura;
	});

	$effect(() => {
		let larguraDaTela = window.innerWidth;
		// As barras do Safari também disparam `resize`: só a largura interessa.
		const aoRedimensionar = (): void => {
			if (!larguraMudou(larguraDaTela, window.innerWidth)) return;
			larguraDaTela = window.innerWidth;
			if (assento) terminarAssento();
			else if (presa !== null) concluir(null);
		};
		window.addEventListener('resize', aoRedimensionar);
		return () => {
			window.removeEventListener('resize', aoRedimensionar);
			assento?.animacao.cancel();
		};
	});
</script>

<div
	bind:this={caixa}
	class="caixa"
	class:movendo={presa !== null}
	use:deslizeHorizontal={{
		aoTocar: terminarAssento,
		aoComecar: comecar,
		aoMover: mover,
		aoSoltar: soltar,
		aoCancelar: () => assentar(null, 0)
	}}
>
	<div bind:this={trilho} class="trilho">
		{#each abas as aba, i (aba.valor)}
			{@const entrando = aba.valor === vizinha}
			{@const montada = entrando || aba.valor === atual}
			<div
				id={`${controla}-${aba.valor}`}
				class="painel"
				class:vizinha={entrando}
				class:antes={i < indice}
				role="tabpanel"
				aria-label={aba.rotulo}
				aria-hidden={entrando ? 'true' : undefined}
				hidden={!montada}
			>
				{@render painel(aba.valor, montada)}
			</div>
		{/each}
	</div>
</div>

<style>
	/* A margem do primeiro filho não atravessa o painel: parado e deslizando, o
	   conteúdo começa no mesmo ponto. */
	.painel:not([hidden]) {
		display: flow-root;
	}
	/* De borda a borda, para a vizinha vir da beirada da tela sem alargar a
	   página; `clip` só na horizontal, sem cortar nada em cima nem embaixo. */
	.caixa.movendo {
		margin-inline: calc(-1 * var(--margem));
		padding-inline: var(--margem);
		overflow-x: clip;
	}
	.movendo .trilho {
		position: relative;
		will-change: transform;
	}
	/* Alinhada à atual; com a página rolada, começa no alto da tela (16 abaixo da
	   barra de status, o respiro do controle segmentado). */
	.painel.vizinha {
		position: absolute;
		top: max(0px, calc(env(safe-area-inset-top) + 16px - var(--topo)));
		left: var(--largura);
		width: 100%;
	}
	.painel.vizinha.antes {
		left: calc(-1 * var(--largura));
	}
</style>
