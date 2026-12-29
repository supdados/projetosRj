<script lang="ts">
	/**
	 * Folha "Área" do Início mobile: troca o escopo de área (`stores/orgaoScope`),
	 * que muda os números de Projetos vigentes e de Minhas tarefas. É o seletor
	 * de órgão em árvore do desktop (`OrgaoTreeSelect`) adaptado ao toque: mesma
	 * árvore, mesma expansão inicial e mesma busca (`utils/orgaoTree.ts`), com
	 * linhas de 56px, a sigla em negrito e o nome por extenso embaixo (no celular
	 * não há tooltip). Abre expandida e rolada até a área escolhida.
	 *
	 * Tocar na linha escolhe e fecha; tocar no chevron só expande/recolhe.
	 *
	 * O Novo projeto do celular reusa a folha (`titulo="Área responsável"`,
	 * `comTodas={false}`) com as áreas em que a pessoa pode criar projetos.
	 *
	 * Na busca, cada resultado vem em 3 linhas: a sigla sozinha (nunca cortada),
	 * o nome e o caminho curto "em … › GABSEC › SUBEDD" (`caminhoCurtoDaArea`:
	 * 2 ancestrais mais próximos, sem o GOVRJ). Antes o caminho inteiro dividia
	 * o span da sigla e as reticências comiam justamente a sigla buscada.
	 */
	import { tick } from 'svelte';
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import type { OrgaoSelectOption } from '$lib/types/orgaoTreeSelect';
	import {
		buildOrgaoTree,
		buildOrgaoTreeRows,
		caminhoCurtoDaArea,
		computeDefaultExpanded,
		textoDoCaminhoCurto,
		type OrgaoTreeNode,
		type OrgaoTreeRow
	} from '$lib/utils/orgaoTree';
	import { ROTULO_TODAS_AS_AREAS, ancestraisDoOrgao } from '$lib/utils/orgaoEscopo';

	interface Props {
		open: boolean;
		opcoes: OrgaoSelectOption[];
		/** Área do escopo; `null` = Todas as áreas. */
		valor: number | null;
		comBusca: boolean;
		onEscolher: (opcao: OrgaoSelectOption | null) => void;
		onFechar: () => void;
		/** Título da folha (o Novo projeto usa "Área responsável"). */
		titulo?: string;
		/** Linha "Todas as áreas" no topo; o Novo projeto exige uma área de verdade. */
		comTodas?: boolean;
	}

	let {
		open,
		opcoes,
		valor,
		comBusca,
		onEscolher,
		onFechar,
		titulo = 'Área',
		comTodas = true
	}: Props = $props();

	/** Recuo por nível; a partir do 5º nível para de recuar (árvore chega a 7). */
	const RECUO_PX = 16;
	const NIVEIS_COM_RECUO = 5;

	let termo = $state('');
	let listaEl = $state<HTMLUListElement | null>(null);
	// Expansão manual por nó, por cima do padrão (vale enquanto a página estiver aberta).
	let manual = $state<Map<number, boolean>>(new Map());

	const arvore = $derived<OrgaoTreeNode<OrgaoSelectOption>[]>(buildOrgaoTree(opcoes));
	const abertosPorPadrao = $derived(computeDefaultExpanded(arvore));
	const caminhoDoEscolhido = $derived(
		new Set(valor === null ? [] : ancestraisDoOrgao(valor, opcoes))
	);

	function estaAberto(id: number): boolean {
		if (manual.has(id)) return manual.get(id) === true;
		return abertosPorPadrao.has(id) || caminhoDoEscolhido.has(id);
	}

	const linhas = $derived<OrgaoTreeRow<OrgaoSelectOption>[]>(
		buildOrgaoTreeRows(arvore, estaAberto, termo)
	);

	const opcaoPorId = $derived(new Map(opcoes.map((opcao) => [opcao.value, opcao])));

	/** 3ª linha do resultado da busca ("em SETD › GABSEC"); `null` no 1º nível. */
	function caminhoDoResultado(id: number): string | null {
		const ancestrais = ancestraisDoOrgao(id, opcoes)
			.reverse()
			.map((ancestral) => opcaoPorId.get(ancestral))
			.filter((opcao): opcao is OrgaoSelectOption => opcao !== undefined);
		return textoDoCaminhoCurto(caminhoCurtoDaArea(ancestrais));
	}

	function alternar(id: number): void {
		const proximo = new Map(manual);
		proximo.set(id, !estaAberto(id));
		manual = proximo;
	}

	function escolher(opcao: OrgaoSelectOption | null): void {
		onEscolher(opcao);
	}

	function recuo(linha: OrgaoTreeRow<OrgaoSelectOption>): string {
		if (linha.isSearch) return '0px';
		return `${Math.min(linha.depth, NIVEIS_COM_RECUO) * RECUO_PX}px`;
	}

	// Ao abrir: busca limpa e a área escolhida à vista.
	$effect(() => {
		if (!open) return;
		termo = '';
		void tick().then(() => {
			listaEl?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'center' });
		});
	});
</script>

<!-- A busca fica fixa sob o cabeçalho; só a lista rola. -->
{#snippet busca()}
	<input
		class="busca"
		bind:value={termo}
		type="search"
		autocomplete="off"
		enterkeyhint="search"
		placeholder="Buscar sigla ou nome..."
		aria-label="Buscar área"
	/>
{/snippet}

<FolhaInferior {open} {titulo} {onFechar} fixoNoTopo={comBusca ? busca : undefined}>
	<ul class="lista" bind:this={listaEl} aria-label="Áreas">
		{#if comTodas && !termo.trim()}
			<li class="linha" class:escolhida={valor === null}>
				<span class="folha-ponto" aria-hidden="true"></span>
				<button
					type="button"
					class="escolher"
					aria-current={valor === null ? 'true' : undefined}
					onclick={() => escolher(null)}
				>
					<span class="sigla">{ROTULO_TODAS_AS_AREAS}</span>
				</button>
				{#if valor === null}{@render marcaDeEscolhida()}{/if}
			</li>
		{/if}

		{#each linhas as linha (linha.value)}
			{@const escolhida = valor === linha.value}
			<li class="linha" class:escolhida style:padding-left={recuo(linha)}>
				{#if linha.hasChildren}
					<button
						type="button"
						class="chevron"
						aria-expanded={linha.expanded}
						aria-label={`${linha.expanded ? 'Recolher' : 'Expandir'} ${linha.option.sigla ?? ''}`}
						onclick={() => alternar(linha.value)}
					>
						<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" class:girado={linha.expanded}>
							<path
								d="m9 6 6 6-6 6"
								fill="none"
								stroke="currentColor"
								stroke-width="2.2"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>
					</button>
				{:else}
					<span class="folha-ponto" aria-hidden="true"><span></span></span>
				{/if}
				<button
					type="button"
					class="escolher"
					aria-current={escolhida ? 'true' : undefined}
					onclick={() => escolher(linha.option)}
				>
					<span class="sigla" class:inteira={linha.isSearch}>
						{linha.option.sigla ?? linha.option.nome ?? ''}
					</span>
					{#if linha.option.nome && linha.option.sigla}
						<span class="nome">{linha.option.nome}</span>
					{/if}
					{#if linha.isSearch}
						{@const caminho = caminhoDoResultado(linha.value)}
						{#if caminho}<span class="caminho">{caminho}</span>{/if}
					{/if}
				</button>
				{#if escolhida}{@render marcaDeEscolhida()}{/if}
			</li>
		{:else}
			{#if termo.trim()}
				<li class="vazio">Nenhuma área encontrada</li>
			{/if}
		{/each}
	</ul>
</FolhaInferior>

{#snippet marcaDeEscolhida()}
	<svg class="marca" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
		<path
			d="M5 12.5 9.8 17 19 7.5"
			fill="none"
			stroke="currentColor"
			stroke-width="2.4"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
	</svg>
{/snippet}

<style>
	/* Campo de busca do desenho (o de Projetos): 40 de altura, `--campo-mobile`, raio 12. */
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
		color: var(--texto-suave-mobile);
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
	.linha {
		display: flex;
		align-items: center;
		min-height: 56px;
		border-radius: 14px;
	}
	.linha.escolhida {
		background: var(--ds-color-wash-brand);
	}
	/* Coluna do chevron/ponto; "Todas as áreas" leva a coluna vazia para o
	   texto alinhar com as siglas. */
	.chevron,
	.folha-ponto {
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
		color: var(--ds-color-text-muted);
	}
	.chevron:active {
		background: var(--ds-color-surface-chip);
	}
	.chevron svg {
		transition: transform 0.16s ease;
	}
	.chevron svg.girado {
		transform: rotate(90deg);
	}
	.folha-ponto span {
		width: 6px;
		height: 6px;
		border-radius: 3px;
		background: var(--ds-color-text-brand);
	}
	.escolher {
		flex: 1;
		min-width: 0;
		min-height: 56px;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 2px;
		border: 0;
		padding: 6px 8px 6px 0;
		background: transparent;
		color: var(--ds-color-text-primary);
		text-align: left;
		font: inherit;
	}
	.sigla {
		font-size: 17px;
		line-height: 22px;
		font-weight: 600;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	/* Resultado da busca: a sigla é o que se procura — quebra em vez de sumir
	   nas reticências (sigla longa sem espaço quebra em qualquer ponto). */
	.sigla.inteira {
		white-space: normal;
		overflow: visible;
		overflow-wrap: anywhere;
	}
	/* 3ª linha do resultado: caminho curto, 13 em `--texto-suave-mobile`, 1 linha. */
	.caminho {
		font-size: 13px;
		line-height: 18px;
		color: var(--texto-suave-mobile);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.nome {
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.marca {
		flex: none;
		margin: 0 12px 0 4px;
		color: var(--ds-color-text-brand);
	}
	.vazio {
		padding: 24px 8px;
		text-align: center;
		color: var(--texto-suave-mobile);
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
