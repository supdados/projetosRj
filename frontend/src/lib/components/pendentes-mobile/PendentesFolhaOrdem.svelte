<script lang="ts">
	/**
	 * Folha "Ordenar por" de Pendentes no celular: as 4 ordens do desktop, com o
	 * check na atual. Escolher aplica e fecha, como a dos Modelos de Etapas. Abre
	 * pela pílula "Ordenar por: …".
	 *
	 * Exemplo:
	 *   <PendentesFolhaOrdem open={folha === 'ordem'} valor={ordem}
	 *     onEscolher={escolherOrdem} onFechar={fechar} />
	 */
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import { ORDENS_DE_PENDENTES, ROTULOS_DAS_ORDENS_DE_PENDENTES } from '$lib/utils/pendentesOrdem';
	import type { PendingOrdem } from '$lib/types/pendentes';

	interface Props {
		open: boolean;
		valor: PendingOrdem;
		/** A página troca a ordem e fecha a folha. */
		onEscolher: (ordem: PendingOrdem) => void;
		onFechar: () => void;
	}

	let { open, valor, onEscolher, onFechar }: Props = $props();
</script>

<FolhaInferior {open} titulo="Ordenar por" {onFechar}>
	<div class="opcoes" role="radiogroup" aria-label="Ordenar por">
		{#each ORDENS_DE_PENDENTES as ordem (ordem)}
			<LinhaLista
				rotulo={ROTULOS_DAS_ORDENS_DE_PENDENTES[ordem]}
				marcada={valor === ordem}
				onEscolher={() => onEscolher(ordem)}
			/>
		{/each}
	</div>
</FolhaInferior>

<style>
	.opcoes {
		padding-bottom: 12px;
	}
</style>
