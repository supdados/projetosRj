<script lang="ts">
	/**
	 * Barra fina das etapas (concluídas · atrasadas · resto) da página de dentro
	 * da coleção: no topo e em cada projeto da tabela. Decorativa: quem usa põe os
	 * números em texto ao lado.
	 *
	 * Exemplo:
	 *   <ColecaoBarraEtapas total={22} concluidas={18} atrasadas={4} />
	 */
	import { andamentoDoCartao } from '$lib/utils/colecaoCapa';
	import { COR_DA_PARTE } from '$lib/utils/coresDasEtapas';

	interface Props {
		total: number;
		concluidas: number;
		atrasadas: number;
	}

	let { total, concluidas, atrasadas }: Props = $props();

	const partes = $derived(
		andamentoDoCartao({
			etapas_total: total,
			etapas_concluidas: concluidas,
			etapas_em_andamento: 0,
			etapas_atrasadas: atrasadas
		}).partes
	);
</script>

<div class="flex h-1.5 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
	{#each partes as parte (parte.faixa)}
		<span class={COR_DA_PARTE[parte.faixa]} style:flex="{parte.valor} 0 0"></span>
	{:else}
		<span class="flex-1 {COR_DA_PARTE.resto}"></span>
	{/each}
</div>
