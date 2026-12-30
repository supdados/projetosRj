<script lang="ts">
	/** Recado no pé da prévia ou da lista. Fica no DOM vazio, para o leitor de tela ouvir a troca. */
	import type { Recado } from './acoes';

	interface Props {
		recado: Recado | null;
		/** Quanto cabe do texto, em px. */
		larg: number;
		onDesfazer: () => void;
		/** O mouse em cima segura o recado. */
		onSegurar: (sim: boolean) => void;
	}

	let { recado, larg, onDesfazer, onSegurar }: Props = $props();
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	class="aviso"
	class:cheio={recado}
	onmouseenter={() => onSegurar(true)}
	onmouseleave={() => onSegurar(false)}
>
	<span role="status">{recado?.texto(larg) ?? ''}</span>
	{#if recado?.desfazer}
		<button type="button" onclick={onDesfazer}>Desfazer</button>
	{/if}
</div>

<style>
	.aviso {
		display: flex;
		flex: none;
		align-items: center;
		justify-content: space-between;
		font-size: 13.5px;
		white-space: nowrap;
	}
	.aviso.cheio {
		min-height: 40px;
		padding: 0 8px 0 18px;
		border-top: 1px solid var(--fio);
		background: var(--ds-color-neutral-50);
	}
	/* Mensagem do servidor pode ser uma frase: quebra em vez de sumir. */
	span {
		padding: 6px 0;
		white-space: normal;
	}
	.aviso:not(.cheio) span {
		padding: 0;
	}
	button {
		flex: none;
		height: 28px;
		padding: 0 9px;
		border-radius: 6px;
		color: var(--marca);
		font-weight: 600;
	}
	button:hover {
		background: #e3e8ec;
	}
</style>
