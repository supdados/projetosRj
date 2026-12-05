<script lang="ts">
	/**
	 * Botão "Novidades" do topnav: reabre a novidade mais recente e mostra um
	 * ponto laranja enquanto houver alguma não vista. Some quando não há
	 * novidade ativa com conteúdo. Rótulo por extenso só a partir de `xl` — em
	 * telas menores fica só o ícone (com `aria-label`), como o sino ao lado.
	 *
	 * `aparencia="clara"`: topo claro do Início mobile — alvo de 44px, ícone de
	 * traço de 22px e, com novidade não vista, o ponto laranja no lugar do raio
	 * de cima à direita (desenho aprovado). O comportamento é o mesmo.
	 */
	import { temConteudoNovidade } from '$lib/novidades/conteudo';
	import { novidadeDoBotao, temNovidadeNaoVista } from '$lib/novidades/selecao';
	import { novidades } from '$lib/stores/novidades';

	interface Props {
		aparencia?: 'topnav' | 'clara';
	}

	let { aparencia = 'topnav' }: Props = $props();

	const slug = $derived(novidadeDoBotao($novidades.itens, temConteudoNovidade));
	const naoVista = $derived(temNovidadeNaoVista($novidades.itens, temConteudoNovidade));
	const rotulo = $derived(naoVista ? 'Novidades (há novidade não vista)' : 'Novidades');
	const aberta = $derived($novidades.aberta !== null);
	const clara = $derived(aparencia === 'clara');

	/** Raios do ícone claro; sem o de cima à direita quando o ponto ocupa o lugar. */
	const RAIOS_CLAROS = 'M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1';
	const RAIO_DO_CANTO = 'M16.3 7.7l2.1-2.1';
</script>

{#if slug}
	<button
		type="button"
		onclick={() => slug && novidades.abrir(slug)}
		title={rotulo}
		aria-label={rotulo}
		class:novidades-clara={clara}
		class="relative inline-flex h-[1.95rem] min-w-[1.95rem] items-center justify-center gap-1.5 rounded-md border px-1.5 text-sm font-bold transition-ui duration-[180ms] focus:outline-none focus-visible:ring-2 focus-visible:ring-on-brand xl:px-2.5 {aberta
			? 'border-surface-elevated bg-surface-elevated text-brand'
			: 'border-transparent bg-transparent text-on-brand-muted hover:bg-on-brand-hover hover:text-on-topnav'}"
	>
		{#if clara}
			<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true">
				<path d={naoVista ? RAIOS_CLAROS : `${RAIOS_CLAROS}${RAIO_DO_CANTO}`} />
				{#if naoVista}<circle class="ponto-claro" cx="19" cy="4.5" r="2.6" />{/if}
			</svg>
		{:else}
			<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" /></svg>
			<span class="hidden xl:inline">Novidades</span>
			{#if naoVista}
				<span
					class="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-attention-400 ring-2 ring-[var(--ds-color-surface-topnav)] xl:static xl:ring-0"
					aria-hidden="true"
				></span>
			{/if}
		{/if}
	</button>
{/if}

<style>
	/* Aparência clara (topo do Início mobile): alvo de 44px, ícone escuro.
	   `[type='button']` sobe a especificidade acima dos utilitários (inclusive
	   os de :hover, que no toque ficam presos e pintariam o ícone de branco). */
	.novidades-clara[type='button'] {
		width: 44px;
		min-width: 44px;
		height: 44px;
		padding: 0;
		border-color: transparent;
		border-radius: 22px;
		background: transparent;
		color: var(--ds-color-neutral-900);
	}
	.novidades-clara[type='button']:active {
		background: color-mix(in srgb, var(--ds-color-neutral-900) 8%, transparent);
	}
	.novidades-clara[type='button']:focus-visible {
		--tw-ring-color: var(--ds-color-focus-ring);
	}
	.ponto-claro {
		fill: var(--ds-color-warning-300);
		stroke: none;
	}
</style>
