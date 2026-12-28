<script lang="ts">
	/**
	 * Calendário que abre DENTRO da folha "Nova etapa", logo abaixo da linha
	 * Início/Fim: mês com setas, iniciais D S T Q Q S S e o período marcado
	 * (anel primary-600 no início, círculo cheio no fim, faixa primary-50 entre
	 * os dois). Dias fora do alcance ficam desativados (`utils/calendarioMobile`).
	 *
	 * Grade acessível: cada dia é um botão com o nome por extenso e
	 * `aria-pressed` no escolhido; setas do mês com nome.
	 *
	 * Exemplo:
	 *   <CalendarioPeriodo campo="fim" inicio="2026-12-07" fim={fim} onEscolher={(iso) => (fim = iso)} />
	 */
	import {
		INICIAIS_DA_SEMANA,
		diaDesativado,
		hojeIsoLocal,
		marcaDoDia,
		mesDaData,
		mesVizinho,
		nomeAcessivelDoDia,
		nomeDoMes,
		semanasDoMes,
		type CampoDaData,
		type MesDoCalendario
	} from '$lib/utils/calendarioMobile';

	interface Props {
		campo: CampoDaData;
		inicio: string | null;
		fim: string | null;
		/** Mudar o início leva o fim junto: nenhum início fica fora do alcance. */
		fimAcompanha?: boolean;
		onEscolher: (iso: string) => void;
	}

	let { campo, inicio, fim, fimAcompanha = false, onEscolher }: Props = $props();

	/** Abre no mês da data que está sendo escolhida (ou da outra, ou de hoje). */
	function mesInicial(): MesDoCalendario {
		const referencia = (campo === 'fim' ? (fim ?? inicio) : (inicio ?? fim)) ?? hojeIsoLocal();
		return mesDaData(referencia);
	}

	let mes = $state<MesDoCalendario>(mesInicial());
	const semanas = $derived(semanasDoMes(mes));
	const escolhido = $derived(campo === 'fim' ? fim : inicio);
	const titulo = $derived(nomeDoMes(mes));
</script>

<div class="calendario">
	<div class="topo">
		<p class="mes" aria-live="polite">{titulo}</p>
		<div class="setas">
			<button
				type="button"
				class="seta"
				aria-label="Mês anterior"
				onclick={() => (mes = mesVizinho(mes, -1))}
			>
				<svg viewBox="0 0 12 20" width="12" height="20" aria-hidden="true"><path d="M10 2 2 10l8 8" /></svg>
			</button>
			<button
				type="button"
				class="seta"
				aria-label="Próximo mês"
				onclick={() => (mes = mesVizinho(mes, 1))}
			>
				<svg viewBox="0 0 12 20" width="12" height="20" aria-hidden="true"><path d="m2 2 8 8-8 8" /></svg>
			</button>
		</div>
	</div>

	<div class="grade" role="group" aria-label={titulo}>
		{#each INICIAIS_DA_SEMANA as inicial, i (i)}
			<span class="inicial" aria-hidden="true">{inicial}</span>
		{/each}
		{#each semanas as semana, s (s)}
			{#each semana as iso, d (`${s}-${d}`)}
				{#if iso === null}
					<span class="casa"></span>
				{:else}
					{@const marca = marcaDoDia(iso, inicio, fim)}
					{@const desativado = diaDesativado(iso, campo, inicio, fim, fimAcompanha)}
					<span
						class="casa"
						class:faixa-cheia={marca === 'entre'}
						class:faixa-direita={marca === 'inicio' && fim !== null && inicio !== null}
						class:faixa-esquerda={marca === 'fim' && inicio !== null}
					>
						<button
							type="button"
							class="dia"
							class:anel={marca === 'inicio' || (marca === 'unico' && campo === 'inicio')}
							class:cheio={marca === 'fim' || (marca === 'unico' && campo === 'fim')}
							aria-label={nomeAcessivelDoDia(iso)}
							aria-pressed={iso === escolhido}
							disabled={desativado}
							onclick={() => onEscolher(iso)}
						>
							{Number(iso.slice(8, 10))}
						</button>
					</span>
				{/if}
			{/each}
		{/each}
	</div>
</div>

<style>
	.calendario {
		padding: 8px 20px 14px;
	}
	.topo {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-right: -8px;
	}
	.mes {
		margin: 0;
		font-size: 17px;
		line-height: 22px;
		font-weight: 600;
	}
	.setas {
		display: flex;
	}
	.seta {
		width: 44px;
		height: 44px;
		display: flex;
		align-items: center;
		justify-content: center;
		border: 0;
		padding: 0;
		background: transparent;
		color: var(--ds-color-primary-600);
	}
	.seta path {
		fill: none;
		stroke: currentColor;
		stroke-width: 2.2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.grade {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		row-gap: 4px;
		margin-top: 6px;
	}
	.inicial {
		height: 28px;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 13px;
		font-weight: 600;
		color: var(--ds-color-neutral-400);
	}
	.casa {
		position: relative;
		height: 40px;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	/* Faixa do período: cheia entre as pontas, meia nas pontas. */
	.faixa-cheia::before,
	.faixa-direita::before,
	.faixa-esquerda::before {
		content: '';
		position: absolute;
		top: 2px;
		bottom: 2px;
		left: 0;
		right: 0;
		background: var(--ds-color-primary-50);
	}
	.faixa-direita::before {
		left: 50%;
	}
	.faixa-esquerda::before {
		right: 50%;
	}
	.dia {
		position: relative;
		width: 36px;
		height: 36px;
		display: flex;
		align-items: center;
		justify-content: center;
		border: 0;
		border-radius: 18px;
		padding: 0;
		background: transparent;
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 20px;
		line-height: 24px;
		font-variant-numeric: tabular-nums;
	}
	/* Alvo de 44 sem crescer o círculo. */
	.dia::after {
		content: '';
		position: absolute;
		inset: -4px;
	}
	.dia:disabled {
		color: var(--ds-color-neutral-300);
	}
	.dia.anel {
		background: var(--ds-color-neutral-0);
		box-shadow: inset 0 0 0 2px var(--ds-color-primary-600);
		color: var(--ds-color-primary-600);
		font-weight: 600;
	}
	.dia.cheio {
		background: var(--ds-color-primary-600);
		color: var(--ds-color-neutral-0);
		font-weight: 600;
	}
	.dia:not(:disabled):not(.cheio):active {
		background: var(--ds-color-neutral-100);
	}
	.dia:focus-visible,
	.seta:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 1px;
		border-radius: 18px;
	}
</style>
