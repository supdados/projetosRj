<script lang="ts">
	/**
	 * Fim da lista de modelos enquanto há páginas (a paginação de 10 do desktop
	 * vira rolagem infinita): perto da tela, pede a próxima; se o pedido falhou,
	 * "Tentar novamente".
	 *
	 * Exemplo: `{#if temMais}<ModelosFimDaLista marca={`${meta.page}-${modelos.length}-${buscando}`} falhou={erro} onPedir={carregarMais} />{/if}`
	 */
	import { untrack } from 'svelte';

	interface Props {
		/**
		 * Mudou, a checagem é refeita: com o fim já à vista o observador não avisa de
		 * novo. Leva a página (uma só de repetidos não aumenta a lista), o tamanho da
		 * lista e se há busca andando (o pedido feito no meio dela é ignorado).
		 */
		marca: string;
		falhou: boolean;
		onPedir: () => void;
	}

	let { marca, falhou, onPedir }: Props = $props();

	let sentinela = $state<HTMLElement | null>(null);

	$effect(() => {
		const alvo = sentinela;
		void marca;
		if (!alvo || typeof IntersectionObserver === 'undefined') return;
		const observador = new IntersectionObserver(
			(entradas) => {
				if (entradas.some((entrada) => entrada.isIntersecting)) untrack(onPedir);
			},
			{ rootMargin: '0px 0px 600px 0px' }
		);
		observador.observe(alvo);
		return () => observador.disconnect();
	});
</script>

<div class="fim">
	{#if falhou}
		<button type="button" onclick={onPedir}>Tentar novamente</button>
	{:else}
		<span class="giro" bind:this={sentinela} role="status" aria-label="Carregando mais modelos"></span>
	{/if}
</div>

<style>
	.fim {
		display: flex;
		justify-content: center;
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
	button {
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
	button:active {
		background: var(--ds-color-neutral-100);
	}
	button:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
	@media (prefers-reduced-motion: reduce) {
		.giro {
			animation-duration: 2.4s;
		}
	}
</style>
