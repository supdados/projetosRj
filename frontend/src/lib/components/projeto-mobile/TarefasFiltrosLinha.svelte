<script lang="ts">
	/**
	 * Topo da aba Tarefas do projeto no celular (desenho 6B): fileira com o botão
	 * de ajustes (selo = campos filtrados) e as pílulas rápidas liga/desliga
	 * "Minhas", "Alta prioridade" e "Criadas por mim" — o mesmo estado da folha
	 * "Filtros". Com filtro ligado, embaixo: "4 de 26 tarefas · Limpar" (sem o
	 * "Limpar" quando nada sobrou: o cartão de vazio já oferece "Limpar filtros").
	 *
	 * Sem usuário conhecido (`meuId` null), "Minhas", "Criadas por mim" e "Para
	 * eu validar" somem.
	 *
	 * A página Tarefas reusa a fileira com outras pílulas (`pilulas`: "Minhas",
	 * "Para eu validar", "Alta prioridade"), o selo somando a área (`selo`) e a
	 * linha de resultado forçada por ela, com "Limpar" até no zero
	 * (`resultadoSempre`, desenho 10A).
	 *
	 * Exemplo:
	 *   <TarefasFiltrosLinha {filtros} {meuId} mostradas={4} total={26}
	 *     onAjustes={() => (folha = true)} onMudar={aplicar} onLimpar={limpar} />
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
		textoDoResultado,
		type FiltrosDeTarefas
	} from '$lib/utils/filtrosTarefasMobile';

	/** Pílulas rápidas que a fileira pode mostrar. */
	type PilulaDeTarefas = 'minhas' | 'paraEuValidar' | 'alta' | 'criadas';

	interface Props {
		filtros: FiltrosDeTarefas;
		meuId: number | null;
		mostradas: number;
		total: number;
		onAjustes: () => void;
		onMudar: (filtros: FiltrosDeTarefas) => void;
		onLimpar: () => void;
		/** Pílulas, na ordem (padrão: as da aba do projeto). */
		pilulas?: readonly PilulaDeTarefas[];
		/** Selo por fora (ex.: + área na página Tarefas); padrão: campos de `filtros`. */
		selo?: number;
		/**
		 * Força a linha "N de M · Limpar", com o "Limpar" mesmo quando nada
		 * sobrou (desenho 10A-3); a página liga quando há filtro ou busca.
		 */
		resultadoSempre?: boolean;
	}

	let {
		filtros,
		meuId,
		mostradas,
		total,
		onAjustes,
		onMudar,
		onLimpar,
		pilulas = ['minhas', 'alta', 'criadas'],
		selo: seloDeFora,
		resultadoSempre = false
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

{#if selo > 0 || resultadoSempre}
	<p class="resultado" aria-live="polite">
		<span>{textoDoResultado(mostradas, total)}</span>
		{#if mostradas > 0 || resultadoSempre}
			<span aria-hidden="true">·</span>
			<button type="button" class="limpar" onclick={onLimpar}>Limpar</button>
		{/if}
	</p>
{/if}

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
	.resultado {
		display: flex;
		align-items: center;
		gap: 6px;
		min-height: 20px;
		margin: 8px 0 0;
		font-size: 13px;
		line-height: 18px;
		color: var(--ds-color-neutral-600);
		font-variant-numeric: tabular-nums;
	}
	.limpar {
		position: relative;
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--ds-color-primary-600);
		font: inherit;
		font-weight: 500;
	}
	/* Alvo de toque de 44px sem empurrar a linha. */
	.limpar::after {
		content: '';
		position: absolute;
		inset: -13px -10px;
	}
	.limpar:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
		border-radius: 4px;
	}
</style>
