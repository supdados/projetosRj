<script lang="ts">
	/**
	 * Folha "Ordenar por" dos Modelos de Etapas: as 5 ordens do desktop, com o
	 * check na atual. Escolher aplica e fecha.
	 */
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import { ORDENS_DOS_MODELOS, ROTULOS_DAS_ORDENS } from '$lib/utils/modelosMobile';
	import type { TemplateOrder } from '$lib/types/adminTemplates';

	interface Props {
		open: boolean;
		valor: TemplateOrder;
		onEscolher: (ordem: TemplateOrder) => void;
		onFechar: () => void;
	}

	let { open, valor, onEscolher, onFechar }: Props = $props();
</script>

<FolhaInferior {open} titulo="Ordenar por" {onFechar}>
	<div class="opcoes" role="radiogroup" aria-label="Ordenar por">
		{#each ORDENS_DOS_MODELOS as ordem (ordem)}
			<LinhaLista rotulo={ROTULOS_DAS_ORDENS[ordem]} marcada={valor === ordem} onEscolher={() => onEscolher(ordem)} />
		{/each}
	</div>
</FolhaInferior>

<style>
	.opcoes {
		padding-bottom: 12px;
	}
</style>
