<script lang="ts">
	/**
	 * Botão de ícone do app mobile (voltar, favoritar, "⋯"): círculo de 36,
	 * fundo branco, borda neutral-200, ícone neutral-900; alvo de toque de 44.
	 * Ícones prontos em `icone`; outro ícone vai como `children`.
	 *
	 * `pressionado` liga `aria-pressed` (favoritar) e troca a estrela por cheia.
	 * Com `href` vira link (ex.: voltar para a lista).
	 *
	 * Exemplo:
	 *   <BotaoIconeMobile icone="voltar" rotulo="Voltar" href="/projetos" />
	 *   <BotaoIconeMobile icone="estrela" rotulo="Favoritar" pressionado={favorito} onToque={alternar} />
	 */
	import type { Snippet } from 'svelte';
	import type { IconeDoBotaoMobile } from './tipos';

	interface Props {
		rotulo: string;
		icone?: IconeDoBotaoMobile;
		href?: string;
		onToque?: () => void;
		pressionado?: boolean;
		/** Abre folha/menu: liga `aria-haspopup`. */
		abre?: 'dialog' | 'menu';
		desativado?: boolean;
		children?: Snippet;
	}

	let {
		rotulo,
		icone,
		href,
		onToque,
		pressionado,
		abre,
		desativado = false,
		children
	}: Props = $props();
</script>

{#snippet desenho()}
	{#if children}
		{@render children()}
	{:else if icone === 'voltar'}
		<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
			<path class="traco" d="M12.5 4 6.5 10l6 6" />
		</svg>
	{:else if icone === 'estrela'}
		<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
			<path
				class={pressionado ? 'cheio' : 'traco'}
				d="m10 2.8 2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L2.8 8.1l5-.7z"
			/>
		</svg>
	{:else if icone === 'mais'}
		<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
			<circle cx="4.5" cy="10" r="1.6" fill="currentColor" />
			<circle cx="10" cy="10" r="1.6" fill="currentColor" />
			<circle cx="15.5" cy="10" r="1.6" fill="currentColor" />
		</svg>
	{:else if icone === 'fechar'}
		<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
			<path class="traco" d="m5 5 10 10M15 5 5 15" />
		</svg>
	{/if}
{/snippet}

{#if href && !desativado}
	<a class="botao" {href} aria-label={rotulo}>{@render desenho()}</a>
{:else}
	<button
		type="button"
		class="botao"
		aria-label={rotulo}
		aria-pressed={pressionado}
		aria-haspopup={abre}
		disabled={desativado}
		onclick={onToque}
	>
		{@render desenho()}
	</button>
{/if}

<style>
	.botao {
		position: relative;
		flex: none;
		width: 36px;
		height: 36px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		border: 1px solid var(--ds-color-neutral-200);
		border-radius: 18px;
		padding: 0;
		background: var(--ds-color-neutral-0);
		color: var(--ds-color-neutral-900);
	}
	/* Alvo de toque de 44px sem crescer o círculo. */
	.botao::after {
		content: '';
		position: absolute;
		inset: -5px;
	}
	.botao:active {
		background: var(--ds-color-neutral-100);
	}
	.botao:disabled {
		opacity: 0.45;
	}
	.botao :global(svg) {
		display: block;
	}
	.traco {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	/* Favorito marcado: a mesma estrela, cheia, na cor do texto (sem cor nova). */
	.cheio {
		fill: currentColor;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linejoin: round;
	}
	.botao:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
</style>
