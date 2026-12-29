<script lang="ts">
	/**
	 * Recado escuro no pé da tela, por 7 segundos, com "Desfazer" quando há como. Não é o `flash`:
	 * lá a ação é um link, nunca uma função.
	 */
	import { onDestroy } from 'svelte';
	import type { Avisar } from '$lib/documentos/tipos';
	import { noCorpo } from './noCorpo';

	const DURACAO_MS = 7000;

	let texto = $state('');
	let desfazer = $state.raw<(() => void) | null>(null);
	let visivel = $state(false);
	let fim: ReturnType<typeof setTimeout> | undefined;

	export const mostrar: Avisar = (novo, volta) => {
		clearTimeout(fim);
		texto = novo;
		desfazer = volta ?? null;
		visivel = true;
		fim = setTimeout(() => (visivel = false), DURACAO_MS);
	};

	function clicarEmDesfazer(): void {
		clearTimeout(fim);
		visivel = false;
		const volta = desfazer;
		desfazer = null;
		volta?.();
	}

	onDestroy(() => clearTimeout(fim));
</script>

<div class="recado" class:visivel role="status" use:noCorpo>
	<span>{texto}</span>
	{#if desfazer}
		<button type="button" onclick={clicarEmDesfazer}>Desfazer</button>
	{/if}
</div>

<style>
	.recado {
		position: fixed;
		left: 50%;
		bottom: 24px;
		z-index: 1080;
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 46px;
		padding: 4px 8px 4px 18px;
		border-radius: 8px;
		background: var(--ds-color-neutral-900);
		color: var(--ds-color-neutral-0);
		font-size: 14px;
		transform: translate(-50%, 90px);
		visibility: hidden;
		transition:
			transform 0.22s ease-out,
			visibility 0.22s;
	}
	.recado.visivel {
		transform: translate(-50%, 0);
		visibility: visible;
	}
	span {
		padding-right: 10px;
	}
	button {
		height: 36px;
		padding: 0 12px;
		border-radius: 6px;
		color: var(--ds-color-primary-200);
		font-weight: 600;
	}
	button:focus-visible {
		outline: 2px solid var(--ds-color-primary-200);
		outline-offset: -2px;
	}
	@media (prefers-reduced-motion: reduce) {
		.recado {
			transition: none;
		}
	}
</style>
