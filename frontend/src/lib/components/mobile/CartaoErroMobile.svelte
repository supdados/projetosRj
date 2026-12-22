<script lang="ts">
	/**
	 * Falha ao carregar, dentro de um cartão: a mensagem e "Tentar novamente". Sem
	 * `onTentar` (ex.: 403) fica só a mensagem.
	 *
	 * Exemplo: `<CartaoErroMobile mensagem={erro} onTentar={() => void carregar()} />`
	 */
	interface Props {
		mensagem: string;
		onTentar?: () => void;
	}

	let { mensagem, onTentar }: Props = $props();
</script>

<div class="aviso" role="alert">
	<span class="mensagem">{mensagem}</span>
	{#if onTentar}
		<button type="button" class="tentar" onclick={onTentar}>Tentar novamente</button>
	{/if}
</div>

<style>
	.aviso {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		min-height: 76px;
		padding: 12px 12px 12px 16px;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	/* Em 320 a mensagem ficaria com 78px ao lado do botão: ele desce. */
	.mensagem {
		flex: 1 1 120px;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.tentar {
		flex: none;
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
</style>
