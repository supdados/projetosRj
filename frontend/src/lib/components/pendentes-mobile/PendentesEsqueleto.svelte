<script lang="ts">
	/**
	 * Carregando de Pendentes no celular: três grupos cinza no formato da lista
	 * (título e dado do projeto sobre o fundo, linha de etapa no cartão branco),
	 * para a tela não pular quando os dados chegam.
	 *
	 * Exemplo: `{#if estado === 'carregando'}<PendentesEsqueleto />{/if}`
	 */
</script>

<div class="esqueletos" aria-hidden="true">
	{#each [0, 1, 2] as indice (indice)}
		<div class="esqueleto">
			<span class="cinza titulo-cinza"></span>
			<span class="cinza dado-cinza"></span>
			<span class="cartao-cinza">
				<span class="cinza larga"></span>
				<span class="cinza curta"></span>
			</span>
		</div>
	{/each}
</div>
<p class="sr-only">Carregando projetos pendentes…</p>

<style>
	.esqueletos {
		display: flex;
		flex-direction: column;
		gap: 24px;
	}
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
	.titulo-cinza {
		width: 70%;
		height: 20px;
	}
	.dado-cinza {
		width: 36%;
		margin: 8px 0 12px;
	}
	.cartao-cinza {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 16px;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
	}
	.cartao-cinza .cinza {
		background: var(--ds-color-neutral-100);
	}
	.cinza.larga {
		width: 80%;
		height: 17px;
	}
	.cinza.curta {
		width: 44%;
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
