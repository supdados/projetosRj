<script lang="ts">
	/**
	 * Carregando de uma lista em cartão: linhas cinza no formato da `LinhaLista`
	 * (rótulo e, com `comDetalhe`, a 2ª linha). `anuncio` só vai ao leitor de tela.
	 *
	 * Exemplo: `<EsqueletoLinhas linhas={8} comDetalhe anuncio="Carregando usuários…" />`
	 */
	interface Props {
		linhas?: number;
		comDetalhe?: boolean;
		anuncio: string;
	}

	let { linhas = 4, comDetalhe = false, anuncio }: Props = $props();
</script>

<div class="cartao" aria-hidden="true">
	{#each { length: linhas } as _, indice (indice)}
		<span class="linha">
			<span class="cinza rotulo" class:curto={indice % 2 === 1}></span>
			{#if comDetalhe}<span class="cinza detalhe"></span>{/if}
		</span>
	{/each}
</div>
<p class="sr-only" role="status">{anuncio}</p>

<style>
	.cartao {
		display: flex;
		flex-direction: column;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	.linha {
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 8px;
		min-height: 50px;
		padding: 12px 16px;
	}
	.cinza {
		display: block;
		border-radius: 4px;
		background: var(--ds-color-neutral-100);
	}
	.rotulo {
		width: 64%;
		height: 16px;
	}
	.rotulo.curto {
		width: 48%;
	}
	.detalhe {
		width: 38%;
		height: 13px;
	}
</style>
