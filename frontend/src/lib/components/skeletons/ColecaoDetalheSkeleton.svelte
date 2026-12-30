<script lang="ts">
	/**
	 * Skeleton da página interna da coleção (/colecoes/<id>), espelho do estado
	 * pronto: voltar + topo com a faixa de números + tabela de projetos +
	 * cronograma. Cobre também o topo porque o nome da coleção só chega com o
	 * fetch. Só aparece na 1ª visita (sem cache SWR do id corrente).
	 */
	import CronogramaSkeleton from '$lib/components/skeletons/CronogramaSkeleton.svelte';
	import Skeleton from '$lib/components/Skeleton.svelte';

	const nomes = ['w-3/5', 'w-2/5', 'w-4/5', 'w-1/2', 'w-3/5'];
	const cartaoCls = 'overflow-hidden rounded-xl border border-border-subtle bg-surface shadow-sm';
	const parteCls = 'flex h-14 items-center gap-2 border-border-subtle px-5';
</script>

<div aria-hidden="true" class="flex flex-col gap-3.5">
	<!-- Voltar para "Coleções". -->
	<div class="flex h-5 items-center"><Skeleton class="h-3 w-20 rounded" /></div>

	<!-- Topo: ícone, nome, resumo e ações; faixa de números embaixo. -->
	<div class={cartaoCls}>
		<div class="flex items-center gap-3.5 px-5 py-4">
			<Skeleton class="h-12 w-12 rounded-md" />
			<div class="flex h-12 flex-col justify-center gap-2.5">
				<Skeleton class="h-5 w-64 rounded" />
				<Skeleton class="h-3 w-48 rounded" />
			</div>
			<div class="ml-auto flex items-center gap-4">
				<Skeleton class="h-8 w-28 rounded-md" />
				<Skeleton class="h-8 w-40 rounded-md" />
			</div>
		</div>
		<div
			class="grid grid-cols-2 border-t border-border-subtle xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(max-content,1.25fr)]"
		>
			<div class={parteCls}>
				<Skeleton class="h-6 w-14 rounded" />
				<Skeleton class="ml-2 h-3 w-1/2 rounded" />
			</div>
			<div class="{parteCls} border-l">
				<Skeleton class="h-6 w-5 rounded" /><Skeleton class="h-3 w-28 rounded" />
			</div>
			<div class="{parteCls} border-t xl:border-l xl:border-t-0">
				<Skeleton class="h-6 w-5 rounded" /><Skeleton class="h-3 w-28 rounded" />
			</div>
			<div class="{parteCls} border-l border-t xl:border-t-0">
				<Skeleton class="h-6 w-32 rounded" /><Skeleton class="h-3 w-28 rounded" />
			</div>
		</div>
	</div>

	<!-- Tabela de projetos: título + filtros, cabeçalho e linhas. -->
	<div class={cartaoCls}>
		<div class="flex min-h-[4.125rem] items-center gap-3 px-5 py-3.5">
			<Skeleton class="h-4 w-44 rounded" />
			<div class="ml-auto flex items-center gap-2">
				<Skeleton class="h-[var(--control-h-md)] w-14 rounded-sm" />
				<Skeleton class="h-[var(--control-h-md)] w-20 rounded-sm" />
				<Skeleton class="h-9 w-52 rounded-lg" />
			</div>
		</div>
		<div class="h-[2.125rem] border-y border-border-subtle bg-surface-muted"></div>
		{#each nomes as nome, i (i)}
			<div
				class="grid h-[3.75rem] grid-cols-[1fr_25%_6.5rem_13.5rem_8rem_4rem] items-center border-b border-border-subtle last:border-b-0"
			>
				<div class="flex flex-col gap-2 pl-5 pr-3">
					<Skeleton class="h-3.5 {nome} rounded" />
					<Skeleton class="h-3 w-20 rounded" />
				</div>
				<div class="flex items-center gap-3.5 px-3">
					<Skeleton class="h-1.5 min-w-0 flex-1 rounded-full" />
					<Skeleton class="h-3 w-14 rounded" />
				</div>
				<Skeleton class="mx-auto h-3 w-10 rounded" />
				<Skeleton class="mx-3 h-3 w-40 rounded" />
				<Skeleton class="mx-auto h-[22px] w-16 rounded-sm" />
				<Skeleton class="mx-auto h-4 w-4 rounded" />
			</div>
		{/each}
	</div>

	<div class={cartaoCls}><CronogramaSkeleton linhas={nomes.length} /></div>
</div>
