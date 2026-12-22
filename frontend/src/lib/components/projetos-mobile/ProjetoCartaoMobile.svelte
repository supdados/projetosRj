<script lang="ts">
	/**
	 * Cartão de projeto da lista mobile (desenho escolhido em 22/12/2026):
	 * "3 - Painel DEGASE" em 17 semibold (até 3 linhas) com a sigla da área
	 * embaixo, o total de etapas grande à direita, a barra dividida (com atraso,
	 * concluídas, a fazer) e a legenda com os números. O cartão inteiro leva ao
	 * detalhe (`/projetos/<id>`).
	 *
	 * Também é o cartão dos projetos no detalhe da coleção (mesma aparência).
	 *
	 * Exemplo: `<ProjetoCartaoMobile {projeto} />`
	 */
	import { base } from '$app/paths';
	import { partesDoCartao, siglaDaAreaDoCartao, type ProjetoDoCartao } from '$lib/utils/projetosMobile';

	interface Props {
		/** Projeto da lista ou linha de coleção (`colecoesMobile.projetoDoCartao`). */
		projeto: ProjetoDoCartao;
	}

	let { projeto }: Props = $props();

	const siglaDaArea = $derived(siglaDaAreaDoCartao(projeto));
	const partes = $derived(partesDoCartao(projeto));
	const total = $derived(projeto.total_workflow_etapas);
</script>

<a class="cartao" href={`${base}/projetos/${projeto.id}`} data-cartao-projeto>
	<div class="linha">
		<div class="nomes">
			<h2 class="titulo">{projeto.id} - {projeto.titulo}</h2>
			{#if siglaDaArea}<p class="area">{siglaDaArea}</p>{/if}
		</div>
		<span class="total" aria-hidden="true">{total}</span>
		<span class="sr-only">{total === 1 ? '1 etapa' : `${total} etapas`}</span>
	</div>
	<div class="barra" aria-hidden="true">
		{#each partes as parte (parte.faixa)}
			<i class={parte.faixa} style:flex-grow={parte.valor}></i>
		{:else}
			<i class="a_fazer"></i>
		{/each}
	</div>
	<p class="legenda">
		{#each partes as parte (parte.faixa)}
			<span><i class={parte.faixa} aria-hidden="true"></i>{parte.rotulo}</span>
		{:else}
			<span><i class="a_fazer" aria-hidden="true"></i>0 etapas</span>
		{/each}
	</p>
</a>

<style>
	.cartao {
		display: block;
		padding: 15px 16px 16px;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		color: var(--ds-color-neutral-900);
		text-decoration: none;
		transition: background-color 0.12s ease;
	}
	.cartao:active {
		background: var(--ds-color-neutral-100);
	}
	.linha {
		display: flex;
		align-items: flex-start;
		gap: 14px;
	}
	.nomes {
		flex: 1;
		min-width: 0;
	}
	.titulo {
		margin: 0;
		font-size: 17px;
		line-height: 22px;
		font-weight: 600;
		letter-spacing: 0;
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
		overflow-wrap: anywhere;
	}
	.area {
		margin: 1px 0 0;
		font-size: 14px;
		line-height: 19px;
		color: var(--ds-color-neutral-600);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.total {
		flex: none;
		font-size: 26px;
		line-height: 28px;
		font-weight: 700;
		letter-spacing: -0.02em;
	}
	.barra {
		display: flex;
		gap: 2px;
		height: 8px;
		margin-top: 12px;
	}
	.barra i {
		flex-grow: 1;
		min-width: 6px;
		border-radius: 4px;
	}
	.legenda {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 14px;
		margin: 9px 0 0;
		font-size: 13px;
		line-height: 16px;
		color: var(--ds-color-neutral-600);
	}
	.legenda span {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}
	.legenda i {
		width: 8px;
		height: 8px;
		border-radius: 3px;
	}
	.atraso {
		background: color-mix(in oklab, var(--ds-color-danger-400) 82%, var(--ds-color-danger-600));
	}
	.concluidas {
		background: var(--ds-color-primary-400);
	}
	.a_fazer {
		background: color-mix(in oklab, var(--ds-color-neutral-200) 80%, var(--ds-color-neutral-300));
	}
	.cartao:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
	@media (prefers-reduced-motion: reduce) {
		.cartao {
			transition: none;
		}
	}
</style>
