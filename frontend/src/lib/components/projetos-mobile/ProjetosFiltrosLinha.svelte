<script lang="ts">
	/**
	 * Fileira de filtros da lista de Projetos no celular, com rolagem
	 * horizontal até a borda da tela: botão de ajustes (40×32) com o selo azul
	 * que conta os filtros ativos e as pílulas Área, Situação e Prioridade. Uma
	 * pílula ativa mostra o valor escolhido ("GERII", "No prazo", "Alta").
	 *
	 * Com filtros do desktop sem controle no celular (vindos pela URL), a pílula
	 * ativa "+N filtros" entra logo após o botão de ajustes: no fim da fileira
	 * ela ficaria fora da tela (a fileira já transborda num iPhone de 390), e o
	 * ponto é justamente não deixar esses filtros escondidos.
	 *
	 * Exemplo:
	 *   <ProjetosFiltrosLinha selo={2} deFora={1} area={{ rotulo: 'GERII', ativa: true }}
	 *     situacao="no_prazo" prioridade="" onAjustes={…} onDeFora={…} onArea={…}
	 *     onSituacao={…} onPrioridade={…} />
	 */
	import BotaoAjustesFiltro from '$lib/components/mobile/BotaoAjustesFiltro.svelte';
	import PilulaFiltro from '$lib/components/mobile/PilulaFiltro.svelte';
	import {
		rotuloAcessivelDaPilulaDeFora,
		rotuloDaPilulaDeFora
	} from '$lib/utils/projetosFiltrosDeFora';
	import {
		rotuloDaPilulaPrioridade,
		rotuloDaPilulaSituacao,
		type SituacaoDoFiltro
	} from '$lib/utils/projetosMobile';

	interface Props {
		selo: number;
		/** Quantos filtros do desktop estão valendo (0 = sem a pílula "+N filtros"). */
		deFora: number;
		/** `null` = usuário sem áreas para escolher (a pílula some). */
		area: { rotulo: string; ativa: boolean } | null;
		situacao: SituacaoDoFiltro;
		prioridade: string;
		onAjustes: () => void;
		onDeFora: () => void;
		onArea: () => void;
		onSituacao: () => void;
		onPrioridade: () => void;
	}

	let {
		selo,
		deFora,
		area,
		situacao,
		prioridade,
		onAjustes,
		onDeFora,
		onArea,
		onSituacao,
		onPrioridade
	}: Props = $props();

	const rotuloSituacao = $derived(rotuloDaPilulaSituacao(situacao));
	const rotuloPrioridade = $derived(rotuloDaPilulaPrioridade(prioridade));
</script>

<div class="fileira" role="group" aria-label="Filtros de projetos">
	<BotaoAjustesFiltro {selo} onAbrir={onAjustes} />
	{#if deFora > 0}
		<PilulaFiltro
			rotulo={rotuloDaPilulaDeFora(deFora)}
			ativa
			onAbrir={onDeFora}
			rotuloAcessivel={rotuloAcessivelDaPilulaDeFora(deFora)}
		/>
	{/if}
	{#if area}
		<PilulaFiltro
			rotulo={area.rotulo}
			ativa={area.ativa}
			onAbrir={onArea}
			rotuloAcessivel={`Área: ${area.ativa ? area.rotulo : 'todas'}`}
		/>
	{/if}
	<PilulaFiltro
		rotulo={rotuloSituacao}
		ativa={situacao !== ''}
		onAbrir={onSituacao}
		rotuloAcessivel={`Situação: ${situacao ? rotuloSituacao : 'todos'}`}
	/>
	<PilulaFiltro
		rotulo={rotuloPrioridade}
		ativa={prioridade !== ''}
		onAbrir={onPrioridade}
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
