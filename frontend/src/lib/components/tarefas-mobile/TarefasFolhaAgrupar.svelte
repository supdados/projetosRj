<script lang="ts">
	/**
	 * Folha pequena "Agrupar por" da página Tarefas no celular: duas linhas de
	 * escolha única (Situação, Projeto) com o check na atual. Escolher aplica e
	 * fecha (sem botão de confirmar). Abre pelo "Por situação ⌄" da linha de
	 * contagem.
	 *
	 * Exemplo:
	 *   <TarefasFolhaAgrupar open={folha === 'agrupar'} valor={agrupamento}
	 *     onEscolher={trocarAgrupamento} onFechar={() => (folha = null)} />
	 */
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import { ROTULOS_DO_AGRUPAMENTO, type AgrupamentoDaPagina } from '$lib/utils/agrupamentoTarefasPagina';

	interface Props {
		open: boolean;
		valor: AgrupamentoDaPagina;
		/** Já fecha a folha: a página só troca o agrupamento. */
		onEscolher: (agrupamento: AgrupamentoDaPagina) => void;
		onFechar: () => void;
	}

	let { open, valor, onEscolher, onFechar }: Props = $props();

	const OPCOES: readonly AgrupamentoDaPagina[] = ['situacao', 'projeto'];
</script>

<FolhaInferior {open} titulo="Agrupar por" {onFechar}>
	<div class="opcoes" role="radiogroup" aria-label="Agrupar por">
		{#each OPCOES as opcao (opcao)}
			<LinhaLista
				rotulo={ROTULOS_DO_AGRUPAMENTO[opcao]}
				marcada={valor === opcao}
				onEscolher={() => onEscolher(opcao)}
			/>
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
