<script lang="ts">
	/**
	 * Aba "Etapas" do projeto no celular: "N etapas" com "+ Nova etapa" (só para
	 * quem pode editar) e os grupos Vencidas (selo vermelho), Em andamento,
	 * A fazer e Concluídas (recolhido), cada um com selo de contagem. Cada linha:
	 * ícone de situação, nome, legenda de prazo ("Venceu em 19/08" em vermelho)
	 * · siglas das áreas responsáveis, e chevron para o detalhe.
	 *
	 * Grupos pela regra de `utils/etapasMobile.ts` (`iniciada`/`done`/prazo);
	 * reuniões Google não entram. `destaqueId` pinta a linha de primary-50
	 * (etapa recém-criada).
	 */
	import IconeSituacao from '$lib/components/mobile/IconeSituacao.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import { situacaoDaEtapa } from '$lib/utils/situacaoMobile';
	import {
		agruparEtapas,
		etapasDoFluxo,
		legendaDoPrazo,
		siglasDosResponsaveis
	} from '$lib/utils/etapasMobile';
	import { plural } from '$lib/utils/colecaoCapa';
	import type { EtapaDetail } from '$lib/types/projectDetail';

	interface Props {
		etapas: readonly EtapaDetail[];
		hojeIso: string;
		podeCriar: boolean;
		destaqueId: number | null;
		onNovaEtapa: () => void;
		onAbrirEtapa: (etapaId: number) => void;
	}

	let { etapas, hojeIso, podeCriar, destaqueId, onNovaEtapa, onAbrirEtapa }: Props = $props();

	let concluidasAbertas = $state(false);

	const total = $derived(etapasDoFluxo(etapas).length);
	const grupos = $derived(agruparEtapas(etapas, hojeIso));
	const idDoGrupo = $props.id();
</script>

<div class="etapas">
	<div class="contagem">
		<p>{plural(total, 'etapa')}</p>
		{#if podeCriar}
			<button type="button" class="nova" aria-haspopup="dialog" onclick={onNovaEtapa}>
				<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
					<path d="M10 3.5v13M3.5 10h13" />
				</svg>
				Nova etapa
			</button>
		{/if}
	</div>

	{#each grupos as grupo (grupo.grupo)}
		{@const recolhivel = grupo.grupo === 'concluidas'}
		{@const aberto = !recolhivel || concluidasAbertas}
		<section class="grupo" aria-labelledby={`${idDoGrupo}-${grupo.grupo}`}>
			<h2 class="titulo-grupo" id={`${idDoGrupo}-${grupo.grupo}`}>
				{#if recolhivel}
					<button
						type="button"
						class="recolher"
						aria-expanded={concluidasAbertas}
						aria-controls={`${idDoGrupo}-${grupo.grupo}-lista`}
						onclick={() => (concluidasAbertas = !concluidasAbertas)}
					>
						<svg class="seta" class:girada={concluidasAbertas} viewBox="0 0 8 14" width="8" height="14" aria-hidden="true">
							<path d="M1.5 1.5 6.5 7l-5 5.5" />
						</svg>
						{grupo.rotulo}
						<span class="selo">{grupo.etapas.length}</span>
					</button>
				{:else}
					{grupo.rotulo}
					<span class="selo" class:perigo={grupo.grupo === 'vencidas'}>{grupo.etapas.length}</span>
				{/if}
			</h2>
			{#if aberto}
				<div class="cartao" id={`${idDoGrupo}-${grupo.grupo}-lista`}>
					{#each grupo.etapas as etapa (etapa.id)}
						{@const legenda = legendaDoPrazo(etapa, hojeIso)}
						{@const siglas = siglasDosResponsaveis(etapa)}
						<div class="item" class:destaque={etapa.id === destaqueId} data-etapa-id={etapa.id}>
							<LinhaLista
								rotulo={etapa.descricao?.trim() || 'Etapa sem nome'}
								onEscolher={() => onAbrirEtapa(etapa.id)}
							>
								{#snippet icone()}
									<IconeSituacao tipo="etapa" situacao={situacaoDaEtapa(etapa, hojeIso)} />
								{/snippet}
								{#snippet detalhe()}
									{#if legenda}<span class:perigo={legenda.perigo}>{legenda.texto}</span>{/if}{legenda && siglas
										? ' · '
										: ''}{siglas}
								{/snippet}
							</LinhaLista>
						</div>
					{/each}
				</div>
			{/if}
		</section>
	{/each}
</div>

<style>
	.contagem {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 44px;
	}
	.contagem p {
		margin: 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.nova {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 44px;
		margin-right: -2px;
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--ds-color-primary-600);
		font: inherit;
		font-size: 17px;
		font-weight: 600;
	}
	.nova path {
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
	}
	.grupo {
		margin-top: 4px;
	}
	.grupo + .grupo {
		margin-top: 24px;
	}
	.titulo-grupo {
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 32px;
		margin: 0 0 8px;
		font-size: 20px;
		line-height: 24px;
		font-weight: 700;
	}
	.recolher {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-height: 44px;
		margin: -6px 0;
		padding: 0;
		border: 0;
		background: transparent;
		color: inherit;
		font: inherit;
	}
	.seta {
		margin-right: 4px;
		color: var(--ds-color-neutral-600);
		transition: transform 0.16s ease;
	}
	.seta.girada {
		transform: rotate(90deg);
	}
	.seta path {
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.selo {
		min-width: 22px;
		height: 22px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 0 7px;
		border-radius: 7px;
		background: var(--ds-color-neutral-100);
		color: var(--ds-color-neutral-600);
		font-size: 15px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.selo.perigo {
		background: var(--ds-color-danger-50);
		color: var(--ds-color-danger-600);
	}
	.cartao {
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	/* Cada LinhaLista é a única filha do seu .item (o fio dela sumiria em
	   todas): o fio volta em todas menos na última linha do grupo. */
	.item:not(:last-child) :global(.linha::after) {
		display: block;
	}
	.item.destaque {
		background: var(--ds-color-primary-50);
		transition: background-color 0.6s ease;
	}
	.perigo {
		color: var(--ds-color-danger-600);
	}
	.nova:focus-visible,
	.recolher:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
		border-radius: 8px;
	}
	@media (prefers-reduced-motion: reduce) {
		.seta,
		.item.destaque {
			transition: none;
		}
	}
</style>
