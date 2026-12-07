<script lang="ts" module>
	import { fetchAreas, type AreaOption } from '$lib/api/areas';

	// Mesma fonte do `AreaResponsavelPicker` do desktop (GET /api/areas, todas as
	// áreas ativas): uma busca por sessão de página; erro zera para tentar de novo.
	let areasPromise: Promise<AreaOption[]> | null = null;

	function carregarAreas(): Promise<AreaOption[]> {
		areasPromise ??= fetchAreas().then(
			(resposta) => resposta.areas,
			(erro: unknown) => {
				areasPromise = null;
				throw erro;
			}
		);
		return areasPromise;
	}
</script>

<script lang="ts">
	/**
	 * Folha "Responsável" da Nova etapa e do Editar etapa no celular: as ÁREAS
	 * responsáveis (N:N `etapa_responsavel`, `{area_id, label}`), em escolha
	 * MÚLTIPLA como o `AreaResponsavelPicker` do desktop — todas as áreas
	 * ativas e, no fim, "Outras áreas" (`area_id: null`); as que já estavam
	 * marcadas abrem no topo, como as "Selecionadas" do desktop. Busca fixa no topo;
	 * cada toque marca ou desmarca (caixa, como a `LinhaDoCadastro`), "OK"
	 * devolve a lista e o X descarta. O backend exige ao menos uma área: "OK"
	 * fica apagado com a lista vazia.
	 *
	 * Exemplo:
	 *   <EscolherAreaFolha open={folha === 'area'} escolhidas={areas}
	 *     onConfirmar={(lista) => (areas = lista)} onFechar={() => (folha = null)} />
	 */
	import { untrack } from 'svelte';
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import LinhaDoCadastro from '$lib/components/novo-projeto-mobile/LinhaDoCadastro.svelte';
	import {
		alternarArea,
		areaMarcada,
		areasComAsMarcadasPrimeiro
	} from '$lib/utils/areasDaEtapaMobile';
	import { normalizeSearchText } from '$lib/utils/orgaoTree';
	import type { EtapaResponsavelArea } from '$lib/types/projectDetail';

	interface Props {
		open: boolean;
		escolhidas: readonly EtapaResponsavelArea[];
		onConfirmar: (areas: EtapaResponsavelArea[]) => void;
		onFechar: () => void;
	}

	let { open, escolhidas, onConfirmar, onFechar }: Props = $props();

	const OUTRAS_AREAS: EtapaResponsavelArea = { area_id: null, label: 'Outras áreas' };

	let areas = $state<AreaOption[] | null>(null);
	let erro = $state<string | null>(null);
	let termo = $state('');
	let rascunho = $state<EtapaResponsavelArea[]>([]);
	let marcadasAoAbrir = $state.raw<readonly EtapaResponsavelArea[]>([]);

	const ordenadas = $derived(areas ? areasComAsMarcadasPrimeiro(areas, marcadasAoAbrir) : []);
	const visiveis = $derived.by<AreaOption[]>(() => {
		const busca = normalizeSearchText(termo);
		if (!busca) return ordenadas;
		return ordenadas.filter((area) => normalizeSearchText(`${area.sigla} ${area.nome}`).includes(busca));
	});
	const mostrarOutras = $derived(
		areas !== null && (!termo.trim() || normalizeSearchText(OUTRAS_AREAS.label).includes(normalizeSearchText(termo)))
	);

	// Cada abertura parte das áreas do formulário; só `open` dispara.
	$effect(() => {
		if (!open) return;
		untrack(abrir);
	});

	function abrir(): void {
		termo = '';
		erro = null;
		rascunho = [...escolhidas];
		marcadasAoAbrir = [...escolhidas];
		carregarAreas()
			.then((lista) => (areas = lista))
			.catch((falha: unknown) => {
				erro = falha instanceof Error ? falha.message : 'Não foi possível carregar as áreas.';
			});
	}

	function alternar(area: EtapaResponsavelArea): void {
		rascunho = alternarArea(rascunho, area);
	}
</script>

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

<FolhaInferior
	{open}
	titulo="Responsável"
	{onFechar}
	fixoNoTopo={busca}
	acao={{ rotulo: 'OK', aoTocar: () => onConfirmar(rascunho), desativada: rascunho.length === 0 }}
>
	{#if erro}
		<p class="aviso" role="alert">{erro}</p>
	{:else if areas === null}
		<p class="aviso" role="status">Carregando áreas…</p>
	{:else}
		<div class="lista" role="group" aria-label="Áreas responsáveis">
			{#each visiveis as area (area.id)}
				<LinhaDoCadastro
					texto={area.sigla}
					detalhe={area.nome}
					multipla
					marcada={areaMarcada(rascunho, { area_id: area.id })}
					onEscolher={() => alternar({ area_id: area.id, label: area.sigla })}
				/>
			{/each}
			{#if mostrarOutras}
				<LinhaDoCadastro
					texto={OUTRAS_AREAS.label}
					multipla
					marcada={areaMarcada(rascunho, OUTRAS_AREAS)}
					onEscolher={() => alternar(OUTRAS_AREAS)}
				/>
			{/if}
		</div>
		{#if visiveis.length === 0 && !mostrarOutras}
			<p class="aviso">Nenhuma área encontrada</p>
		{/if}
	{/if}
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
	/* Dentro da folha as linhas recuam 20, como as `LinhaLista` (`--linha-x`). */
	.lista :global(.linha) {
		padding-left: 20px;
		padding-right: 20px;
	}
	.lista :global(.linha::after) {
		left: 20px;
	}
	.aviso {
		margin: 0;
		padding: 24px 20px;
		text-align: center;
		color: var(--ds-color-neutral-600);
		font-size: 15px;
	}
</style>
