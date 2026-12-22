<script lang="ts">
	/**
	 * SVG duotone de um ícone de coleção (registry `collectionIcons.ts`), na
	 * cor do texto (`currentColor`). Base do tile, da capa e da marca d'água —
	 * eram três cópias do mesmo `{#each}` de paths. Decorativo: o nome
	 * acessível vive no card/cabeçalho.
	 *
	 * Ícone sem traço plano (escolhido no celular) aparece com a imagem 3D em `cor`.
	 */
	import ColecaoIcone3d from '$lib/components/ColecaoIcone3d.svelte';
	import { COLLECTION_ICONS, type CollectionIconPath } from '$lib/icons/collectionIcons';
	import { COLECAO_ICONE_3D_OPTIONS } from '$lib/icons/collectionIdentity';
	import type { CollectionColorId, CollectionIconId } from '$lib/types/collections';

	interface Props {
		icone: CollectionIconId;
		/** Cor da coleção; só pinta os ícones sem traço plano. */
		cor?: CollectionColorId;
		/** Lado em px. */
		size: number;
		class?: string;
	}

	let { icone, cor = 'primary', size, class: classe = '' }: Props = $props();

	// Ícone fora do registry = drift do backend; cai no padrão em vez de sumir.
	const plano = $derived((COLLECTION_ICONS as Record<string, CollectionIconPath[] | undefined>)[icone]);
	const paths = $derived(plano ?? COLLECTION_ICONS.camadas);
	const so3d = $derived(!plano && COLECAO_ICONE_3D_OPTIONS.some((opcao) => opcao.id === icone));
</script>

{#if so3d}
	<ColecaoIcone3d {icone} {cor} {size} class={classe} />
{:else}
	<svg
		width={size}
		height={size}
		viewBox="0 0 24 24"
		fill="currentColor"
		class={classe}
		aria-hidden="true"
		focusable="false"
	>
		{#each paths as p (p.d)}
			<path d={p.d} opacity={p.opacity} fill-rule={p.fillRule} />
		{/each}
	</svg>
{/if}
