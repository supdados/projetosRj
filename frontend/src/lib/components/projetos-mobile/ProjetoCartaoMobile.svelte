<script lang="ts">
	/**
	 * Cartão de projeto da lista mobile: ID do projeto em cinza antes do título
	 * (como na lista do desktop, "2186 Projetos RJ"), título 17 semibold (até 2
	 * linhas), a sigla da área responsável em 15 cinza (como a coluna "Área
	 * responsável" do desktop) e a barra de etapas com "N de M etapas" e, à
	 * direita, o atraso. O cartão inteiro leva ao detalhe (`/projetos/<id>`).
	 *
	 * A API da lista não traz o número de etapas vencidas: a direita mostra
	 * "Com atraso" / "No prazo" quando se sabe (`utils/atrasoDosCartoes.ts`) e
	 * fica vazia enquanto não se sabe.
	 *
	 * Também é o cartão dos projetos no detalhe da coleção (mesma aparência).
	 *
	 * Exemplo:
	 *   <ProjetoCartaoMobile projeto={p} atrasado={atrasoDoProjeto(p, '', mapa)} />
	 */
	import { base } from '$app/paths';
	import BarraProgressoEtapas from '$lib/components/mobile/BarraProgressoEtapas.svelte';
	import { siglaDaAreaDoCartao, type ProjetoDoCartao } from '$lib/utils/projetosMobile';

	interface Props {
		/** Projeto da lista ou linha de coleção (`colecoesMobile.projetoDoCartao`). */
		projeto: ProjetoDoCartao;
		/** `true` com atraso, `false` no prazo, `null` não se sabe. */
		atrasado: boolean | null;
	}

	let { projeto, atrasado }: Props = $props();

	const siglaDaArea = $derived(siglaDaAreaDoCartao(projeto));
</script>

<a class="cartao" href={`${base}/projetos/${projeto.id}`} data-cartao-projeto>
	<h2 class="titulo"><span class="id">{projeto.id}</span>{projeto.titulo}</h2>
	{#if siglaDaArea}<p class="area">{siglaDaArea}</p>{/if}
	<div class="progresso">
		<BarraProgressoEtapas
			concluidas={projeto.etapas_concluidas}
			total={projeto.total_workflow_etapas}
			vencidas={null}
			{atrasado}
		/>
	</div>
</a>

<style>
	.cartao {
		display: block;
		padding: 13px 16px;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		color: var(--ds-color-neutral-900);
		text-decoration: none;
		transition: background-color 0.12s ease;
	}
	.id {
		margin-right: 6px;
		color: var(--ds-color-neutral-500);
		font-weight: 500;
		font-variant-numeric: tabular-nums;
	}
	.cartao:active {
		background: var(--ds-color-neutral-100);
	}
	.titulo {
		margin: 0;
		font-size: 17px;
		line-height: 22px;
		font-weight: 600;
		letter-spacing: 0;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
		overflow-wrap: anywhere;
	}
	.area {
		margin: 3px 0 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.progresso {
		margin-top: 10px;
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
