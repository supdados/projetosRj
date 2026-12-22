<script lang="ts">
	/**
	 * Silhueta do modelo: uma barra por etapa, na altura da duração. Todas as
	 * etapas entram (a coluna do desktop para na 14ª) e as barras dividem a
	 * largura, então 32 ou 80 etapas cabem. Decorativa: os números estão ao lado.
	 *
	 * Exemplo: `<SilhuetaDoModelo etapas={rascunho.etapas} />`
	 */
	import type { TemplateStageInput } from '$lib/types/adminTemplates';
	import { barrasDaSilhueta } from '$lib/utils/modelosMobile';

	interface Props {
		etapas: readonly TemplateStageInput[];
	}

	let { etapas }: Props = $props();
</script>

<div class="silhueta" aria-hidden="true">
	{#each barrasDaSilhueta(etapas) as altura, indice (indice)}
		<span class="vaga"><span class="barra" style:height={`${altura}%`}></span></span>
	{/each}
</div>

<style>
	.silhueta {
		display: flex;
		height: 36px;
	}
	.vaga {
		flex: 1 1 0;
		min-width: 0;
		max-width: 16px;
		display: flex;
		align-items: flex-end;
	}
	.barra {
		width: 62%;
		border-radius: 1.5px;
		background: var(--ds-color-primary-600);
		opacity: 0.7;
	}
</style>
