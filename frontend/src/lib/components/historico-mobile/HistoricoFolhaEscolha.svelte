<script lang="ts" generics="T extends string">
	/**
	 * Folha pequena de escolha única do Histórico no celular: as opções de um
	 * select do drawer do desktop ("Tipo de evento": Todos, Projeto, Etapas,
	 * Sistema; "Período": Todo período, 7, 30 e 90 dias) com o check na atual.
	 * Escolher aplica e fecha, como a folha "Período" de Pendentes.
	 *
	 * Exemplo:
	 *   <HistoricoFolhaEscolha open={folha === 'tipo'} titulo="Tipo de evento"
	 *     opcoes={OPCOES_DE_TIPO} valor={tipo} onEscolher={escolherTipo} onFechar={fechar} />
	 */
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import type { OpcaoDoFiltro } from '$lib/utils/historicoMobile';

	interface Props {
		open: boolean;
		titulo: string;
		opcoes: readonly OpcaoDoFiltro<T>[];
		valor: T;
		/** A tela troca o filtro e fecha a folha. */
		onEscolher: (valor: T) => void;
		onFechar: () => void;
	}

	let { open, titulo, opcoes, valor, onEscolher, onFechar }: Props = $props();
</script>

<FolhaInferior {open} {titulo} {onFechar}>
	<div class="opcoes" role="radiogroup" aria-label={titulo}>
		{#each opcoes as opcao (opcao.valor)}
			<LinhaLista rotulo={opcao.rotulo} marcada={valor === opcao.valor} onEscolher={() => onEscolher(opcao.valor)} />
		{/each}
	</div>
</FolhaInferior>

<style>
	.opcoes {
		padding-bottom: 12px;
	}
	/* Fio recuado dos dois lados, como nas folhas de Pendentes. */
	.opcoes :global(.linha::after) {
		right: 20px;
	}
</style>
