<script lang="ts">
	/** Recusa do servidor no topo de uma folha dos Ajustes; vazia, não ocupa espaço. */
	let { erro }: { erro: string } = $props();
</script>

{#if erro}<p role="alert">{erro}</p>{/if}

<style>
	p {
		margin: 8px 0 16px;
		padding: 12px 16px;
		border-radius: 12px;
		background: var(--ds-color-danger-50);
		color: var(--ds-color-danger-700);
		font-size: 15px;
		line-height: 20px;
	}
</style>
