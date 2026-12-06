<script lang="ts">
	/**
	 * Resultados da Busca no celular, nos MESMOS grupos e na MESMA ordem do
	 * desktop (Projetos, Etapas, Tarefas, Eventos; grupo vazio não aparece):
	 * título do grupo com a contagem total do tipo e um cartão branco com as
	 * linhas. Cada linha leva o título (o código "114-…" / "114.3-…" que a API
	 * manda), a meta do backend no padrão "Rótulo: valor · Rótulo: valor" (até
	 * 2 linhas) e, quando o termo bateu num comentário, o trecho dele.
	 *
	 * Para onde a linha leva vem de `destinoDoResultado`: projeto e evento são
	 * links; etapa e tarefa avisam a tela (`onAbrir`), que abre o detalhe mobile
	 * por dentro (o voltar de lá cai de novo aqui). A tarefa que está abrindo
	 * (`tarefaAbrindo`) mostra o giro no lugar da seta.
	 *
	 * Exemplo:
	 *   <BuscaResultadosMobile {dados} tarefaAbrindo={null} onAbrir={(item, destino) => abrir(item, destino)} />
	 */
	import { base } from '$app/paths';
	import AppIcon from '$lib/components/AppIcon.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import TituloDoGrupo from '$lib/components/mobile/TituloDoGrupo.svelte';
	import {
		metaDoResultado,
		ROTULOS_DOS_TIPOS,
		segmentosDaMeta,
		TIPOS_DA_BUSCA
	} from '$lib/utils/buscaGlobal';
	import { destinoDoResultado, type DestinoDoResultado } from '$lib/utils/buscaMobile';
	import type { GlobalSearchData, SearchResultItem } from '$lib/types/search';

	interface Props {
		dados: GlobalSearchData;
		/** Tarefa cujo projeto está sendo buscado para abrir o detalhe. */
		tarefaAbrindo: number | null;
		/** Etapa ou tarefa tocada (projeto e evento são links comuns). */
		onAbrir: (item: SearchResultItem, destino: DestinoDoResultado) => void;
	}

	let { dados, tarefaAbrindo, onAbrir }: Props = $props();

	const uid = $props.id();
	const grupos = $derived(
		TIPOS_DA_BUSCA.map((tipo) => ({ tipo, itens: dados.results[tipo] })).filter((grupo) => grupo.itens.length > 0)
	);
</script>

{#snippet meta(item: SearchResultItem)}
	{@const segmentos = segmentosDaMeta(metaDoResultado(item))}
	{#if segmentos.length > 0}
		<span class="meta">
			{#each segmentos as segmento, indice (indice)}{indice > 0 ? ' · ' : ''}{#if segmento.rotulo !== null}{segmento.rotulo}:
					<span class="valor">{segmento.valor}</span>{:else}{segmento.valor}{/if}{/each}
		</span>
	{/if}
	{#if item.match_field === 'comentarios' && item.match_excerpt}
		<span class="trecho">
			<AppIcon id="comentario" size={13} />
			<span class="trecho-texto">{item.match_excerpt}</span>
		</span>
	{/if}
{/snippet}

{#snippet giro(item: SearchResultItem)}
	<span class="giro" role="status" aria-label={`Abrindo ${item.title}`}></span>
{/snippet}

{#each grupos as grupo (grupo.tipo)}
	<section class="grupo" aria-labelledby={`${uid}-${grupo.tipo}`}>
		<TituloDoGrupo id={`${uid}-${grupo.tipo}`} rotulo={ROTULOS_DOS_TIPOS[grupo.tipo]} contagem={dados.counts[grupo.tipo]} />
		<div class="cartao">
			{#each grupo.itens as item, indice (`${item.type}-${item.url}-${indice}`)}
				{@const destino = destinoDoResultado(item, base)}
				{@const abrindo = destino.tipo === 'tarefa' && destino.tarefaId === tarefaAbrindo}
				{#if destino.tipo === 'link'}
					<LinhaLista rotulo={item.display_title || item.title} href={destino.href}>
						{#snippet detalhe()}{@render meta(item)}{/snippet}
					</LinhaLista>
				{:else}
					<LinhaLista
						rotulo={item.display_title || item.title}
						chevron={!abrindo}
						onEscolher={() => onAbrir(item, destino)}
					>
						{#snippet detalhe()}{@render meta(item)}{/snippet}
						{#snippet fim()}{#if abrindo}{@render giro(item)}{/if}{/snippet}
					</LinhaLista>
				{/if}
			{/each}
		</div>
	</section>
{/each}

<style>
	.grupo + .grupo {
		margin-top: 24px;
	}
	.cartao {
		display: flex;
		flex-direction: column;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	/* Meta do backend em até 2 linhas: rótulo no cinza do detalhe, valor mais escuro
	   (sem negrito: em caixa alta, as siglas pesariam mais que o título da linha). */
	.meta {
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.valor {
		color: var(--ds-color-neutral-900);
	}
	.trecho {
		display: flex;
		align-items: center;
		gap: 6px;
		margin-top: 2px;
		font-size: 13px;
		line-height: 18px;
		color: var(--ds-color-neutral-600);
	}
	.trecho :global(svg) {
		flex: none;
		color: var(--ds-color-neutral-400);
	}
	.trecho-texto {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.giro {
		flex: none;
		width: 18px;
		height: 18px;
		border-radius: 50%;
		border: 2px solid var(--ds-color-neutral-200);
		border-top-color: var(--ds-color-primary-600);
		animation: girar 0.8s linear infinite;
	}
	@keyframes girar {
		to {
			transform: rotate(360deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.giro {
			animation-duration: 2.4s;
		}
	}
</style>
