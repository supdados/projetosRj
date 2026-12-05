<script lang="ts">
	/**
	 * Seção SITUAÇÃO das folhas de filtro de tarefas: as 5 situações com o
	 * ícone, quantas sobrariam marcando cada uma (com os OUTROS filtros) e o
	 * check de escolha múltipla. Os números ficam na mesma coluna com ou sem check.
	 *
	 * Exemplo:
	 *   <FiltroSituacaoTarefas marcadas={rascunho.situacoes} {contagens}
	 *     onAlternar={(s) => (rascunho.situacoes = alternarNaLista(rascunho.situacoes, s))} />
	 */
	import IconeSituacao from '$lib/components/mobile/IconeSituacao.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import SecaoDoFiltro from './SecaoDoFiltro.svelte';
	import { STATUS_LABELS, TASK_STATUS_ORDER, type TaskStatus } from '$lib/utils/taskStatus';

	interface Props {
		marcadas: readonly TaskStatus[];
		contagens: Readonly<Record<TaskStatus, number>>;
		onAlternar: (situacao: TaskStatus) => void;
	}

	let { marcadas, contagens, onAlternar }: Props = $props();
</script>

<SecaoDoFiltro titulo="Situação">
	{#snippet children(idDoTitulo)}
		<div role="group" aria-labelledby={idDoTitulo}>
			{#each TASK_STATUS_ORDER as situacao (situacao)}
				{@const marcada = marcadas.includes(situacao)}
				<LinhaLista
					rotulo={STATUS_LABELS[situacao]}
					{marcada}
					multipla
					onEscolher={() => onAlternar(situacao)}
				>
					{#snippet icone()}<IconeSituacao tipo="tarefa" {situacao} />{/snippet}
					{#snippet fim()}
						<span class="contagem">{contagens[situacao]}</span>
						<!-- Vaga do check: os números ficam na mesma coluna. -->
						{#if !marcada}<span class="vaga-check" aria-hidden="true"></span>{/if}
					{/snippet}
				</LinhaLista>
			{/each}
		</div>
	{/snippet}
</SecaoDoFiltro>

<style>
	.contagem {
		flex: none;
		color: var(--ds-color-neutral-600);
		font-variant-numeric: tabular-nums;
	}
	.vaga-check {
		flex: none;
		width: 20px;
	}
</style>
