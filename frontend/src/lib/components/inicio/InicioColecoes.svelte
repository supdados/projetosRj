<script lang="ts">
	/**
	 * Seção "Coleções N" do Início mobile: carrossel horizontal (scroll-snap) das
	 * coleções de `GET /api/colecoes` sem a de sistema Favoritos (que fica na
	 * lista de atalhos). Cada capa (cartão branco): nome, "N projetos · N áreas",
	 * a barra das etapas e os três números — as MESMAS contas e cores da capa do
	 * desktop (`utils/colecaoCapa.ts`, como em `ColecaoAndamento.svelte`).
	 */
	import { base } from '$app/paths';
	import type { ColecaoResumo } from '$lib/types/collections';
	import { numerosDoAndamento, segmentosDaBarra } from '$lib/utils/colecaoCapa';
	import { dadoDaCapa } from '$lib/utils/inicioMobile';

	interface Props {
		/** `null` enquanto carrega (mostra capas-esqueleto da mesma altura). */
		colecoes: ColecaoResumo[] | null;
	}

	let { colecoes }: Props = $props();

	const CAPAS_ESQUELETO = 2;
</script>

<section class="secao" aria-labelledby="inicio-colecoes-titulo">
	<div class="cab">
		<h2 id="inicio-colecoes-titulo">
			Coleções{#if colecoes && colecoes.length > 0}&nbsp;<span>{colecoes.length}</span>{/if}
		</h2>
		<a href={`${base}/colecoes`}>Ver todas</a>
	</div>

	{#if colecoes === null}
		<div class="trilho" aria-hidden="true">
			{#each { length: CAPAS_ESQUELETO } as _, indice (indice)}
				<div class="capa esqueleto"></div>
			{/each}
		</div>
	{:else if colecoes.length > 0}
		<ul class="trilho" aria-label="Coleções">
			{#each colecoes as colecao (colecao.id)}
				<li class="item">
					<a class="capa" href={`${base}/colecoes/${colecao.id}`}>
						<h3>{colecao.nome}</h3>
						<p class="dado">{dadoDaCapa(colecao)}</p>
						<div class="etapas" aria-hidden="true">
							{#each segmentosDaBarra(colecao) as segmento (segmento.faixa)}
								<span
									class={segmento.classe}
									class:nao-iniciada={segmento.faixa === 'nao_iniciadas'}
									style:flex-grow={segmento.valor}
								></span>
							{/each}
						</div>
						<dl class="nums">
							{#each numerosDoAndamento(colecao) as numero (numero.faixa)}
								<div>
									<dt>{numero.rotulo}</dt>
									<dd><i class={numero.pontoClasse} aria-hidden="true"></i>{numero.valor}</dd>
								</div>
							{/each}
						</dl>
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	/* Medidas do desenho aprovado; a distância até a lista cresce com a sobra
	   da tela (`--e`). */
	.secao {
		margin-top: calc(28px + var(--e) * 0.25);
	}
	.cab {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 12px;
	}
	.cab h2 {
		margin: 0;
		font-family: inherit;
		font-size: 20px;
		line-height: 23px;
		font-weight: 700;
		letter-spacing: 0;
	}
	.cab h2 span {
		font-weight: 600;
		color: var(--ds-color-neutral-400);
	}
	/* Alvo de 44px sem mexer no alinhamento da linha (margem negativa). */
	.cab a {
		padding: 12px 0;
		margin: -12px 0;
		font-size: 17px;
		line-height: 20px;
		color: var(--ds-color-primary-600);
		text-decoration: none;
	}
	.cab a:active {
		opacity: 0.6;
	}
	.trilho {
		margin: 12px -20px 0;
		padding: 0 20px;
		list-style: none;
		display: flex;
		gap: 12px;
		overflow-x: auto;
		scroll-snap-type: x mandatory;
		scroll-padding: 0 20px;
		scrollbar-width: none;
		-webkit-overflow-scrolling: touch;
	}
	.trilho::-webkit-scrollbar {
		display: none;
	}
	.item {
		flex: 0 0 300px;
		scroll-snap-align: start;
	}
	.capa {
		display: block;
		padding: 16px;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		color: var(--ds-color-neutral-900);
		text-decoration: none;
		transition: transform 0.12s ease;
	}
	.capa:active {
		transform: scale(0.98);
	}
	.capa:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
	/* Esqueleto com a altura de uma capa real: o encaixe na tela não pula. */
	.esqueleto {
		flex: 0 0 300px;
		height: 142px;
	}
	.capa h3 {
		margin: 0;
		font-family: inherit;
		font-size: 17px;
		line-height: 20px;
		font-weight: 600;
		letter-spacing: 0;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.dado {
		margin: 2px 0 0;
		font-size: 15px;
		line-height: 18px;
		color: var(--ds-color-neutral-600);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	/* Barra segmentada sem trilho; a altura fica mesmo sem etapas. */
	.etapas {
		margin-top: 14px;
		display: flex;
		gap: 2px;
		height: 6px;
	}
	.etapas span {
		border-radius: 3px;
	}
	.etapas .nao-iniciada {
		background: var(--ds-color-neutral-200);
	}
	.nums {
		margin: 12px 0 0;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}
	.nums div {
		min-width: 0;
		display: flex;
		flex-direction: column;
	}
	.nums dd {
		order: 1;
		margin: 0;
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 17px;
		line-height: 20px;
		font-weight: 600;
	}
	.nums dd i {
		flex: none;
		width: 8px;
		height: 8px;
		border-radius: 4px;
	}
	.nums dt {
		order: 2;
		margin-top: 2px;
		font-size: 13px;
		line-height: 16px;
		color: var(--ds-color-neutral-600);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	@media (prefers-reduced-motion: reduce) {
		.capa {
			transition: none;
		}
	}
</style>
