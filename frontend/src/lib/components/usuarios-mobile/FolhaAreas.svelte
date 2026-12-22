<script lang="ts">
	/**
	 * Folha "Adicionar área": a árvore da folha Área do app (`InicioFolhaArea`) em
	 * escolha múltipla, com a herança do `OrgaoTreeMultiSelect` do desktop — área
	 * dentro de outra marcada aparece com a caixa cinza e "via SIGLA", e ainda pode
	 * ser marcada para ter papel próprio. "OK" devolve a seleção; o X descarta.
	 *
	 * Exemplo:
	 *   <FolhaAreas open={folha === 'areas'} {areas} escolhidas={ids}
	 *     onConfirmar={(novos) => aplicar(novos)} onFechar={fechar} />
	 */
	import { untrack } from 'svelte';
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import type { OrgaoSelectOption } from '$lib/types/orgaoTreeSelect';
	import {
		buildOrgaoTree,
		buildOrgaoTreeRows,
		computeCoveringAncestors,
		computeDefaultExpanded
	} from '$lib/utils/orgaoTree';
	import { caminhoDaArea } from '$lib/utils/usuariosMobile';

	interface Props {
		open: boolean;
		areas: OrgaoSelectOption[];
		escolhidas: readonly number[];
		onConfirmar: (ids: number[]) => void;
		onFechar: () => void;
	}

	let { open, areas, escolhidas, onConfirmar, onFechar }: Props = $props();

	/** Recuo por nível, o mesmo da folha Área; a partir do 5º nível para de recuar. */
	const RECUO_PX = 16;
	const NIVEIS_COM_RECUO = 5;

	let termo = $state('');
	let marcadas = $state.raw<number[]>([]);
	// Expansão tocada à mão, por cima do padrão da árvore.
	let manual = $state.raw<ReadonlyMap<number, boolean>>(new Map());

	const arvore = $derived(buildOrgaoTree(areas));
	const abertasPorPadrao = $derived(computeDefaultExpanded(arvore));
	const conjunto = $derived(new Set(marcadas));
	const cobertaPor = $derived(computeCoveringAncestors(arvore, conjunto));
	const siglas = $derived(new Map(areas.map((area) => [area.value, area.sigla ?? ''])));
	const linhas = $derived(buildOrgaoTreeRows(arvore, estaAberta, termo));

	// Cada abertura parte dos vínculos do rascunho; só `open` dispara.
	$effect(() => {
		if (!open) return;
		untrack(() => {
			termo = '';
			marcadas = [...escolhidas];
		});
	});

	function estaAberta(id: number): boolean {
		return manual.get(id) ?? abertasPorPadrao.has(id);
	}

	function expandir(id: number): void {
		manual = new Map(manual).set(id, !estaAberta(id));
	}

	function alternar(id: number): void {
		marcadas = conjunto.has(id) ? marcadas.filter((marcada) => marcada !== id) : [...marcadas, id];
	}

	function confirmar(): void {
		onConfirmar(marcadas);
		onFechar();
	}
</script>

{#snippet busca()}
	<input
		class="busca"
		bind:value={termo}
		type="search"
		autocomplete="off"
		enterkeyhint="search"
		placeholder="Buscar área por sigla ou nome…"
		aria-label="Buscar área por sigla ou nome"
	/>
{/snippet}

<FolhaInferior
	{open}
	titulo="Adicionar área"
	{onFechar}
	fixoNoTopo={busca}
	acao={{ rotulo: 'OK', aoTocar: confirmar }}
>
	<ul class="lista" aria-label="Áreas responsáveis">
		{#each linhas as linha (linha.value)}
			{@const marcada = conjunto.has(linha.value)}
			{@const via = cobertaPor.get(linha.value) ?? null}
			{@const herdada = via !== null && !marcada}
			{@const caminho = linha.isSearch ? caminhoDaArea(linha.value, areas) : null}
			<li style:padding-left={`${Math.min(linha.depth, NIVEIS_COM_RECUO) * RECUO_PX}px`}>
				{#if linha.hasChildren}
					<button
						type="button"
						class="chevron"
						aria-expanded={linha.expanded}
						aria-label={`${linha.expanded ? 'Recolher' : 'Expandir'} ${linha.option.sigla ?? ''}`}
						onclick={() => expandir(linha.value)}
					>
						<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" class:girado={linha.expanded}>
							<path d="m9 6 6 6-6 6" />
						</svg>
					</button>
				{:else}
					<span class="ponto" aria-hidden="true"><span></span></span>
				{/if}
				<button
					type="button"
					class="escolher"
					role="checkbox"
					aria-checked={herdada ? 'mixed' : marcada}
					onclick={() => alternar(linha.value)}
				>
					<span class="textos">
						<span class="sigla">{linha.option.sigla ?? linha.option.nome ?? ''}</span>
						{#if linha.option.nome && linha.option.nome !== linha.option.sigla}
							<span class="nome">{linha.option.nome}</span>
						{/if}
						{#if caminho}<span class="caminho">{caminho}</span>{/if}
					</span>
					{#if via !== null}<span class="via">via {siglas.get(via) ?? ''}</span>{/if}
					<span class="caixa" class:marcada class:herdada aria-hidden="true">
						{#if marcada || herdada}
							<svg viewBox="0 0 24 24" width="16" height="16"><path d="M5 12.5 9.8 17 19 7.5" /></svg>
						{/if}
					</span>
				</button>
			</li>
		{:else}
			<li class="vazio">Nenhuma área encontrada</li>
		{/each}
	</ul>
</FolhaInferior>

<style>
	.busca {
		width: 100%;
		height: 40px;
		padding: 0 12px;
		border: 0;
		border-radius: 12px;
		background: var(--campo-mobile);
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 17px;
	}
	.busca::placeholder {
		color: var(--ds-color-neutral-400);
	}
	.busca:focus {
		outline: 2px solid var(--ds-color-focus-ring);
		outline-offset: 0;
	}
	.lista {
		margin: 0;
		padding: 0 12px;
		list-style: none;
	}
	li {
		display: flex;
		align-items: center;
		min-height: 56px;
	}
	.chevron,
	.ponto {
		flex: none;
		width: 44px;
		height: 48px;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.chevron {
		border: 0;
		border-radius: 12px;
		padding: 0;
		background: transparent;
		color: var(--ds-color-neutral-500);
	}
	.chevron:active {
		background: var(--ds-color-neutral-100);
	}
	path {
		fill: none;
		stroke: currentColor;
		stroke-width: 2.4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.chevron svg {
		transition: transform 0.16s ease;
	}
	.chevron svg.girado {
		transform: rotate(90deg);
	}
	.ponto span {
		width: 6px;
		height: 6px;
		border-radius: 3px;
		background: var(--ds-color-primary-600);
	}
	.escolher {
		flex: 1;
		min-width: 0;
		min-height: 56px;
		display: flex;
		align-items: center;
		gap: 8px;
		border: 0;
		padding: 6px 8px 6px 0;
		background: transparent;
		color: var(--ds-color-neutral-900);
		font: inherit;
		text-align: left;
	}
	.textos {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	/* A sigla é o que se procura: quebra em vez de sumir nas reticências. */
	.sigla {
		font-size: 17px;
		line-height: 22px;
		font-weight: 600;
		overflow-wrap: anywhere;
	}
	.nome,
	.caminho {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.nome {
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.caminho {
		font-size: 13px;
		line-height: 18px;
		color: var(--ds-color-neutral-400);
	}
	.via {
		flex: none;
		font-size: 13px;
		line-height: 18px;
		color: var(--ds-color-neutral-500);
	}
	.caixa {
		flex: none;
		width: 22px;
		height: 22px;
		display: flex;
		align-items: center;
		justify-content: center;
		border: 1.5px solid var(--ds-color-neutral-300);
		border-radius: 6px;
	}
	.caixa.herdada {
		background: var(--ds-color-neutral-100);
		color: var(--ds-color-neutral-500);
	}
	.caixa.marcada {
		border-color: var(--ds-color-primary-600);
		background: var(--ds-color-primary-600);
		color: var(--ds-color-neutral-0);
	}
	.vazio {
		justify-content: center;
		color: var(--ds-color-neutral-600);
		font-size: 15px;
	}
	.chevron:focus-visible,
	.escolher:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 12px;
	}
	@media (prefers-reduced-motion: reduce) {
		.chevron svg {
			transition: none;
		}
	}
</style>
