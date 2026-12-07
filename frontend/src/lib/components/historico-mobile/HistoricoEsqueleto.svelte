<script lang="ts">
	/**
	 * Carregando do Histórico no celular: o título de um dia e um cartão com
	 * três eventos em cinza, no formato da lista, para a tela não pular quando
	 * os dados chegam. O texto do drawer do desktop vai para o leitor de tela.
	 *
	 * Exemplo: `{#if estado === 'carregando'}<HistoricoEsqueleto />{/if}`
	 */
</script>

<div class="esqueleto" aria-hidden="true">
	<span class="cinza dia-cinza"></span>
	<span class="cartao-cinza">
		{#each [0, 1, 2] as indice (indice)}
			<span class="evento-cinza">
				<span class="cinza curta"></span>
				<span class="cinza larga"></span>
				<span class="cinza media"></span>
			</span>
		{/each}
	</span>
</div>
<p class="sr-only" role="status">Carregando histórico…</p>

<style>
	.esqueleto {
		display: flex;
		flex-direction: column;
	}
	.cinza {
		display: block;
		height: 14px;
		border-radius: 4px;
		background: var(--ds-color-neutral-200);
	}
	/* Ocupa a altura do título do dia (25 + 8): o cartão não pula. */
	.dia-cinza {
		width: 30%;
		height: 20px;
		margin: 3px 0 10px;
	}
	.cartao-cinza {
		display: flex;
		flex-direction: column;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
	}
	.evento-cinza {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 14px 16px;
	}
	.cartao-cinza .cinza {
		background: var(--ds-color-neutral-100);
	}
	.cinza.curta {
		width: 38%;
		height: 12px;
	}
	.cinza.larga {
		width: 86%;
		height: 17px;
	}
	.cinza.media {
		width: 30%;
	}
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}
</style>
