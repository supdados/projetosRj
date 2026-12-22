<script lang="ts">
	/**
	 * Campo da ficha do usuário: rótulo 13 em cima, valor 17 embaixo. Com `onEditar`
	 * abre a folha do campo (chevron); com `travado` mostra o cadeado e o valor
	 * cinza. Sem valor, só o rótulo em 17 (o exemplo do desktop fica no campo da folha).
	 *
	 * Exemplo:
	 *   <LinhaCampo rotulo="Órgão" valor={rascunho.orgao} onEditar={abrir} />
	 */
	interface Props {
		rotulo: string;
		valor: string;
		obrigatorio?: boolean;
		travado?: boolean;
		onEditar?: () => void;
	}

	let { rotulo, valor, obrigatorio = false, travado = false, onEditar }: Props = $props();
</script>

{#snippet miolo()}
	<span class="textos">
		<span class="rotulo" class:sozinho={!valor}>
			{rotulo}{#if obrigatorio}<span class="obrigatorio" aria-hidden="true">{' *'}</span>{/if}
		</span>
		{#if valor}
			<span class="valor" class:travado>{valor}</span>
		{/if}
	</span>
	{#if travado}
		<svg class="simbolo" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
			<rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor" />
			<path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
		</svg>
	{:else if onEditar}
		<svg class="simbolo" viewBox="0 0 7 12" width="7" height="12" aria-hidden="true">
			<path d="M1 1l5 5-5 5" />
		</svg>
	{/if}
{/snippet}

{#if onEditar && !travado}
	<button type="button" class="linha" aria-haspopup="dialog" onclick={onEditar}>{@render miolo()}</button>
{:else}
	<div class="linha">{@render miolo()}</div>
{/if}

<style>
	.linha {
		position: relative;
		width: 100%;
		min-height: 50px;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 16px;
		border: 0;
		background: transparent;
		color: var(--ds-color-neutral-900);
		font: inherit;
		text-align: left;
	}
	.linha::after {
		content: '';
		position: absolute;
		left: 16px;
		right: 0;
		bottom: 0;
		height: 1px;
		background: var(--fio-mobile);
		transform: scaleY(var(--fio-escala));
		transform-origin: bottom;
	}
	.linha:last-child::after {
		display: none;
	}
	button.linha:active {
		background: var(--ds-color-neutral-50);
	}
	.textos {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.rotulo {
		font-size: 13px;
		line-height: 18px;
		color: var(--ds-color-neutral-600);
	}
	.rotulo.sozinho {
		font-size: 17px;
		line-height: 22px;
		color: var(--ds-color-neutral-900);
	}
	.obrigatorio {
		color: var(--ds-color-danger-600);
	}
	.valor {
		font-size: 17px;
		line-height: 22px;
		overflow-wrap: anywhere;
	}
	.valor.travado {
		color: var(--ds-color-neutral-600);
	}
	.simbolo {
		flex: none;
		color: var(--ds-color-neutral-400);
	}
	.simbolo path {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.linha:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 12px;
	}
</style>
