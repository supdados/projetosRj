<script lang="ts">
	/**
	 * Ação de texto à direita do título de um grupo ou seção do app mobile
	 * ("Concluídas 8 … Arquivar concluídas", "Tarefas 5 … Arquivar
	 * concluídas"): 15 medium primary-600, a mesma receita do "✎ Editar" do
	 * Comentário da etapa (desenho 2B), com alvo de toque de 44 sem empurrar o
	 * título. Apagada (neutral-400) enquanto `desativada`.
	 *
	 * Exemplo:
	 *   <div class="cabecalho">
	 *     <h2>Tarefas 5</h2>
	 *     <AcaoDoTitulo rotulo="Arquivar concluídas" abreDialogo onAcionar={arquivar} />
	 *   </div>
	 */
	interface Props {
		rotulo: string;
		onAcionar: () => void;
		desativada?: boolean;
		/** A ação abre um diálogo (`aria-haspopup="dialog"`). */
		abreDialogo?: boolean;
	}

	let { rotulo, onAcionar, desativada = false, abreDialogo = false }: Props = $props();
</script>

<button
	type="button"
	class="acao-titulo"
	disabled={desativada}
	aria-haspopup={abreDialogo ? 'dialog' : undefined}
	onclick={onAcionar}
>
	{rotulo}
</button>

<style>
	.acao-titulo {
		position: relative;
		flex: none;
		padding: 0;
		border: 0;
		background: none;
		color: var(--ds-color-primary-600);
		font: inherit;
		font-size: 15px;
		line-height: 20px;
		font-weight: 500;
		white-space: nowrap;
	}
	/* Alvo de 44 sem empurrar o título: a área de toque passa do texto de 20. */
	.acao-titulo::after {
		content: '';
		position: absolute;
		inset: -12px -8px;
	}
	.acao-titulo:disabled {
		color: var(--ds-color-neutral-400);
	}
	.acao-titulo:not(:disabled):active {
		opacity: 0.6;
	}
	.acao-titulo:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 4px;
		border-radius: 6px;
	}
</style>
