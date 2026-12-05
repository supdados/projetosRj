<script lang="ts">
	/**
	 * Fileira de filtros da lista de Projetos no celular, com rolagem
	 * horizontal até a borda da tela: botão de ajustes (40×32) com o selo azul
	 * que conta os filtros ativos e as pílulas Área, Situação e Prioridade. Uma
	 * pílula ativa mostra o valor escolhido ("GERII", "No prazo", "Alta").
	 *
	 * Exemplo:
	 *   <ProjetosFiltrosLinha selo={2} area={{ rotulo: 'GERII', ativa: true }}
	 *     situacao="no_prazo" prioridade="" onAjustes={…} onArea={…}
	 *     onSituacao={…} onPrioridade={…} />
	 */
	import PilulaFiltro from '$lib/components/mobile/PilulaFiltro.svelte';
	import {
		rotuloDaPilulaPrioridade,
		rotuloDaPilulaSituacao,
		type SituacaoDoFiltro
	} from '$lib/utils/projetosMobile';

	interface Props {
		selo: number;
		/** `null` = usuário sem áreas para escolher (a pílula some). */
		area: { rotulo: string; ativa: boolean } | null;
		situacao: SituacaoDoFiltro;
		prioridade: string;
		onAjustes: () => void;
		onArea: () => void;
		onSituacao: () => void;
		onPrioridade: () => void;
	}

	let {
		selo,
		area,
		situacao,
		prioridade,
		onAjustes,
		onArea,
		onSituacao,
		onPrioridade
	}: Props = $props();

	const rotuloAjustes = $derived(
		selo === 0 ? 'Filtros' : `Filtros, ${selo} ${selo === 1 ? 'ativo' : 'ativos'}`
	);
	const rotuloSituacao = $derived(rotuloDaPilulaSituacao(situacao));
	const rotuloPrioridade = $derived(rotuloDaPilulaPrioridade(prioridade));
</script>

<div class="fileira" role="group" aria-label="Filtros de projetos">
	<button
		type="button"
		class="ajustes"
		aria-haspopup="dialog"
		aria-label={rotuloAjustes}
		onclick={onAjustes}
	>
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
	{#if area}
		<PilulaFiltro
			rotulo={area.rotulo}
			ativa={area.ativa}
			onAbrir={onArea}
			rotuloAcessivel={`Área: ${area.ativa ? area.rotulo : 'todas'}`}
		/>
	{/if}
	<PilulaFiltro
		rotulo={rotuloSituacao}
		ativa={situacao !== ''}
		onAbrir={onSituacao}
		rotuloAcessivel={`Situação: ${situacao ? rotuloSituacao : 'todos'}`}
	/>
	<PilulaFiltro
		rotulo={rotuloPrioridade}
		ativa={prioridade !== ''}
		onAbrir={onPrioridade}
		rotuloAcessivel={`Prioridade: ${prioridade ? rotuloPrioridade : 'todas'}`}
	/>
</div>

<style>
	/* Vai de borda a borda (rola por baixo da margem de 20); o respiro de 6 em
	   cima e embaixo cabe o selo e o alvo de toque de 44 das pílulas. */
	.fileira {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0 -20px;
		padding: 6px 20px;
		overflow-x: auto;
		overscroll-behavior-x: contain;
		scrollbar-width: none;
		-webkit-overflow-scrolling: touch;
	}
	.fileira::-webkit-scrollbar {
		display: none;
	}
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
