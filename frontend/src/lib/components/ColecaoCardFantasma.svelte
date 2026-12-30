<script lang="ts">
	/**
	 * Cartão "Nova coleção", último item da grade do índice: o texto no centro
	 * exato e quatro ícones 3D em cinza em volta, dois de cada lado. No hover/foco
	 * a borda fica azul e os ícones ganham força. É um `<button>` de verdade.
	 *
	 * Distância lateral em % menos uma constante: os ícones acompanham a largura e
	 * não encostam no texto no cartão mais estreito (20.5rem, ver `colecoesGrid.ts`).
	 *
	 * Com `convite` (primeira vez da pessoa, ver `ColecoesVazio`) a área fica mais
	 * alta e traz um texto embaixo do rótulo, que continua no centro exato: as
	 * faixas de cima e de baixo têm a mesma altura. Os ícones de dentro sobem
	 * acima do rótulo, que ali é mais comprido.
	 */
	import type { Snippet } from 'svelte';
	import ColecaoIcone3d from '$lib/components/ColecaoIcone3d.svelte';
	import type { CollectionIconId } from '$lib/types/collections';

	interface Props {
		onCriar: () => void;
		rotulo?: string;
		/** Texto sob o rótulo; lido como descrição do botão, não como nome. */
		convite?: Snippet;
	}

	let { onCriar, rotulo = 'Nova coleção', convite }: Props = $props();

	const uid = $props.id();

	const ICONES: readonly { icone: CollectionIconId; lugar: string; comConvite: string }[] = [
		{
			icone: 'documento',
			lugar: 'left-[calc(15.8%-38px)] top-[calc(50%-44px)] -rotate-[10deg]',
			comConvite: 'left-[calc(15.8%-38px)] top-[calc(50%-30px)] -rotate-[10deg]'
		},
		{
			icone: 'pessoas',
			lugar: 'left-[calc(31.6%-54px)] top-[calc(50%-4px)] rotate-6',
			comConvite: 'left-[calc(31.6%-54px)] top-[calc(50%-70px)] rotate-6'
		},
		{
			icone: 'calendario',
			lugar: 'right-[calc(31.6%-54px)] top-[calc(50%-44px)] rotate-6',
			comConvite: 'right-[calc(31.6%-54px)] top-[calc(50%-70px)] rotate-6'
		},
		{
			icone: 'comunicacao',
			lugar: 'right-[calc(15.8%-38px)] top-[calc(50%-4px)] rotate-[10deg]',
			comConvite: 'right-[calc(15.8%-38px)] top-[calc(50%-30px)] rotate-[10deg]'
		}
	];
</script>

<button
	type="button"
	onclick={onCriar}
	aria-labelledby="{uid}-rotulo"
	aria-describedby={convite ? `${uid}-convite` : undefined}
	class="group relative grid place-items-center overflow-hidden {convite
		? 'grid-rows-[1fr_auto_1fr] px-4 py-5'
		: 'min-h-[8.125rem]'} rounded-xl border-[1.5px] border-dashed border-border-strong transition-ui duration-200 hover:border-brand hover:bg-surface focus:outline-none focus-visible:border-brand focus-visible:bg-surface focus-visible:ring-2 focus-visible:ring-brand motion-reduce:transition-none"
>
	{#each ICONES as { icone, lugar, comConvite } (icone)}
		<ColecaoIcone3d
			{icone}
			cor="neutral"
			size={40}
			class="pointer-events-none absolute opacity-[.55] transition-ui duration-300 group-hover:opacity-95 group-focus-visible:opacity-95 motion-reduce:transition-none {convite
				? comConvite
				: lugar}"
		/>
	{/each}
	<span
		id="{uid}-rotulo"
		class="relative inline-flex items-center gap-2 text-base font-semibold text-brand {convite
			? 'row-start-2'
			: ''}"
	>
		<i class="fas fa-plus text-sm" aria-hidden="true"></i>
		{rotulo}
	</span>
	{#if convite}
		<span id="{uid}-convite" class="relative row-start-3 self-start pt-3 text-center">
			{@render convite()}
		</span>
	{/if}
</button>
