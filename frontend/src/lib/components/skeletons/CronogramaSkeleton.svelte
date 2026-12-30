<script lang="ts">
	/**
	 * Skeleton do cronograma da coleção, com as medidas do CollectionGantt (título,
	 * meses e linhas de 52px). Fica dentro do cartão de quem usa.
	 */
	import Skeleton from '$lib/components/Skeleton.svelte';

	/** Linhas a desenhar: a página já sabe quantos projetos vêm. */
	let { linhas = 5 }: { linhas?: number } = $props();
</script>

<div aria-hidden="true">
	<div class="flex min-h-[4.125rem] items-center gap-3 px-5 py-3.5">
		<Skeleton class="h-4 w-44 rounded" />
		<Skeleton class="h-[var(--control-h-md)] w-52 rounded-sm" />
		<Skeleton class="ml-auto h-3 w-72 rounded" />
	</div>
	<div class="px-5 pb-3">
		<div class="h-[2.8125rem]"></div>
		{#each { length: linhas } as _, i (i)}
			<div
				class="grid h-[52px] grid-cols-[clamp(180px,25%,300px)_1fr] items-center border-t border-border-subtle"
			>
				<Skeleton class="h-3.5 w-3/5 rounded" />
				<Skeleton class="h-3 w-3/4 rounded" />
			</div>
		{/each}
	</div>
</div>
