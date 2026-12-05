<script lang="ts">
	/**
	 * Folha "Posição" da Nova etapa no celular: onde a etapa entra na ordem do
	 * projeto (campo `ordem`) — "No início" ou "Depois de <etapa>". A criação
	 * põe a etapa no fim; outra posição é gravada em seguida pela reordenação
	 * do desktop (`POST /api/projetos/<id>/etapas/reordenar`).
	 */
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';

	interface Props {
		open: boolean;
		etapas: readonly { id: number; descricao: string | null }[];
		/** `null` = no início. */
		depoisDe: number | null;
		onEscolher: (depoisDe: number | null) => void;
		onFechar: () => void;
	}

	let { open, etapas, depoisDe, onEscolher, onFechar }: Props = $props();
</script>

<FolhaInferior {open} titulo="Posição" {onFechar}>
	<div role="radiogroup" aria-label="Posição da etapa">
		<LinhaLista rotulo="No início" marcada={depoisDe === null} onEscolher={() => onEscolher(null)} />
		{#each etapas as etapa (etapa.id)}
			<LinhaLista
				rotulo={`Depois de ${etapa.descricao?.trim() || 'etapa sem nome'}`}
				marcada={depoisDe === etapa.id}
				onEscolher={() => onEscolher(etapa.id)}
			/>
		{/each}
	</div>
</FolhaInferior>
