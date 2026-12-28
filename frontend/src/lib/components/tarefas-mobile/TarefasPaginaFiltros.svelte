<script lang="ts">
	/**
	 * Topo de filtros da página Tarefas no celular (desenho 10A): fileira com o
	 * botão de ajustes (selo = campos filtrados + área) e as pílulas rápidas
	 * "Minhas", "Para eu validar" e "Alta prioridade".
	 *
	 * Sem linha de contagem: a "N de M tarefas · Limpar … Por situação ⌄" saiu
	 * em 07/12/2026 (tela poluída). O "Limpar" segue no cartão de vazio e na
	 * folha; o agrupamento foi para a seção "Agrupar por" da folha Filtros.
	 *
	 * A fileira é a `TarefasFiltrosLinha` da aba do projeto.
	 *
	 * Exemplo:
	 *   <TarefasPaginaFiltros filtros={aplicados} {meuId} {selo} onAjustes={abrirFiltros}
	 *     onMudar={mudarFiltros} />
	 */
	import TarefasFiltrosLinha from '$lib/components/projeto-mobile/TarefasFiltrosLinha.svelte';
	import type { FiltrosDeTarefas } from '$lib/utils/filtrosTarefasMobile';

	interface Props {
		filtros: FiltrosDeTarefas;
		meuId: number | null;
		/** Selo do botão de ajustes (campos + área). */
		selo: number;
		onAjustes: () => void;
		onMudar: (filtros: FiltrosDeTarefas) => void;
	}

	let { filtros, meuId, selo, onAjustes, onMudar }: Props = $props();

	const PILULAS_DA_PAGINA = ['minhas', 'paraEuValidar', 'alta'] as const;
</script>

<TarefasFiltrosLinha
	{filtros}
	{meuId}
	{selo}
	pilulas={PILULAS_DA_PAGINA}
	{onAjustes}
	{onMudar}
/>
