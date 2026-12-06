<script lang="ts">
	/**
	 * Fim da lista de Pendentes no celular enquanto há páginas (a paginação de 15
	 * do desktop vira rolagem infinita): o giro que a página observa para pedir a
	 * próxima (`bind:sentinela`) ou, se o pedido falhou, "Tentar de novo".
	 *
	 * Exemplo:
	 *   {#if temMais}<PendentesMaisPaginas bind:sentinela falhou={erro} onTentar={carregarMais} />{/if}
	 */
	interface Props {
		/** O elemento observado (a página liga o `IntersectionObserver` nele). */
		sentinela?: HTMLElement | null;
		falhou: boolean;
		onTentar: () => void;
	}

	let { sentinela = $bindable(null), falhou, onTentar }: Props = $props();
</script>

{#if falhou}
	<div class="mais">
		<button type="button" class="tentar" onclick={onTentar}>Tentar de novo</button>
	</div>
{:else}
	<div class="mais" bind:this={sentinela}>
		<span class="giro" role="status" aria-label="Carregando mais projetos"></span>
	</div>
{/if}

<style>
	.mais {
		display: flex;
		justify-content: center;
		padding: 18px 0 4px;
	}
	.giro {
		width: 22px;
		height: 22px;
		border-radius: 50%;
		border: 2.5px solid var(--ds-color-neutral-200);
		border-top-color: var(--ds-color-primary-600);
		animation: girar 0.8s linear infinite;
	}
	@keyframes girar {
		to {
			transform: rotate(360deg);
		}
	}
	/* O mesmo botão secundário de Projetos ("Tentar de novo"). */
	.tentar {
		min-height: 44px;
		padding: 0 18px;
		border: 1px solid var(--ds-color-neutral-200);
		border-radius: 22px;
		background: var(--ds-color-neutral-0);
		color: var(--ds-color-primary-600);
		font: inherit;
		font-size: 15px;
		font-weight: 600;
	}
	.tentar:active {
		background: var(--ds-color-neutral-100);
	}
	.tentar:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
	@media (prefers-reduced-motion: reduce) {
		.giro {
			animation-duration: 2.4s;
		}
	}
</style>
