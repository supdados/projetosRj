<script lang="ts">
	/**
	 * Topo SÓBRIO do detalhe da coleção no celular (como o detalhe do projeto,
	 * sem faixa colorida nem ícone gigante): voltar | "⋯"; na linha seguinte o
	 * ícone pequeno da coleção em primary ANTES do título 28 bold, na mesma
	 * linha. Nome longo quebra: o ícone fica preso à PRIMEIRA linha do título,
	 * sem encolher. Abaixo, "9 projetos · 3 áreas" em 15 cinza (e, em coleção
	 * alheia, quem compartilhou e o papel).
	 *
	 * O andamento das etapas mora na aba Resumo (`ColecaoResumoMobile`).
	 *
	 * Exemplo:
	 *   <ColecaoCabecalhoMobile {colecao} onAcoes={() => (acoes = true)} />
	 */
	import { base } from '$app/paths';
	import BotaoIconeMobile from '$lib/components/mobile/BotaoIconeMobile.svelte';
	import ColecaoIconeSvg from '$lib/components/ColecaoIconeSvg.svelte';
	import { dadoDaCapa } from '$lib/utils/inicioMobile';
	import { procedenciaDaColecao } from '$lib/utils/colecoesMobile';
	import type { ColecaoResumo } from '$lib/types/collections';

	interface Props {
		colecao: ColecaoResumo;
		/** Abre a folha de ações; ausente = sem "⋯" (nenhuma ação possível). */
		onAcoes?: () => void;
	}

	let { colecao, onAcoes }: Props = $props();

	const procedencia = $derived(procedenciaDaColecao(colecao));
</script>

<header class="cabecalho">
	<div class="botoes">
		<BotaoIconeMobile icone="voltar" rotulo="Voltar para Coleções" href={`${base}/colecoes`} />
		{#if onAcoes}
			<BotaoIconeMobile icone="mais" rotulo="Mais ações" abre="dialog" onToque={onAcoes} />
		{/if}
	</div>
	<div class="linha-titulo">
		<ColecaoIconeSvg icone={colecao.icone} size={28} class="icone-colecao" />
		<h1 class="titulo" id="colecao-mobile-titulo">{colecao.nome}</h1>
	</div>
	<p class="dado">{dadoDaCapa(colecao)}</p>
	{#if procedencia}<p class="dado">{procedencia}</p>{/if}
</header>

<style>
	.botoes {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 44px;
	}
	.linha-titulo {
		display: flex;
		align-items: flex-start;
		gap: 10px;
		margin-top: 16px;
	}
	/* 3px = (34 de line-height − 28 do ícone) / 2: centra na 1ª linha do título. */
	.cabecalho :global(.icone-colecao) {
		display: block;
		flex: none;
		margin-top: 3px;
		color: var(--ds-color-primary-600);
	}
	.titulo {
		min-width: 0;
		margin: 0;
		font-size: 28px;
		line-height: 34px;
		font-weight: 700;
		letter-spacing: 0;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
		overflow-wrap: anywhere;
	}
	.dado {
		margin: 4px 0 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
</style>
