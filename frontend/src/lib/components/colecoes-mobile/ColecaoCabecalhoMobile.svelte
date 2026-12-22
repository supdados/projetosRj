<script lang="ts">
	/**
	 * Topo do detalhe da coleção no celular: voltar, o ícone 3D da coleção, o
	 * nome com "9 projetos · 3 áreas" embaixo (e, em coleção alheia, quem
	 * compartilhou e o papel) e o "⋯", tudo na mesma linha (`TopoMobile`).
	 *
	 * O andamento das etapas mora na aba Resumo (`ColecaoResumoMobile`).
	 *
	 * Exemplo:
	 *   <ColecaoCabecalhoMobile {colecao} onAcoes={() => (acoes = true)} />
	 */
	import { base } from '$app/paths';
	import BotaoIconeMobile from '$lib/components/mobile/BotaoIconeMobile.svelte';
	import TopoMobile from '$lib/components/mobile/TopoMobile.svelte';
	import ColecaoIcone3d from '$lib/components/ColecaoIcone3d.svelte';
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

<TopoMobile
	titulo={colecao.nome}
	tituloId="colecao-mobile-titulo"
	nome
	voltar={{ rotulo: 'Voltar para Coleções', href: `${base}/colecoes` }}
	acoes={onAcoes ? botaoMais : undefined}
>
	{#snippet icone()}
		<ColecaoIcone3d icone={colecao.icone} cor={colecao.cor} size={56} />
	{/snippet}
	{#snippet detalhe()}
		<p class="dado">{dadoDaCapa(colecao)}</p>
		{#if procedencia}<p class="dado">{procedencia}</p>{/if}
	{/snippet}
</TopoMobile>

{#snippet botaoMais()}
	<BotaoIconeMobile icone="mais" rotulo="Mais ações" abre="dialog" onToque={onAcoes} />
{/snippet}

<style>
	.dado {
		margin: 0;
	}
</style>
