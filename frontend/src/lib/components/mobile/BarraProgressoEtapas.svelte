<script lang="ts">
	/**
	 * Barra de progresso de etapas do app mobile (cartão da lista de Projetos e
	 * Resumo do projeto): 6pt, raio 3, trilho neutral-100, preenchimento
	 * primary-600. Legenda 13 embaixo: "N de M etapas" à esquerda e, à direita,
	 * "N vencidas" (vermelho, semibold) ou "No prazo" (cinza).
	 *
	 * Sem o número de vencidas (`vencidas={null}`), a direita vem de `atrasado`:
	 * "Com atraso" (vermelho), "No prazo" ou nada (`null`, ainda não se sabe).
	 *
	 * Exemplo:
	 *   <BarraProgressoEtapas concluidas={8} total={13} vencidas={4} />
	 *   <BarraProgressoEtapas concluidas={6} total={15} vencidas={null} atrasado={true} />
	 */
	import { progressoDasEtapas } from '$lib/utils/progressoEtapas';

	interface Props {
		concluidas: number;
		total: number;
		/** `null` = número desconhecido (a legenda usa `atrasado`). */
		vencidas: number | null;
		/** Só com `vencidas={null}`: `true` "Com atraso", `false` "No prazo", `null` nada. */
		atrasado?: boolean | null;
	}

	let { concluidas, total, vencidas, atrasado = null }: Props = $props();

	const progresso = $derived(progressoDasEtapas({ concluidas, total, vencidas, atrasado }));
</script>

<div class="progresso">
	<div
		class="trilho"
		role="progressbar"
		aria-valuemin={0}
		aria-valuemax={100}
		aria-valuenow={Math.round(progresso.fracao * 100)}
		aria-valuetext={progresso.textoEtapas}
		aria-label="Etapas concluídas"
	>
		<span class="feito" style:width={`${progresso.fracao * 100}%`}></span>
	</div>
	<div class="legenda">
		<span>{progresso.textoEtapas}</span>
		<span class:atrasado={progresso.atrasado}>{progresso.textoPrazo}</span>
	</div>
</div>

<style>
	.trilho {
		height: 6px;
		border-radius: 3px;
		background: var(--ds-color-neutral-100);
		overflow: hidden;
	}
	.feito {
		display: block;
		height: 100%;
		border-radius: 3px;
		background: var(--ds-color-primary-600);
	}
	.legenda {
		margin-top: 8px;
		display: flex;
		justify-content: space-between;
		gap: 12px;
		font-size: 13px;
		line-height: 16px;
		color: var(--ds-color-neutral-600);
		font-variant-numeric: tabular-nums;
	}
	.atrasado {
		color: var(--ds-color-danger-600);
		font-weight: 600;
	}
</style>
