<script lang="ts">
	/**
	 * Fileira de filtros de Pendentes no celular (o padrão de Projetos), com
	 * rolagem horizontal até a borda: botão de ajustes com o selo, a pílula
	 * "Ordenar por: …" (não é filtro: fora do selo e do "Limpar") e as pílulas na
	 * ordem dos filtros do desktop — Janela ("Atrasados", "Próximos 7
	 * Dias"…), Área, Responsável e Prioridade. Pílula ativa mostra o valor.
	 *
	 * A janela sempre tem valor (o desktop abre em Atrasados); ela só fica
	 * "ativa" (azul) fora da padrão, como conta o selo.
	 *
	 * Exemplo:
	 *   <PendentesFiltrosLinha selo={1} ordem="atraso" onOrdem={…} janela="Próximos 7 Dias" janelaAtiva
	 *     area={{ rotulo: 'Área', ativa: false }} responsavel="" prioridade=""
	 *     onAjustes={…} onPeriodo={…} onArea={…} onResponsavel={…} />
	 */
	import BotaoAjustesFiltro from '$lib/components/mobile/BotaoAjustesFiltro.svelte';
	import PilulaFiltro from '$lib/components/mobile/PilulaFiltro.svelte';
	import {
		ORDEM_PADRAO_DE_PENDENTES,
		ROTULOS_DAS_ORDENS_DE_PENDENTES
	} from '$lib/utils/pendentesOrdem';
	import { prioridadeLabel } from '$lib/utils/taskLabels';
	import type { PendingOrdem } from '$lib/types/pendentes';

	interface Props {
		selo: number;
		ordem: PendingOrdem;
		/** Rótulo curto da janela ativa (o "Janela ativa: …" do desktop). */
		janela: string;
		janelaAtiva: boolean;
		/** `null` = usuário sem áreas para escolher (a pílula some). */
		area: { rotulo: string; ativa: boolean } | null;
		responsavel: string;
		prioridade: string;
		onAjustes: () => void;
		onOrdem: () => void;
		onPeriodo: () => void;
		onArea: () => void;
		onResponsavel: () => void;
	}

	let {
		selo,
		ordem,
		janela,
		janelaAtiva,
		area,
		responsavel,
		prioridade,
		onAjustes,
		onOrdem,
		onPeriodo,
		onArea,
		onResponsavel
	}: Props = $props();

	const rotuloPrioridade = $derived(prioridadeLabel(prioridade || null) ?? 'Prioridade');
</script>

<div class="fileira" role="group" aria-label="Filtros de projetos pendentes">
	<BotaoAjustesFiltro {selo} onAbrir={onAjustes} />
	<PilulaFiltro
		prefixo="Ordenar por:"
		rotulo={ROTULOS_DAS_ORDENS_DE_PENDENTES[ordem]}
		ativa={ordem !== ORDEM_PADRAO_DE_PENDENTES}
		onAbrir={onOrdem}
	/>
	<PilulaFiltro
		rotulo={janela}
		ativa={janelaAtiva}
		onAbrir={onPeriodo}
		rotuloAcessivel={`Janela ativa: ${janela}`}
	/>
	{#if area}
		<PilulaFiltro
			rotulo={area.rotulo}
			ativa={area.ativa}
			onAbrir={onArea}
			rotuloAcessivel={`Área responsável: ${area.ativa ? area.rotulo : 'todas'}`}
		/>
	{/if}
	<PilulaFiltro
		rotulo={responsavel || 'Responsável'}
		ativa={responsavel !== ''}
		onAbrir={onResponsavel}
		rotuloAcessivel={`Responsável: ${responsavel || 'todos'}`}
	/>
	<PilulaFiltro
		rotulo={rotuloPrioridade}
		ativa={prioridade !== ''}
		onAbrir={onAjustes}
		rotuloAcessivel={`Prioridade: ${prioridade ? rotuloPrioridade : 'todas'}`}
	/>
</div>

<style>
	/* Vai de borda a borda (rola por baixo da margem de 20); o respiro de 6 em
	   cima e embaixo cabe o selo e o alvo de toque de 44 das pílulas. */
	.fileira {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0 -20px;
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
