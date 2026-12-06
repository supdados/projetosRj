<script lang="ts">
	/**
	 * Linha sob os filtros de Pendentes no celular: o contador do título do
	 * desktop ("249 projetos no foco") e, com filtro ou busca, "· Limpar" (o
	 * botão de limpar filtros do desktop). Vazia enquanto não há número.
	 *
	 * Exemplo:
	 *   <PendentesContagem total={249} comFiltro onLimpar={limpar} />
	 */
	import { textoDosProjetosNoFoco } from '$lib/utils/pendentesMobile';

	interface Props {
		/** `null` = ainda sem resposta (a linha fica vazia, sem "0" provisório). */
		total: number | null;
		comFiltro: boolean;
		onLimpar: () => void;
	}

	let { total, comFiltro, onLimpar }: Props = $props();
</script>

<p class="contagem" role="status">
	{#if total !== null}
		<span>{textoDosProjetosNoFoco(total)}</span>
		{#if comFiltro}
			<span aria-hidden="true">·</span>
			<button type="button" class="limpar" onclick={onLimpar}>Limpar</button>
		{/if}
	{/if}
</p>

<style>
	.contagem {
		display: flex;
		align-items: center;
		gap: 6px;
		min-height: 20px;
		margin: 10px 0 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
		font-variant-numeric: tabular-nums;
	}
	.limpar {
		position: relative;
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--ds-color-primary-600);
		font: inherit;
		font-weight: 500;
	}
	/* Alvo de toque de 44px sem empurrar a linha. */
	.limpar::after {
		content: '';
		position: absolute;
		inset: -12px -10px;
	}
	.limpar:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
		border-radius: 4px;
	}
</style>
