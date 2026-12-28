<script lang="ts">
	/**
	 * Cartão de texto livre do Resumo do projeto (descrição, observação): 3 linhas
	 * e, só quando o texto passa delas, "Ler mais", que o abre no próprio cartão
	 * ("Ler menos" recolhe sem o cartão fugir da tela, como o topo da etapa).
	 *
	 * Exemplo:
	 *   <CartaoDeTexto texto={descricao} />
	 */
	import { tick } from 'svelte';
	import { rolagemAoAlternarTexto } from '$lib/utils/topoDoDetalheMobile';

	interface Props {
		texto: string;
	}

	let { texto }: Props = $props();

	let cartao: HTMLElement;
	let paragrafo = $state<HTMLParagraphElement | null>(null);
	let largura = $state(0);
	let aberto = $state(false);
	let cortado = $state(false);

	// Medido: o texto e a largura (girar a tela) mudam o corte.
	$effect(() => {
		void texto;
		void largura;
		if (!paragrafo || aberto) return;
		cortado = paragrafo.scrollHeight > paragrafo.clientHeight + 1;
	});

	async function alternar(): Promise<void> {
		const topoAntes = cartao.getBoundingClientRect().top;
		aberto = !aberto;
		await tick();
		const ajuste = rolagemAoAlternarTexto({
			topoAntes,
			topoDepois: cartao.getBoundingClientRect().top,
			recolheu: !aberto,
			margem: parseFloat(getComputedStyle(cartao).scrollMarginTop) || 0
		});
		if (ajuste !== 0) window.scrollBy(0, ajuste);
	}
</script>

<div class="cartao" bind:this={cartao} bind:clientWidth={largura}>
	<p class="texto" class:cortado={!aberto} bind:this={paragrafo}>{texto}</p>
	{#if cortado || aberto}
		<button type="button" class="ler-mais" aria-expanded={aberto} onclick={alternar}>
			{aberto ? 'Ler menos' : 'Ler mais'}
		</button>
	{/if}
</div>

<style>
	.cartao {
		padding: 14px 16px;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		scroll-margin-top: calc(env(safe-area-inset-top, 0px) + 12px);
	}
	.texto {
		margin: 0;
		font-size: 17px;
		line-height: 23px;
		white-space: pre-line;
		overflow-wrap: anywhere;
	}
	.cortado {
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.ler-mais {
		min-height: 44px;
		margin: -6px 0 -12px;
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--ds-color-primary-600);
		font: inherit;
		font-size: 17px;
	}
	.ler-mais:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 12px;
	}
</style>
