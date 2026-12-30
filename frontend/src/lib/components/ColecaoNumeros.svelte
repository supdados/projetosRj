<script lang="ts">
	/**
	 * Faixa de números no pé do cartão do topo da coleção: progresso, projetos
	 * atrasados, projetos concluídos e prazo mais distante, separados por linha
	 * fina (duas colunas em janela estreita).
	 *
	 * Exemplo:
	 *   <ColecaoNumeros {colecao} atrasados={4} concluidos={0} prazo="2028-02-17" />
	 */
	import ColecaoBarraEtapas from '$lib/components/ColecaoBarraEtapas.svelte';
	import type { ColecaoResumo } from '$lib/types/collections';
	import { formatIsoDateBR } from '$lib/utils/dateFormat';

	interface Props {
		colecao: ColecaoResumo;
		/** Projetos com prazo vencido. */
		atrasados: number;
		/** Projetos finalizados. */
		concluidos: number;
		/** ISO YYYY-MM-DD do prazo mais distante; `null` = nenhum projeto com data. */
		prazo: string | null;
	}

	let { colecao, atrasados, concluidos, prazo }: Props = $props();

	const numeroCls = 'shrink-0 whitespace-nowrap font-heading text-2xl font-bold tabular-nums';
	const parteCls = 'flex items-baseline gap-2 px-5 py-3 border-border-subtle';
</script>

<div
	class="grid grid-cols-2 border-t border-border-subtle text-sm text-text-muted xl:grid-cols-[minmax(0,1.7fr)_minmax(max-content,1fr)_minmax(max-content,1fr)_minmax(max-content,1.25fr)]"
>
	<div class="flex items-center gap-4 px-5 py-3">
		<span class="{numeroCls} text-text-primary">{colecao.progresso_pct}%</span>
		<div class="flex min-w-0 flex-1 flex-col gap-1.5">
			<span class="leading-4">
				{colecao.etapas_concluidas} de {colecao.etapas_total}
				{colecao.etapas_total === 1 ? 'etapa concluída' : 'etapas concluídas'}
			</span>
			<ColecaoBarraEtapas
				total={colecao.etapas_total}
				concluidas={colecao.etapas_concluidas}
				atrasadas={colecao.etapas_atrasadas ?? 0}
			/>
		</div>
	</div>
	<div class="{parteCls} border-l">
		<span class="{numeroCls} {atrasados > 0 ? 'text-danger' : 'text-text-primary'}">{atrasados}</span>
		{atrasados === 1 ? 'projeto atrasado' : 'projetos atrasados'}
	</div>
	<div class="{parteCls} border-t xl:border-l xl:border-t-0">
		<span class="{numeroCls} text-text-primary">{concluidos}</span>
		{concluidos === 1 ? 'projeto concluído' : 'projetos concluídos'}
	</div>
	<div class="{parteCls} border-l border-t xl:border-t-0">
		{#if prazo}
			<time datetime={prazo} class="{numeroCls} text-text-primary">{formatIsoDateBR(prazo)}</time>
		{:else}
			<span class="{numeroCls} text-text-primary">—</span>
		{/if}
		prazo mais distante
	</div>
</div>
