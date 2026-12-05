<script lang="ts">
	/**
	 * Botão de ajustes (40×32, raio 16, borda neutral-200) que abre a folha
	 * "Filtros" no app mobile, com o selo azul que conta os CAMPOS filtrados.
	 * Primeiro item das fileiras de filtro (lista de Projetos, aba Tarefas do
	 * projeto). O nome acessível diz quantos filtros estão ativos.
	 *
	 * Exemplo:
	 *   <BotaoAjustesFiltro selo={2} onAbrir={() => (folhaAberta = true)} />
	 */
	interface Props {
		/** Campos com filtro; 0 = sem selo. */
		selo: number;
		onAbrir: () => void;
	}

	let { selo, onAbrir }: Props = $props();

	const rotulo = $derived(
		selo === 0 ? 'Filtros' : `Filtros, ${selo} ${selo === 1 ? 'ativo' : 'ativos'}`
	);
</script>

<button type="button" class="ajustes" aria-haspopup="dialog" aria-label={rotulo} onclick={onAbrir}>
	<svg viewBox="0 0 20 16" width="20" height="16" aria-hidden="true">
		<path
			d="M2 4.5h7.5M14.5 4.5H18M2 11.5h2.5M9.5 11.5H18"
			fill="none"
			stroke="currentColor"
			stroke-width="1.8"
			stroke-linecap="round"
		/>
		<circle cx="12" cy="4.5" r="2.2" fill="none" stroke="currentColor" stroke-width="1.8" />
		<circle cx="7" cy="11.5" r="2.2" fill="none" stroke="currentColor" stroke-width="1.8" />
	</svg>
	{#if selo > 0}<span class="selo" aria-hidden="true">{selo}</span>{/if}
</button>

<style>
	.ajustes {
		position: relative;
		flex: none;
		width: 40px;
		height: 32px;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0 2px 0 0;
		border: 1px solid var(--ds-color-neutral-200);
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		color: var(--ds-color-neutral-900);
	}
	/* Alvo de toque de 44px sem engordar o botão. */
	.ajustes::after {
		content: '';
		position: absolute;
		inset: -6px -2px;
	}
	.ajustes:active {
		background: var(--ds-color-neutral-50);
	}
	.selo {
		position: absolute;
		top: -3px;
		right: -3px;
		min-width: 18px;
		height: 18px;
		padding: 0 5px;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 6px;
		background: var(--ds-color-primary-600);
		color: var(--ds-color-neutral-0);
		font-size: 12px;
		line-height: 1;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	.ajustes:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
</style>
