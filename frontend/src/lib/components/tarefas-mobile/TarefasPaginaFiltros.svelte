<script lang="ts">
	/**
	 * Topo de filtros da página Tarefas no celular (desenho 10A): fileira com o
	 * botão de ajustes (selo = campos filtrados + área) e as pílulas rápidas
	 * "Minhas", "Para eu validar" e "Alta prioridade" e, embaixo, a linha de
	 * contagem SEMPRE visível: "12 tarefas" sem filtro, "4 de 26 tarefas ·
	 * Limpar" com filtro ou busca (o "Limpar" até no zero, desenho 10A-3). À
	 * direita da contagem, o botão "Por situação ⌄" / "Por projeto ⌄", que abre
	 * a folha "Agrupar por".
	 *
	 * A fileira é a `TarefasFiltrosLinha` da aba do projeto (sem a linha de
	 * resultado dela, que só aparece com filtro e não tem o botão de agrupar).
	 *
	 * Exemplo:
	 *   <TarefasPaginaFiltros filtros={aplicados} {meuId} {selo} comFiltro={selo > 0}
	 *     mostradas={4} total={26} agrupamento="situacao" onAjustes={abrirFiltros}
	 *     onMudar={mudarFiltros} onLimpar={limpar} onAgrupar={abrirAgrupar} />
	 */
	import TarefasFiltrosLinha from '$lib/components/projeto-mobile/TarefasFiltrosLinha.svelte';
	import { textoDaContagemDaPagina } from '$lib/utils/tarefasPaginaMobile';
	import { textoDoBotaoAgrupar, type AgrupamentoDaPagina } from '$lib/utils/agrupamentoTarefasPagina';
	import type { FiltrosDeTarefas } from '$lib/utils/filtrosTarefasMobile';

	interface Props {
		filtros: FiltrosDeTarefas;
		meuId: number | null;
		/** Selo do botão de ajustes (campos + área). */
		selo: number;
		/** Filtro ou busca ligados: "N de M · Limpar" no lugar de "N tarefas". */
		comFiltro: boolean;
		mostradas: number;
		total: number;
		agrupamento: AgrupamentoDaPagina;
		onAjustes: () => void;
		onMudar: (filtros: FiltrosDeTarefas) => void;
		onLimpar: () => void;
		onAgrupar: () => void;
	}

	let {
		filtros,
		meuId,
		selo,
		comFiltro,
		mostradas,
		total,
		agrupamento,
		onAjustes,
		onMudar,
		onLimpar,
		onAgrupar
	}: Props = $props();

	const PILULAS_DA_PAGINA = ['minhas', 'paraEuValidar', 'alta'] as const;
</script>

<TarefasFiltrosLinha
	{filtros}
	{meuId}
	{selo}
	{mostradas}
	{total}
	pilulas={PILULAS_DA_PAGINA}
	semResultado
	{onAjustes}
	{onMudar}
	{onLimpar}
/>

<div class="contagem">
	<p class="resultado" aria-live="polite">
		<span>{textoDaContagemDaPagina(mostradas, total, comFiltro)}</span>
		{#if comFiltro}
			<span aria-hidden="true">·</span>
			<button type="button" class="limpar" onclick={onLimpar}>Limpar</button>
		{/if}
	</p>
	<button
		type="button"
		class="agrupar"
		aria-haspopup="dialog"
		aria-label={`Agrupamento: ${textoDoBotaoAgrupar(agrupamento)}`}
		onclick={onAgrupar}
	>
		{textoDoBotaoAgrupar(agrupamento)}
		<svg viewBox="0 0 10 6" width="10" height="6" aria-hidden="true">
			<path d="M1 1l4 4 4-4" />
		</svg>
	</button>
</div>

<style>
	.contagem {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		min-height: 20px;
		margin-top: 8px;
	}
	.resultado {
		display: flex;
		align-items: center;
		gap: 6px;
		min-width: 0;
		margin: 0;
		font-size: 13px;
		line-height: 18px;
		color: var(--ds-color-neutral-600);
		font-variant-numeric: tabular-nums;
	}
	.limpar,
	.agrupar {
		position: relative;
		padding: 0;
		border: 0;
		background: transparent;
		font: inherit;
	}
	.limpar {
		color: var(--ds-color-primary-600);
		font-weight: 500;
	}
	.agrupar {
		flex: none;
		display: inline-flex;
		align-items: center;
		gap: 5px;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.agrupar path {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	/* Alvo de toque de 44px sem empurrar a linha. */
	.limpar::after,
	.agrupar::after {
		content: '';
		position: absolute;
		inset: -12px -10px;
	}
	.limpar:focus-visible,
	.agrupar:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
		border-radius: 4px;
	}
</style>
