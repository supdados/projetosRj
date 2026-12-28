<script lang="ts">
	/**
	 * Topo da aba Tarefas do projeto no celular (desenho 6B): fileira com o botão
	 * de ajustes (selo = campos filtrados) e as pílulas rápidas liga/desliga
	 * "Minhas", "Alta prioridade" e "Criadas por mim" — o mesmo estado da folha
	 * "Filtros". Sem linha de contagem: limpa-se desligando as pílulas ou na folha.
	 *
	 * Sem usuário conhecido (`meuId` null), "Minhas", "Criadas por mim" e "Para
	 * eu validar" somem.
	 *
	 * A página Tarefas reusa a fileira com outras pílulas
	 * (`pilulas`: "Minhas", "Para eu validar", "Alta prioridade") e o selo
	 * somando a área (`selo`).
	 *
	 * Exemplo:
	 *   <TarefasFiltrosLinha {filtros} {meuId} onAjustes={() => (folha = true)} onMudar={aplicar} />
	 */
	import BotaoAjustesFiltro from '$lib/components/mobile/BotaoAjustesFiltro.svelte';
	import PilulaFiltro from '$lib/components/mobile/PilulaFiltro.svelte';
	import { alternarParaEuValidar, paraEuValidarAtiva } from '$lib/utils/tarefasPaginaMobile';
	import {
		altaPrioridadeAtiva,
		alternarAltaPrioridade,
		alternarCriadasPorMim,
		alternarMinhas,
		contarCamposAtivos,
		minhasAtiva,
		type FiltrosDeTarefas
	} from '$lib/utils/filtrosTarefasMobile';

	/** Pílulas rápidas que a fileira pode mostrar. */
	type PilulaDeTarefas = 'minhas' | 'paraEuValidar' | 'alta' | 'criadas';

	interface Props {
		filtros: FiltrosDeTarefas;
		meuId: number | null;
		onAjustes: () => void;
		onMudar: (filtros: FiltrosDeTarefas) => void;
		/** Pílulas, na ordem (padrão: as da aba do projeto). */
		pilulas?: readonly PilulaDeTarefas[];
		/** Selo por fora (ex.: + área na página Tarefas); padrão: campos de `filtros`. */
		selo?: number;
	}

	let {
		filtros,
		meuId,
		onAjustes,
		onMudar,
		pilulas = ['minhas', 'alta', 'criadas'],
		selo: seloDeFora
	}: Props = $props();

	const selo = $derived(seloDeFora ?? contarCamposAtivos(filtros));
	const comUsuario = $derived(meuId !== null);
</script>

<div class="fileira" role="group" aria-label="Filtros de tarefas">
	<BotaoAjustesFiltro {selo} onAbrir={onAjustes} />
	{#each pilulas as pilula (pilula)}
		{#if pilula === 'minhas' && comUsuario}
			<PilulaFiltro
				rotulo="Minhas"
				pressionada={minhasAtiva(filtros, meuId)}
				onAbrir={() => onMudar(alternarMinhas(filtros, meuId))}
			/>
		{:else if pilula === 'paraEuValidar' && comUsuario}
			<PilulaFiltro
				rotulo="Para eu validar"
				pressionada={paraEuValidarAtiva(filtros, meuId)}
				onAbrir={() => onMudar(alternarParaEuValidar(filtros, meuId))}
			/>
		{:else if pilula === 'alta'}
			<PilulaFiltro
				rotulo="Alta prioridade"
				pressionada={altaPrioridadeAtiva(filtros)}
				onAbrir={() => onMudar(alternarAltaPrioridade(filtros))}
			/>
		{:else if pilula === 'criadas' && comUsuario}
			<PilulaFiltro
				rotulo="Criadas por mim"
				pressionada={filtros.criadasPorMim}
				onAbrir={() => onMudar(alternarCriadasPorMim(filtros))}
			/>
		{/if}
	{/each}
</div>

<style>
	/* Vai de borda a borda (rola por baixo da margem de 20); o respiro de 6 em
	   cima e embaixo cabe o selo e o alvo de toque de 44 das pílulas. O -6 no
	   topo deixa as pílulas a 16 do controle segmentado, como no desenho. */
	.fileira {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: -6px -20px 0;
		padding: 6px 20px;
		overflow-x: auto;
		overscroll-behavior-x: contain;
		scrollbar-width: none;
		-webkit-overflow-scrolling: touch;
	}
	.fileira::-webkit-scrollbar {
		display: none;
	}
</style>
