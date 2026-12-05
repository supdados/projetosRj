<script lang="ts">
	/**
	 * Chip de escolha do app mobile (Abertas/Concluídas, Prioridade, Tipo):
	 * borda neutral-200 em branco; selecionado = fundo primary-700 e texto
	 * branco. A contagem opcional vai ao lado, em tom mais claro.
	 *
	 * `modo="unico"` é um rádio (`role="radio"`, o grupo em volta deve ter
	 * `role="radiogroup"` + `aria-label`); `modo="multiplo"` é um botão
	 * liga/desliga (`aria-pressed`, grupo com `role="group"`).
	 *
	 * Exemplo:
	 *   <div role="radiogroup" aria-label="Prioridade" class="flex flex-wrap gap-2">
	 *     {#each PRIORIDADES as p}
	 *       <ChipEscolha rotulo={p.rotulo} selecionado={prioridade === p.valor}
	 *         onEscolher={() => (prioridade = p.valor)} />
	 *     {/each}
	 *   </div>
	 */
	interface Props {
		rotulo: string;
		selecionado: boolean;
		onEscolher: () => void;
		contagem?: number | null;
		modo?: 'unico' | 'multiplo';
		desativado?: boolean;
	}

	let {
		rotulo,
		selecionado,
		onEscolher,
		contagem = null,
		modo = 'unico',
		desativado = false
	}: Props = $props();
</script>

<button
	type="button"
	class="chip"
	role={modo === 'unico' ? 'radio' : undefined}
	aria-checked={modo === 'unico' ? selecionado : undefined}
	aria-pressed={modo === 'multiplo' ? selecionado : undefined}
	disabled={desativado}
	onclick={onEscolher}
>
	<span>{rotulo}</span>
	{#if contagem !== null}<span class="contagem">{contagem}</span>{/if}
</button>

<style>
	.chip {
		position: relative;
		flex: none;
		height: 36px;
		display: inline-flex;
		align-items: center;
		gap: 7px;
		padding: 0 16px;
		border: 1px solid var(--ds-color-neutral-200);
		border-radius: 18px;
		background: var(--ds-color-neutral-0);
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
		font-weight: 500;
		white-space: nowrap;
	}
	/* Alvo de toque de 44px sem engordar o chip. */
	.chip::after {
		content: '';
		position: absolute;
		inset: -4px 0;
	}
	.chip[aria-checked='true'],
	.chip[aria-pressed='true'] {
		border-color: var(--ds-color-primary-700);
		background: var(--ds-color-primary-700);
		color: var(--ds-color-neutral-0);
		font-weight: 600;
	}
	.contagem {
		color: var(--ds-color-neutral-600);
		font-weight: 500;
	}
	.chip[aria-checked='true'] .contagem,
	.chip[aria-pressed='true'] .contagem {
		color: color-mix(in srgb, var(--ds-color-neutral-0) 72%, transparent);
	}
	.chip:not([aria-checked='true']):not([aria-pressed='true']):active {
		background: var(--ds-color-neutral-50);
	}
	.chip:disabled {
		opacity: 0.45;
	}
	.chip:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
</style>
