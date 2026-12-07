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
	 * A fileira é a `TarefasFiltrosLinha` da aba do projeto, sem a linha de
	 * resultado dela (`semResultado`).
	 *
	 * Exemplo:
	 *   <TarefasPaginaFiltros filtros={aplicados} {meuId} {selo} onAjustes={abrirFiltros}
	 *     onMudar={mudarFiltros} onLimpar={limpar} />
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
		onLimpar: () => void;
	}

	let { filtros, meuId, selo, onAjustes, onMudar, onLimpar }: Props = $props();

	const PILULAS_DA_PAGINA = ['minhas', 'paraEuValidar', 'alta'] as const;
</script>

<!-- Com `semResultado` a fileira não mostra números: `mostradas`/`total` só cumprem a assinatura. -->
<TarefasFiltrosLinha
	{filtros}
	{meuId}
	{selo}
	mostradas={0}
	total={0}
	pilulas={PILULAS_DA_PAGINA}
	semResultado
	{onAjustes}
	{onMudar}
	{onLimpar}
/>
