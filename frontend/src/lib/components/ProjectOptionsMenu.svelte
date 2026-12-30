<script lang="ts">
	/** "Opções" no cabeçalho do projeto: Compartilhar (para quem pode) e Ver Histórico. */
	import { tick } from 'svelte';
	import AppIcon from '$lib/components/AppIcon.svelte';
	import ProjectIcon from '$lib/components/ProjectIcon.svelte';

	interface Props {
		/** Ausente = a pessoa não pode compartilhar, e o item não aparece. */
		onShare?: () => void;
		onHistory: () => void;
	}

	let { onShare, onHistory }: Props = $props();

	let aberto = $state(false);
	let raiz = $state<HTMLElement | null>(null);
	let botao = $state<HTMLButtonElement | null>(null);

	const itens = (): HTMLElement[] => [
		...(raiz?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])
	];

	async function abrir(focarUltimo = false): Promise<void> {
		aberto = true;
		await tick();
		itens().at(focarUltimo ? -1 : 0)?.focus();
	}

	function fechar(): void {
		aberto = false;
		botao?.focus({ preventScroll: true });
	}

	/** O foco volta ao botão antes: a gaveta e a janela o devolvem a quem o tinha. */
	function escolher(acao: () => void): void {
		fechar();
		acao();
	}

	function alternar(evento: MouseEvent): void {
		if (aberto) return fechar();
		if (evento.detail) aberto = true; // pelo mouse, o foco fica no botão
		else void abrir();
	}

	function teclar(evento: KeyboardEvent): void {
		const passo = { ArrowDown: 1, ArrowUp: -1 }[evento.key];
		if (passo) {
			evento.preventDefault();
			if (!aberto) return void abrir(passo < 0);
			const lista = itens();
			const atual = lista.indexOf(document.activeElement as HTMLElement);
			lista[(atual + passo + lista.length) % lista.length]?.focus();
		} else if (aberto && evento.key === 'Escape') {
			evento.preventDefault();
			evento.stopPropagation();
			fechar();
		} else if (evento.key === 'Tab') aberto = false;
	}

	function clicarFora(evento: PointerEvent): void {
		if (aberto && !raiz?.contains(evento.target as Node)) aberto = false;
	}
</script>

<svelte:window onpointerdown={clicarFora} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="opcoes" bind:this={raiz} onkeydown={teclar}>
	<button
		bind:this={botao}
		type="button"
		class="botao"
		aria-haspopup="menu"
		aria-expanded={aberto}
		onclick={alternar}
	>
		<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
			<circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
		</svg>
		Opções
	</button>
	{#if aberto}
		<div class="menu" role="menu" aria-label="Opções do projeto">
			{#if onShare}
				<button type="button" role="menuitem" tabindex="-1" onclick={() => escolher(onShare)}>
					<AppIcon id="convite" size={15} />Compartilhar
				</button>
			{/if}
			<button type="button" role="menuitem" tabindex="-1" onclick={() => escolher(onHistory)}>
				<ProjectIcon id="historico" size={15} />Ver Histórico
			</button>
		</div>
	{/if}
</div>

<style>
	.opcoes {
		position: relative;
	}
	/* Mesma caixa do "Voltar" (`.ph-back-button`). */
	.botao {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		padding: 0.4rem 0.85rem;
		border: 1px solid var(--ds-color-on-brand-divider);
		border-radius: 8px;
		background: var(--ds-color-on-brand-hover);
		color: var(--ds-color-on-brand-strong);
		font-size: 0.8125rem;
		font-weight: 600;
		white-space: nowrap;
		transition:
			background-color 0.16s ease,
			border-color 0.16s ease;
	}
	.botao:hover {
		border-color: var(--ds-color-on-brand-muted);
		background: var(--ds-color-on-brand-hover-strong);
	}
	.menu {
		position: absolute;
		right: 0;
		top: calc(100% + 6px);
		z-index: 7;
		display: flex;
		flex-direction: column;
		width: 190px;
		padding: 4px;
		border: 1px solid var(--ds-color-border-base);
		border-radius: 8px;
		background: var(--ds-color-surface-base);
		box-shadow: 0 8px 24px rgb(28 30 33 / 0.16);
		color: var(--ds-color-text-primary);
	}
	.menu button {
		display: flex;
		align-items: center;
		gap: 9px;
		height: 36px;
		padding: 0 10px;
		border-radius: 5px;
		font-size: 14px;
		font-weight: 500;
		text-align: left;
	}
	.menu button:hover,
	.menu button:focus-visible {
		background: var(--ds-color-neutral-100);
		outline: none;
	}
	.menu :global(svg) {
		color: var(--ds-color-neutral-600);
	}
</style>
