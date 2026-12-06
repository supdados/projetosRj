<script lang="ts">
	/**
	 * Cartão "Andamento" do Resumo da coleção no celular: o número-destaque
	 * (percentagem de etapas concluídas) com "62 de 69 etapas concluídas", a
	 * barra segmentada alta (concluídas · vigentes · atrasadas · não iniciadas,
	 * as cores da capa da coleção) e a legenda com a contagem de cada faixa —
	 * a legenda é a leitura exata, a barra é a proporção de relance.
	 *
	 * Exemplo:
	 *   <ColecaoAndamentoMobile etapas={colecao} />
	 */
	import { faixasDoAndamento, percentualConcluido } from '$lib/utils/resumoColecaoMobile';
	import type { EtapasDaColecao } from '$lib/utils/colecaoCapa';
	import { legendaDoAndamento } from '$lib/utils/colecoesMobile';

	interface Props {
		etapas: EtapasDaColecao;
	}

	let { etapas }: Props = $props();

	const faixas = $derived(faixasDoAndamento(etapas));
	const pct = $derived(percentualConcluido(etapas));
	const legenda = $derived(legendaDoAndamento(etapas));
	const visiveis = $derived(faixas.filter((faixa) => faixa.valor > 0));
	const descricaoDaBarra = $derived(faixas.map((f) => `${f.valor} ${f.rotulo.toLowerCase()}`).join(', '));
</script>

<section class="cartao" aria-labelledby="colecao-andamento-titulo">
	<h2 id="colecao-andamento-titulo" class="sr-only">Andamento das etapas</h2>
	<p class="destaque">
		<span class="pct">{pct ?? 0}%</span>
		<span class="legenda-destaque">
			{legenda.etapas}
		</span>
	</p>

	<div class="barra" role="img" aria-label={descricaoDaBarra}>
		{#each visiveis as faixa (faixa.faixa)}
			<span class="segmento" style:flex-grow={faixa.valor} style:background={faixa.cor}></span>
		{/each}
	</div>

	<ul class="legenda">
		{#each faixas as faixa (faixa.faixa)}
			<li class="item" class:zerada={faixa.valor === 0}>
				<span class="ponto" style:background={faixa.cor} aria-hidden="true"></span>
				<span class="valor">{faixa.valor}</span>
				<span class="nome">{faixa.rotulo}</span>
			</li>
		{/each}
	</ul>
</section>

<style>
	.cartao {
		padding: 16px 16px 14px;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
	}
	.destaque {
		margin: 0;
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		column-gap: 10px;
	}
	.pct {
		font-size: 34px;
		line-height: 40px;
		font-weight: 700;
		letter-spacing: -0.02em;
		font-variant-numeric: tabular-nums;
		color: var(--ds-color-neutral-900);
	}
	.legenda-destaque {
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	/* Barra alta: cada faixa num bloco, 2px de respiro entre elas, pontas de 4. */
	.barra {
		display: flex;
		gap: 2px;
		height: 14px;
		margin-top: 12px;
		border-radius: 4px;
		overflow: hidden;
	}
	.segmento {
		flex-basis: 0;
		min-width: 4px;
	}
	.legenda {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px 16px;
		margin: 14px 0 0;
		padding: 0;
		list-style: none;
	}
	.item {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
		font-size: 15px;
		line-height: 20px;
	}
	.ponto {
		flex: none;
		width: 10px;
		height: 10px;
		border-radius: 3px;
	}
	.valor {
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--ds-color-neutral-900);
	}
	.nome {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--ds-color-neutral-600);
	}
	.item.zerada .valor,
	.item.zerada .nome {
		color: var(--ds-color-neutral-400);
	}
</style>
