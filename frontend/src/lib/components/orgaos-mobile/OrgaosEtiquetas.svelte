<script lang="ts">
	/**
	 * Etiquetas neutras à direita da unidade (ENTE, "não oficial", "inativa"). Mais
	 * de uma empilha: lado a lado, nos níveis fundos, comeriam a sigla.
	 */
	interface Props {
		etiquetas: string[];
	}

	let { etiquetas }: Props = $props();
</script>

{#if etiquetas.length > 0}
	<span class="etiquetas">
		{#each etiquetas as etiqueta (etiqueta)}<span class="etiqueta">{etiqueta}</span>{/each}
	</span>
{/if}

<style>
	.etiquetas {
		flex: none;
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 4px;
		margin: 4px 12px 4px 4px;
	}
	.etiqueta {
		display: inline-flex;
		align-items: center;
		height: 22px;
		padding: 0 7px;
		border-radius: 7px;
		background: var(--campo-mobile);
		color: var(--ds-color-neutral-600);
		font-size: 13px;
		line-height: 1;
		font-weight: 600;
		white-space: nowrap;
	}
</style>
