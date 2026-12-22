<script lang="ts">
	/**
	 * Ficha que não abre (sem permissão, usuário inexistente): a mensagem do
	 * desktop e "Voltar à lista". Tentar de novo não resolveria nenhuma das duas.
	 *
	 * Exemplo: `<CartaoVoltarALista mensagem="Usuário não encontrado." onVoltar={voltar} />`
	 */
	interface Props {
		mensagem: string;
		onVoltar: () => void;
	}

	let { mensagem, onVoltar }: Props = $props();
</script>

<div class="cartao aviso" role="alert">
	<p>{mensagem}</p>
	<button type="button" onclick={onVoltar}>Voltar à lista</button>
</div>

<style>
	.aviso {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 14px;
		padding: 16px;
	}
	p {
		margin: 0;
		font-size: 17px;
		line-height: 22px;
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
</style>
