<script lang="ts">
	/**
	 * Estado vazio do índice de Coleções: só Favoritos existe. É o cartão "Nova
	 * coleção" ocupando o resto da linha (`COLECOES_GRID_VAZIO_CLS`), com o convite
	 * de quem chega pela primeira vez embaixo do rótulo.
	 */
	import ColecaoCardFantasma from '$lib/components/ColecaoCardFantasma.svelte';

	interface Props {
		onCriar: () => void;
	}

	let { onCriar }: Props = $props();
</script>

<ColecaoCardFantasma rotulo="Criar primeira coleção" {onCriar}>
	{#snippet convite()}
		<span class="block text-md font-semibold text-text-primary [text-wrap:balance]">
			Agrupe projetos do jeito que você acompanha
		</span>
		<span class="mt-0.5 block text-sm text-text-muted [text-wrap:balance]">
			Reúna projetos de várias áreas e veja a situação de todos de uma vez.
		</span>
	{/snippet}
</ColecaoCardFantasma>
