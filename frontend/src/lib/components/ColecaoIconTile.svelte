<script lang="ts">
	/**
	 * Tile quadrado da identidade visual de uma coleção: wash da família + ícone
	 * 3D na mesma cor. No celular ele só aparece na ilustração das Novidades, que
	 * segue no traço plano de antes. Decorativo: o nome acessível vive no card/cabeçalho.
	 *
	 * As classes vêm do mapa ESTÁTICO `COLECAO_CAPA_TOM` (o mesmo da capa)
	 * porque o Tailwind não compila classe montada em runtime.
	 */
	import ColecaoIcone3d from '$lib/components/ColecaoIcone3d.svelte';
	import ColecaoIconeSvg from '$lib/components/ColecaoIconeSvg.svelte';
	import { tomDaCapa } from '$lib/icons/collectionIdentity';
	import { telaMobile } from '$lib/stores/telaMobile';
	import type { CollectionColorId, CollectionIconId } from '$lib/types/collections';

	interface Props {
		icone: CollectionIconId;
		cor: CollectionColorId;
		/** Lado do tile em px (40 no card, 52 no cabeçalho do modal). */
		size?: number;
	}

	let { icone, cor, size = 40 }: Props = $props();

	const tom = $derived(tomDaCapa(cor));
</script>

<span
	class="grid shrink-0 place-items-center rounded-md {tom.wash} {tom.tinta}"
	style:width="{size}px"
	style:height="{size}px"
	aria-hidden="true"
>
	{#if $telaMobile}
		<ColecaoIconeSvg {icone} {cor} size={Math.round(size * 0.55)} />
	{:else}
		<ColecaoIcone3d {icone} {cor} size={Math.round(size * 0.8)} />
	{/if}
</span>
