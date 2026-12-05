<script lang="ts">
	/**
	 * Topo SÓBRIO do detalhe da coleção no celular (como o detalhe do projeto,
	 * sem faixa colorida nem ícone gigante): voltar | "⋯", ícone pequeno da
	 * coleção em primary, título 28 bold, "9 projetos · 3 áreas" em 15 cinza
	 * (e, em coleção alheia, quem compartilhou e o papel).
	 *
	 * Embaixo, o resumo de andamento num cartão branco: a MESMA barra de etapas
	 * dos cartões de projeto (uma cor só), com "55 de 110 etapas concluídas" e
	 * "40 atrasadas" (vermelho) ou "No prazo". Sem etapas, o cartão não aparece.
	 *
	 * Exemplo:
	 *   <ColecaoCabecalhoMobile {colecao} onAcoes={() => (acoes = true)} />
	 */
	import { base } from '$app/paths';
	import BotaoIconeMobile from '$lib/components/mobile/BotaoIconeMobile.svelte';
	import BarraProgressoEtapas from '$lib/components/mobile/BarraProgressoEtapas.svelte';
	import ColecaoIconeSvg from '$lib/components/ColecaoIconeSvg.svelte';
	import { dadoDaCapa } from '$lib/utils/inicioMobile';
	import { legendaDoAndamento, procedenciaDaColecao } from '$lib/utils/colecoesMobile';
	import type { ColecaoResumo } from '$lib/types/collections';

	interface Props {
		colecao: ColecaoResumo;
		/** Abre a folha de ações; ausente = sem "⋯" (nenhuma ação possível). */
		onAcoes?: () => void;
	}

	let { colecao, onAcoes }: Props = $props();

	const procedencia = $derived(procedenciaDaColecao(colecao));
	const legenda = $derived(legendaDoAndamento(colecao));
</script>

<header class="cabecalho">
	<div class="botoes">
		<BotaoIconeMobile icone="voltar" rotulo="Voltar para Coleções" href={`${base}/colecoes`} />
		{#if onAcoes}
			<BotaoIconeMobile icone="mais" rotulo="Mais ações" abre="dialog" onToque={onAcoes} />
		{/if}
	</div>
	<ColecaoIconeSvg icone={colecao.icone} size={28} class="icone-colecao" />
	<h1 class="titulo" id="colecao-mobile-titulo">{colecao.nome}</h1>
	<p class="dado">{dadoDaCapa(colecao)}</p>
	{#if procedencia}<p class="dado">{procedencia}</p>{/if}
</header>

{#if colecao.etapas_total > 0}
	<div class="andamento">
		<BarraProgressoEtapas
			concluidas={colecao.etapas_concluidas}
			total={colecao.etapas_total}
			vencidas={colecao.etapas_atrasadas}
			{legenda}
		/>
	</div>
{/if}

<style>
	.botoes {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 44px;
	}
	.cabecalho :global(.icone-colecao) {
		display: block;
		margin-top: 16px;
		color: var(--ds-color-primary-600);
	}
	.titulo {
		margin: 6px 0 0;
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
	.andamento {
		margin-top: 16px;
		padding: 14px 16px;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
	}
</style>
