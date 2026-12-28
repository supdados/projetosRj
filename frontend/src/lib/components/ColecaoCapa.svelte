<script lang="ts">
	/**
	 * CAPA de uma coleção (design "Coleções 2b"): faixa no wash da família com o
	 * ícone 3D no canto, a marca d'água do mesmo ícone e o nome embaixo.
	 * Mesma peça no card do índice, no leque do estado vazio e na tela de
	 * sucesso do modal Nova coleção. O topo do modal é a versão EDITÁVEL desta
	 * capa (`ColecaoCapaEditavel`), não esta.
	 *
	 * No celular ela só aparece na ilustração das Novidades, que segue no traço
	 * plano de antes.
	 *
	 * `acoes` ocupa o canto superior direito (pílula de áreas, kebab, badge) e
	 * fica acima do link sobreposto do card (`z-20`). Só a marca d'água é
	 * recortada (camada própria com `overflow-hidden`): o tooltip da pílula
	 * precisa vazar pela borda da capa. `class` arredonda o topo no card.
	 */
	import type { Snippet } from 'svelte';
	import ColecaoIcone3d from '$lib/components/ColecaoIcone3d.svelte';
	import ColecaoIconeSvg from '$lib/components/ColecaoIconeSvg.svelte';
	import { tomDaCapa } from '$lib/icons/collectionIdentity';
	import { telaMobile } from '$lib/stores/telaMobile';
	import type { CollectionColorId, CollectionIconId } from '$lib/types/collections';

	interface Props {
		icone: CollectionIconId;
		cor: CollectionColorId;
		nome: string;
		/** Linha sob o nome (ex.: "6 projetos"); ausente = só o nome. */
		meta?: string;
		/** `md` = card do índice (124px); `sm` = cartas do leque do estado vazio. */
		tamanho?: 'md' | 'sm';
		acoes?: Snippet;
		/** Arredondamento do topo (ex.: `rounded-t-[15px]` dentro do card). */
		class?: string;
	}

	let { icone, cor, nome, meta, tamanho = 'md', acoes, class: classe = '' }: Props = $props();

	const tom = $derived(tomDaCapa(cor));
	const md = $derived(tamanho === 'md');
	const lugarDaMarca = $derived(
		md ? 'absolute -bottom-[26px] -right-[14px]' : 'absolute -bottom-[22px] -right-[12px]'
	);
</script>

<div
	class="relative flex shrink-0 flex-col justify-between {tom.wash} {classe} {md
		? 'h-[124px] p-4'
		: 'h-24 p-3.5'}"
>
	<!-- Marca d'água: o mesmo ícone, grande e vazando pelo canto (recortado). -->
	<div class="pointer-events-none absolute inset-0 overflow-hidden {classe}">
		{#if $telaMobile}
			<ColecaoIconeSvg {icone} {cor} size={md ? 130 : 100} class="opacity-[.13] {tom.tinta} {lugarDaMarca}" />
		{:else}
			<ColecaoIcone3d {icone} {cor} size={md ? 130 : 100} marcaDagua class="opacity-[.18] {lugarDaMarca}" />
		{/if}
	</div>
	{#if $telaMobile}
		<ColecaoIconeSvg {icone} {cor} size={md ? 26 : 22} class="relative {tom.tinta}" />
	{:else}
		<!-- A imagem tem folga transparente em volta: a margem negativa a alinha ao nome. -->
		<ColecaoIcone3d {icone} {cor} size={md ? 38 : 32} class="relative -ml-1 -mt-1.5" />
	{/if}
	<div class="relative flex max-w-[85%] flex-col gap-0.5">
		<span
			class="line-clamp-2 font-bold leading-tight text-text-primary [text-wrap:balance] {md
				? 'text-[1.0625rem]'
				: 'text-md'}"
			title={nome}
		>
			{nome}
		</span>
		{#if meta}
			<span class="truncate text-xs text-text-secondary">{meta}</span>
		{/if}
	</div>
	{#if acoes}
		<div class="absolute right-3.5 top-3.5 z-20 flex items-center gap-1.5">
			{@render acoes()}
		</div>
	{/if}
</div>
