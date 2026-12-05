<script lang="ts">
	/**
	 * Folha "Etapa vinculada" do filtro da aba Tarefas (abre por cima da folha
	 * "Filtros"): "Todas" e as etapas do projeto que têm tarefa, com quantas
	 * tarefas cada uma tem. Escolha única; escolher fecha a folha.
	 *
	 * A página Tarefas reusa a folha para o "Projeto" do ESCOPO (`titulo` e
	 * `rotuloTodas` trocados; o formato `{ id, rotulo, total }` é o mesmo).
	 *
	 * Exemplo:
	 *   <TarefasFolhaEtapa open={etapaAberta} etapas={etapasDasTarefas(tarefas)}
	 *     valor={rascunho.etapa} onEscolher={(id) => (rascunho.etapa = id)}
	 *     onFechar={() => (etapaAberta = false)} />
	 */
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import type { EtapaDoFiltro } from '$lib/utils/filtrosTarefasMobile';

	interface Props {
		open: boolean;
		etapas: readonly EtapaDoFiltro[];
		/** Etapa escolhida; `null` = todas. */
		valor: number | null;
		onEscolher: (etapaId: number | null) => void;
		onFechar: () => void;
		titulo?: string;
		/** Rótulo da opção "sem filtro" (`null`). */
		rotuloTodas?: string;
	}

	let {
		open,
		etapas,
		valor,
		onEscolher,
		onFechar,
		titulo = 'Etapa vinculada',
		rotuloTodas = 'Todas'
	}: Props = $props();

	function escolher(etapaId: number | null): void {
		onEscolher(etapaId);
		onFechar();
	}
</script>

<FolhaInferior {open} {titulo} {onFechar}>
	<div class="opcoes" role="radiogroup" aria-label={titulo}>
		<LinhaLista rotulo={rotuloTodas} marcada={valor === null} onEscolher={() => escolher(null)} />
		{#each etapas as etapa (etapa.id)}
			<LinhaLista
				rotulo={etapa.rotulo}
				valor={etapa.total}
				marcada={valor === etapa.id}
				onEscolher={() => escolher(etapa.id)}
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
