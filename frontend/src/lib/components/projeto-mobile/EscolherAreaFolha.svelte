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
	 * Folha "Responsável" da Nova etapa no celular: escolhe a ÁREA responsável
	 * (N:N `etapa_responsavel`, `{area_id, label}`), a mesma lista do desktop
	 * (`AreaResponsavelPicker`) — todas as áreas ativas e, no fim, "Outras
	 * áreas" (`area_id: null`). Busca fixa no topo; tocar numa linha escolhe e
	 * fecha. O backend exige ao menos uma área para criar a etapa.
	 */
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import { normalizeSearchText } from '$lib/utils/orgaoTree';
	import type { EtapaResponsavelArea } from '$lib/types/projectDetail';

	interface Props {
		open: boolean;
		escolhida: EtapaResponsavelArea | null;
		onEscolher: (area: EtapaResponsavelArea) => void;
		onFechar: () => void;
	}

	let { open, escolhida, onEscolher, onFechar }: Props = $props();

	const OUTRAS_AREAS: EtapaResponsavelArea = { area_id: null, label: 'Outras áreas' };

	let areas = $state<AreaOption[] | null>(null);
	let erro = $state<string | null>(null);
	let termo = $state('');

	const visiveis = $derived.by<AreaOption[]>(() => {
		const busca = normalizeSearchText(termo);
		if (!areas) return [];
		if (!busca) return areas;
		return areas.filter((area) => normalizeSearchText(`${area.sigla} ${area.nome}`).includes(busca));
	});
	const mostrarOutras = $derived(
		areas !== null && (!termo.trim() || normalizeSearchText(OUTRAS_AREAS.label).includes(normalizeSearchText(termo)))
	);

	$effect(() => {
		if (!open) return;
		termo = '';
		erro = null;
		carregarAreas()
			.then((lista) => (areas = lista))
			.catch((falha: unknown) => {
				erro = falha instanceof Error ? falha.message : 'Não foi possível carregar as áreas.';
			});
	});

	function marcada(areaId: number | null): boolean {
		return escolhida !== null && escolhida.area_id === areaId;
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

<FolhaInferior {open} titulo="Responsável" {onFechar} fixoNoTopo={busca}>
	{#if erro}
		<p class="aviso" role="alert">{erro}</p>
	{:else if areas === null}
		<p class="aviso" role="status">Carregando áreas…</p>
	{:else}
		<div role="radiogroup" aria-label="Área responsável">
			{#each visiveis as area (area.id)}
				<LinhaLista
					rotulo={area.sigla}
					marcada={marcada(area.id)}
					onEscolher={() => onEscolher({ area_id: area.id, label: area.sigla })}
				>
					{#snippet detalhe()}{area.nome}{/snippet}
				</LinhaLista>
			{/each}
			{#if mostrarOutras}
				<LinhaLista
					rotulo={OUTRAS_AREAS.label}
					marcada={marcada(null)}
					onEscolher={() => onEscolher(OUTRAS_AREAS)}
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
		background: var(--ds-color-neutral-100);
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
	.aviso {
		margin: 0;
		padding: 24px 20px;
		text-align: center;
		color: var(--ds-color-neutral-600);
		font-size: 15px;
	}
</style>
