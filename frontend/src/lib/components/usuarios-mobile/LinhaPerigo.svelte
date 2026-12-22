<script lang="ts">
	/**
	 * Ação destrutiva em linha de cartão ou de folha, em vermelho: "Retirar CPF",
	 * "Excluir usuário", "Remover vínculo". Recuo por `--linha-x`, como a `LinhaLista`.
	 *
	 * Exemplo: `<LinhaPerigo rotulo="Excluir usuário" onAcionar={perguntar} />`
	 */
	interface Props {
		rotulo: string;
		onAcionar: () => void;
	}

	let { rotulo, onAcionar }: Props = $props();
</script>

<button type="button" onclick={onAcionar}>{rotulo}</button>

<style>
	button {
		display: block;
		width: 100%;
		min-height: 50px;
		padding: 10px var(--linha-x, 16px);
		border: 0;
		background: transparent;
		color: var(--ds-color-danger-600);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
		text-align: left;
	}
	button:active {
		background: var(--ds-color-neutral-50);
	}
	button:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 12px;
	}
</style>
