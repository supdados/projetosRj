<script lang="ts">
	/**
	 * Fim da lista enquanto há páginas (a paginação do desktop vira rolagem
	 * infinita): o giro avisa quando fica à vista; se o pedido falhou, o botão.
	 * `versao` muda a cada resposta: o observador é refeito e volta a avisar se o
	 * fim continua na tela (lista curta não gera evento novo).
	 *
	 * Exemplo: `<MaisUsuarios versao={usuarios} falhou={erro} onPedir={carregarMais} />`
	 */
	interface Props {
		versao: unknown;
		falhou: boolean;
		onPedir: () => void;
	}

	let { versao, falhou, onPedir }: Props = $props();

	let sentinela = $state<HTMLElement | null>(null);

	$effect(() => {
		void versao;
		if (!sentinela || typeof IntersectionObserver === 'undefined') return;
		const observador = new IntersectionObserver(
			(entradas) => {
				if (entradas.some((entrada) => entrada.isIntersecting)) onPedir();
			},
			{ rootMargin: '0px 0px 600px 0px' }
		);
		observador.observe(sentinela);
		return () => observador.disconnect();
	});
</script>

<div class="mais">
	{#if falhou}
		<button type="button" class="tentar" onclick={onPedir}>Tentar novamente</button>
	{:else}
		<span class="giro" bind:this={sentinela} role="status" aria-label="Carregando mais usuários"></span>
	{/if}
</div>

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
