<script lang="ts">
	/**
	 * Lista do Histórico do projeto no celular: um grupo por dia ("Hoje",
	 * "Ontem", "16/11/2026", o agrupamento do drawer do desktop), cada um com o
	 * título 20 bold e um cartão branco com os eventos do dia.
	 *
	 * O histórico chega inteiro da API (pode passar de 600 eventos); a tela
	 * mostra os primeiros e pede mais (`onMais`) quando o fim da lista se
	 * aproxima, para não montar centenas de linhas de uma vez no celular.
	 *
	 * Exemplo: `<HistoricoListaMobile grupos={grupos} temMais={limite < total} onMais={crescer} />`
	 */
	import { untrack } from 'svelte';
	import type { GrupoDoDia } from '$lib/utils/historicoMobile';
	import HistoricoEventoMobile from './HistoricoEventoMobile.svelte';

	interface Props {
		grupos: GrupoDoDia[];
		temMais: boolean;
		onMais: () => void;
	}

	let { grupos, temMais, onMais }: Props = $props();

	let sentinela = $state<HTMLElement | null>(null);

	// Fim da lista à vista: mais eventos. Recriar o observador a cada lote refaz
	// a checagem (lote curto deixa a sentinela visível sem novo evento).
	$effect(() => {
		const alvo = sentinela;
		void grupos;
		if (!alvo || typeof IntersectionObserver === 'undefined') return;
		const observador = new IntersectionObserver(
			(entradas) => {
				if (entradas.some((entrada) => entrada.isIntersecting)) untrack(onMais);
			},
			{ rootMargin: '0px 0px 800px 0px' }
		);
		observador.observe(alvo);
		return () => observador.disconnect();
	});
</script>

<div class="dias">
	{#each grupos as grupo, indice (grupo.chave)}
		<section class="dia" aria-labelledby={`historico-dia-${indice}`}>
			<h2 class="titulo-dia" id={`historico-dia-${indice}`}>{grupo.rotulo}</h2>
			<ol class="cartao">
				{#each grupo.eventos as evento (evento.id)}
					<HistoricoEventoMobile {evento} />
				{/each}
			</ol>
		</section>
	{/each}
</div>
{#if temMais}
	<div class="sentinela" bind:this={sentinela} aria-hidden="true"></div>
{/if}

<style>
	.dias {
		display: flex;
		flex-direction: column;
		gap: 24px;
	}
	.titulo-dia {
		margin: 0 0 8px;
		font-size: 20px;
		line-height: 25px;
		font-weight: 700;
		letter-spacing: 0;
		font-variant-numeric: tabular-nums;
	}
	.cartao {
		margin: 0;
		padding: 0;
		list-style: none;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	.sentinela {
		height: 1px;
	}
</style>
