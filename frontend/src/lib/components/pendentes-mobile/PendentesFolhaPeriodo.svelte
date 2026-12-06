<script lang="ts">
	/**
	 * Folha pequena "Período" de Pendentes no celular: as 4 janelas do select
	 * do desktop ("Projetos Atrasados", "Próximos 7 Dias", "Próximos 14 Dias",
	 * "Próximos 21 Dias", rótulos do backend) com o check na atual. Escolher
	 * aplica e fecha, como a folha "Agrupar por" de Tarefas. Abre pela pílula da
	 * janela.
	 *
	 * Exemplo:
	 *   <PendentesFolhaPeriodo open={folha === 'periodo'} valor={periodo}
	 *     periodos={opcoes.periodos} onEscolher={trocarPeriodo} onFechar={fechar} />
	 */
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import type { PendingPeriodOption, PendingPeriodo } from '$lib/types/pendentes';

	interface Props {
		open: boolean;
		valor: PendingPeriodo;
		periodos: readonly PendingPeriodOption[];
		/** A página troca a janela e fecha a folha. */
		onEscolher: (periodo: PendingPeriodo) => void;
		onFechar: () => void;
	}

	let { open, valor, periodos, onEscolher, onFechar }: Props = $props();
</script>

<FolhaInferior {open} titulo="Período" {onFechar}>
	<div class="opcoes" role="radiogroup" aria-label="Período">
		{#each periodos as opcao (opcao.value)}
			<LinhaLista rotulo={opcao.label} marcada={valor === opcao.value} onEscolher={() => onEscolher(opcao.value)} />
		{/each}
	</div>
</FolhaInferior>

<style>
	.opcoes {
		padding-bottom: 12px;
	}
	/* Fio recuado dos dois lados, como na folha "Filtros". */
	.opcoes :global(.linha::after) {
		right: 20px;
	}
</style>
