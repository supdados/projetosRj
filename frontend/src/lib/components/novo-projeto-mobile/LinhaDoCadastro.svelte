<script lang="ts">
	/**
	 * Linha dos cartões do Novo projeto no celular. Igual à `LinhaLista` do app
	 * (17, fio de 0,5px recuado, mínimo 50, check primary-600, chevron), mas o
	 * texto quebra INTEIRO: objetivos, resultados esperados, indicadores e os
	 * títulos das seções são frases longas que não podem ser cortadas.
	 *
	 * - `numero`: coluna à esquerda ("01", "1") — primary-600 quando marcada;
	 * - `marcada` definido: escolha única (`role="radio"`); com `multipla`,
	 *   escolha múltipla (`role="checkbox"`);
	 * - `apagado`: texto em `--texto-suave-mobile` (campo ainda vazio, ex.: "Selecione o tipo");
	 * - `fim`: conteúdo à direita (selo "7 dias", cadeado).
	 *
	 * Exemplo:
	 *   <LinhaDoCadastro numero="05" texto="Utilizar dados para decisões públicas"
	 *     marcada={escolhido} onEscolher={() => escolher(5)} />
	 */
	import type { Snippet } from 'svelte';

	interface Props {
		texto: string;
		numero?: string;
		detalhe?: string | null;
		apagado?: boolean;
		marcada?: boolean;
		multipla?: boolean;
		chevron?: boolean;
		desativada?: boolean;
		onEscolher?: () => void;
		/** Ícone de 22 à esquerda (no lugar do número). */
		icone?: Snippet;
		fim?: Snippet;
	}

	let {
		texto,
		numero,
		detalhe = null,
		apagado = false,
		marcada,
		multipla = false,
		chevron,
		desativada = false,
		onEscolher,
		icone,
		fim
	}: Props = $props();

	const ehEscolha = $derived(marcada !== undefined);
	const mostrarChevron = $derived(chevron ?? (Boolean(onEscolher) && !ehEscolha));
</script>

{#snippet miolo()}
	{#if icone}
		<span class="icone">{@render icone()}</span>
	{:else if numero}
		<span class="numero" class:marcado={marcada}>{numero}</span>
	{/if}
	<span class="textos">
		<span class="texto" class:apagado>{texto}</span>
		{#if detalhe}<span class="detalhe">{detalhe}</span>{/if}
	</span>
	{#if fim}{@render fim()}{/if}
	{#if ehEscolha}
		<span class="marca" class:caixa={multipla} class:ligada={marcada} aria-hidden="true">
			{#if marcada}
				<svg viewBox="0 0 24 24" width="20" height="20">
					<path d="M5 12.5 9.8 17 19 7.5" />
				</svg>
			{/if}
		</span>
	{/if}
	{#if mostrarChevron}
		<svg class="chevron" viewBox="0 0 7 12" width="7" height="12" aria-hidden="true">
			<path d="M1 1l5 5-5 5" />
		</svg>
	{/if}
{/snippet}

{#if onEscolher}
	<button
		type="button"
		class="linha interativa"
		role={ehEscolha ? (multipla ? 'checkbox' : 'radio') : undefined}
		aria-checked={ehEscolha ? marcada : undefined}
		disabled={desativada}
		onclick={onEscolher}
	>
		{@render miolo()}
	</button>
{:else}
	<div class="linha" class:desativada>{@render miolo()}</div>
{/if}

<style>
	.linha {
		position: relative;
		width: 100%;
		min-height: 50px;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 13px 16px;
		border: 0;
		background: transparent;
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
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
	.interativa:active {
		background: var(--ds-color-neutral-50);
	}
	.linha:disabled,
	.linha.desativada {
		color: var(--ds-color-neutral-400);
	}
	.numero {
		flex: none;
		align-self: flex-start;
		min-width: 22px;
		font-size: 15px;
		line-height: 22px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--texto-suave-mobile);
	}
	.numero.marcado {
		color: var(--ds-color-primary-600);
	}
	.icone {
		flex: none;
		width: 22px;
		height: 22px;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.textos {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.texto {
		overflow-wrap: anywhere;
	}
	.texto.apagado {
		color: var(--texto-suave-mobile);
	}
	/* Linha desativada não precisa de contraste: segue no cinza claro. */
	.linha:is(:disabled, .desativada) :is(.numero:not(.marcado), .texto.apagado) {
		color: var(--ds-color-neutral-400);
	}
	.detalhe {
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.marca {
		flex: none;
		width: 22px;
		height: 22px;
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--ds-color-primary-600);
	}
	/* Escolha múltipla: caixa vazia quando desligada, para dar para ver que marca. */
	.marca.caixa {
		border: 1.5px solid var(--ds-color-neutral-300);
		border-radius: 6px;
	}
	.marca.caixa.ligada {
		border-color: var(--ds-color-primary-600);
		background: var(--ds-color-primary-600);
		color: var(--ds-color-neutral-0);
	}
	.marca path {
		fill: none;
		stroke: currentColor;
		stroke-width: 2.4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.marca.caixa svg {
		width: 16px;
		height: 16px;
	}
	.chevron {
		flex: none;
		color: var(--ds-color-neutral-400);
	}
	.chevron path {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.interativa:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 12px;
	}
</style>
