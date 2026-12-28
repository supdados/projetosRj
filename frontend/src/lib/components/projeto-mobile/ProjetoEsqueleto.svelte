<script lang="ts">
	/**
	 * O projeto no celular enquanto o detalhe carrega: o topo, o controle
	 * segmentado e, na aba Resumo, blocos cinza no formato dela (andamento, EEGD,
	 * etapas), com as medidas das peças reais para a tela não pular.
	 *
	 * Vindo da lista ou de uma coleção, o nome e a área já são os de verdade
	 * (`cabecalhoConhecido`); sem eles, 3 linhas de faixa: em 393 px, 6 de cada 10
	 * nomes de projeto têm 3 linhas.
	 *
	 * Exemplo: `<ProjetoEsqueleto projetoId={3} aba="resumo" hrefDoVoltar="/projetos" />`
	 */
	import TopoMobile from '$lib/components/mobile/TopoMobile.svelte';
	import { cabecalhoConhecido } from '$lib/utils/cabecalhoDoProjeto';
	import type { AbaDoProjeto } from '$lib/utils/projetoMobileVista';

	interface Props {
		projetoId: number;
		aba: AbaDoProjeto;
		hrefDoVoltar: string;
	}

	let { projetoId, aba, hrefDoVoltar }: Props = $props();

	const COLUNA_DA_ABA: Readonly<Record<AbaDoProjeto, number>> = { resumo: 1, etapas: 2, tarefas: 3 };
	/** Linhas de texto de cada parte da EEGD: Objetivo, Resultado esperado, Indicadores. */
	const LINHAS_DA_EEGD = [1, 2, 3];

	const conhecido = $derived(cabecalhoConhecido(projetoId));
</script>

{#snippet area()}
	{#if conhecido}{conhecido.area}{:else}<span class="cinza no-fundo area"></span>{/if}
{/snippet}

<TopoMobile
	titulo={conhecido?.titulo ?? null}
	nome
	codigo={projetoId}
	linhasCinza={3}
	voltar={{ rotulo: 'Voltar', href: hrefDoVoltar }}
	detalhe={conhecido?.area === '' ? undefined : area}
>
	{#snippet acoes()}<span class="circulo"></span><span class="circulo"></span>{/snippet}
</TopoMobile>
<p class="sr-only" role="status">Carregando projeto…</p>

<div aria-hidden="true">
	<div class="trilho"><span style:grid-column={COLUNA_DA_ABA[aba]}></span></div>

	{#if aba === 'resumo'}
		<div class="cartao andamento">
			<span class="cinza conta"></span>
			<span class="cinza rotulo"></span>
			<span class="cinza objeto"></span>
			<span class="cinza barra"></span>
		</div>

		<span class="cinza no-fundo titulo"></span>
		<div class="cartao eegd">
			{#each LINHAS_DA_EEGD as linhas (linhas)}
				<div class="parte">
					<span class="cinza rotulo"></span>
					{#each { length: linhas } as _, linha (linha)}
						<span class="cinza texto" class:fim={linha > 0 && linha === linhas - 1}></span>
					{/each}
				</div>
			{/each}
		</div>

		<span class="cinza no-fundo titulo"></span>
		<div class="cartao etapas">
			{#each { length: 3 } as _, linha (linha)}
				<div class="etapa"><span class="cinza texto"></span><span class="cinza rotulo"></span></div>
			{/each}
		</div>
	{/if}
</div>

<style>
	.cinza {
		display: block;
		border-radius: 4px;
		background: var(--ds-color-neutral-100);
	}
	/* Fora dos cartões o cinza de dentro some no fundo da tela. */
	.no-fundo {
		background: var(--ds-color-neutral-200);
	}
	.area {
		width: 88px;
		height: 14px;
		margin: 3px 0;
	}
	.circulo {
		width: 36px;
		height: 36px;
		border-radius: 50%;
		background: var(--ds-color-neutral-0);
	}
	/* As medidas do `ControleSegmentado`. */
	.trilho {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 2px;
		height: 40px;
		margin: 16px 0;
		padding: 3px;
		border-radius: 12px;
		background: var(--campo-mobile);
	}
	.trilho span {
		border-radius: 9px;
		background: var(--ds-color-neutral-0);
	}
	.cartao {
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
	}
	.rotulo {
		width: 104px;
		height: 12px;
		margin: 3px 0;
	}
	.texto {
		width: 92%;
		height: 16px;
		margin: 3px 0;
	}
	.texto.fim {
		width: 56%;
	}
	/* 146 de altura, como o `ProjetoAndamento`. */
	.andamento {
		position: relative;
		height: 146px;
		padding: 30px 16px 0;
	}
	.conta {
		width: 116px;
		height: 36px;
	}
	.andamento .rotulo {
		width: 124px;
		margin-top: 12px;
	}
	.objeto {
		position: absolute;
		top: 18px;
		right: 25px;
		width: 82px;
		height: 82px;
		border-radius: 16px;
	}
	.barra {
		position: absolute;
		inset: auto 16px 16px;
		height: 14px;
	}
	/* Os 24 entre seções, os 32 do `TituloDoGrupo` e os 8 dele até o cartão. */
	.titulo {
		width: 96px;
		height: 20px;
		margin: 30px 0 14px;
	}
	.eegd {
		padding: 14px 16px;
	}
	/* Em coluna as margens não se somam uma na outra: cada linha mantém os 18 ou 22 do texto. */
	.parte,
	.etapa {
		display: flex;
		flex-direction: column;
	}
	.parte {
		padding: 0 0 18px 28px;
	}
	/* Os 2 que o `ProjetoEegd` deixa entre o rótulo e o texto. */
	.parte .rotulo {
		margin-bottom: 5px;
	}
	.parte:last-child {
		padding-bottom: 0;
	}
	.etapas {
		padding: 4px 0;
	}
	.etapa {
		padding: 12px 16px 12px 50px;
	}
</style>
