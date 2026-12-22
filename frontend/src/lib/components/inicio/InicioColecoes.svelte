<script lang="ts">
	/**
	 * Seção "Coleções N" do Início mobile: carrossel horizontal (scroll-snap) das
	 * coleções de `GET /api/colecoes` sem a de sistema Favoritos (que fica na
	 * lista de atalhos). Cada capa (cartão branco): nome, "N projetos · N áreas",
	 * a barra das etapas e os três números — as MESMAS contas e cores da capa do
	 * desktop (`utils/colecaoCapa.ts`, como em `ColecaoAndamento.svelte`).
	 *
	 * A capa leva o ícone 3D da coleção na cor dela; a
	 * barra cresce da esquerda na primeira vez que aparece na sessão, e o ícone
	 * responde ao toque.
	 */
	import { base } from '$app/paths';
	import type { ColecaoResumo } from '$lib/types/collections';
	import { numerosDoAndamento, segmentosDaBarra } from '$lib/utils/colecaoCapa';
	import { dadoDaCapa } from '$lib/utils/inicioMobile';
	import ColecaoIcone3d from '$lib/components/ColecaoIcone3d.svelte';
	import { crescerNaPrimeiraVez, toqueVivo } from '$lib/actions/toqueVivo';

	interface Props {
		/** `null` enquanto carrega (mostra capas-esqueleto da mesma altura). */
		colecoes: ColecaoResumo[] | null;
	}

	let { colecoes }: Props = $props();

	const CAPAS_ESQUELETO = 2;

	/** Coleção cujo ícone está respondendo ao toque. */
	let viva = $state<number | null>(null);

	function avivar(id: number, ativo: boolean): void {
		if (ativo) viva = id;
		else if (viva === id) viva = null;
	}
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
					<a
						class="capa"
						href={`${base}/colecoes/${colecao.id}`}
						use:toqueVivo={(ativo) => avivar(colecao.id, ativo)}
					>
						<div class="identidade">
							<span class="tile" class:resposta={viva === colecao.id}>
								<ColecaoIcone3d icone={colecao.icone} cor={colecao.cor} size={56} />
							</span>
							<div class="titulo">
								<h3>{colecao.nome}</h3>
								<p class="dado">{dadoDaCapa(colecao)}</p>
							</div>
						</div>
						<div class="etapas" aria-hidden="true" use:crescerNaPrimeiraVez={colecao.id}>
							<div class="barra">
								{#each segmentosDaBarra(colecao) as segmento (segmento.faixa)}
									<span
										class={segmento.classe}
										class:nao-iniciada={segmento.faixa === 'nao_iniciadas'}
										style:flex-grow={segmento.valor}
									></span>
								{/each}
							</div>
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
	/* Medidas do desenho aprovado; a distância até a lista cresce com o que o palco
	   não usou da sobra da tela (a conta está em `InicioVigentes`). */
	.secao {
		--resto: max(0px, var(--e) * 0.6 - 47px);
		margin-top: calc(18px + var(--resto) * 0.45);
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
	/* 40px: nome (20) + dado (2 + 18); o ícone de 56 passa 8px de cada lado e a capa não cresce. */
	.identidade {
		display: flex;
		align-items: center;
		gap: 12px;
		height: 40px;
	}
	.tile {
		flex: none;
		display: block;
		margin: -8px -4px -8px -8px;
	}
	.tile :global(img) {
		display: block;
	}
	.titulo {
		flex: 1;
		min-width: 0;
	}
	.resposta :global(img) {
		animation: resposta 0.32s ease-out;
	}
	@keyframes resposta {
		35% {
			transform: scale(0.86);
		}
		70% {
			transform: scale(1.08);
		}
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
		height: 6px;
	}
	.barra {
		display: flex;
		gap: 2px;
		height: 100%;
		transform-origin: left;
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
		.resposta :global(img) {
			animation: none;
		}
	}
</style>
