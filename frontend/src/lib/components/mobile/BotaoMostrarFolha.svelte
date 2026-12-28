<script lang="ts">
	/**
	 * Botão largo do rodapé de uma folha de filtros ("Mostrar 38 tarefas"):
	 * 50 de altura, pílula primary-600, texto 17 semibold. Vai no `rodape` da
	 * `FolhaInferior`. O `CartaoVazio` usa o mesmo botão na `acaoPrincipal`.
	 *
	 * Exemplo:
	 *   {#snippet rodape()}<BotaoMostrarFolha rotulo="Mostrar 38 tarefas" onAcionar={aplicar} />{/snippet}
	 */
	interface Props {
		rotulo: string;
		onAcionar: () => void;
		/** A ação abre uma folha (`aria-haspopup="dialog"`). */
		abreDialogo?: boolean;
	}

	let { rotulo, onAcionar, abreDialogo = false }: Props = $props();
</script>

<button type="button" class="mostrar" aria-haspopup={abreDialogo ? 'dialog' : undefined} onclick={onAcionar}>
	{rotulo}
</button>

<style>
	.mostrar {
		width: 100%;
		min-height: 50px;
		padding: 0 20px;
		border: 0;
		border-radius: 25px;
		background: var(--ds-color-primary-600);
		color: var(--ds-color-neutral-0);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.mostrar:active {
		background: var(--ds-color-primary-700);
	}
	.mostrar:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
</style>
