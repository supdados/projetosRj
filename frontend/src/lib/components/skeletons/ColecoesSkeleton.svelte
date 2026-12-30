<script lang="ts">
	/**
	 * Skeleton do índice de Coleções, espelho do estado pronto de
	 * routes/(app)/colecoes/+page.svelte: a MESMA grade de colunas automáticas
	 * (`COLECOES_GRID_CLS`) com cards na forma do ColecaoCard (ícone de 38px,
	 * nome e contagem; barra e linha de texto embaixo, nas mesmas alturas) — a
	 * transição loading → pronto acontece sem salto de layout. Só aparece na 1ª
	 * visita (sem cache SWR).
	 */
	import Skeleton from '$lib/components/Skeleton.svelte';
	import { COLECOES_GRID_CLS } from '$lib/utils/colecoesGrid';

	// Larguras variadas dos títulos — quebra a monotonia dos cards.
	const titleWidths = ['w-2/5', 'w-3/5', 'w-1/2', 'w-2/3', 'w-2/5', 'w-3/5', 'w-1/2', 'w-2/5'];
</script>

<div aria-hidden="true" class={COLECOES_GRID_CLS}>
	{#each titleWidths as width, i (i)}
		<div
			class="flex flex-col gap-4 rounded-xl border border-border-subtle bg-surface p-[1.125rem] shadow-sm"
		>
			<div class="flex items-center gap-3">
				<Skeleton class="h-[38px] w-[38px] shrink-0 rounded-lg" />
				<div class="min-w-0 flex-1">
					<div class="flex h-[1.375rem] items-center"><Skeleton class="h-4 {width} rounded" /></div>
					<div class="flex h-5 items-center"><Skeleton class="h-3 w-28 rounded" /></div>
				</div>
			</div>
			<div class="flex flex-col gap-[0.5625rem]">
				<Skeleton class="h-[5px] w-full rounded-full" />
				<div class="flex h-5 items-center justify-between">
					<Skeleton class="h-3 w-40 rounded" />
					<Skeleton class="h-3 w-16 rounded" />
				</div>
			</div>
		</div>
	{/each}

	<!-- Cartão "Nova coleção" (tracejado, texto no centro). -->
	<div
		class="grid min-h-[8.125rem] place-items-center rounded-xl border-[1.5px] border-dashed border-border-strong"
	>
		<Skeleton class="h-4 w-32 rounded" />
	</div>
</div>
