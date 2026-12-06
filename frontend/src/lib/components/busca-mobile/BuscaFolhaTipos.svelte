<script lang="ts">
	/**
	 * Filtro de tipos da Busca no celular: o menu "Todos os tipos" do desktop
	 * numa folha. Mesmas opções (Projetos, Etapas, Tarefas, Eventos), mesma
	 * contagem por tipo ao lado e a mesma regra — escolha múltipla que nunca
	 * fica vazia (o último tipo marcado fica travado). Cada toque já refaz a
	 * busca, como no desktop.
	 *
	 * Exemplo:
	 *   <BuscaFolhaTipos open={folha} escolhidos={tipos} contagens={dados?.meta.type_counts}
	 *     onAlternar={alternar} onFechar={() => (folha = false)} />
	 */
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import { ROTULOS_DOS_TIPOS, TIPOS_DA_BUSCA, tipoTravado } from '$lib/utils/buscaGlobal';
	import type { SearchTypeCounts, SearchTypeKey } from '$lib/types/search';

	interface Props {
		open: boolean;
		escolhidos: readonly SearchTypeKey[];
		/** Total de cada tipo para o termo (sem contagem antes da 1ª busca). */
		contagens?: SearchTypeCounts;
		onAlternar: (tipo: SearchTypeKey) => void;
		onFechar: () => void;
	}

	let { open, escolhidos, contagens, onAlternar, onFechar }: Props = $props();

	const TITULO = 'Filtrar por tipo de resultado';
</script>

<FolhaInferior {open} titulo={TITULO} {onFechar}>
	<div class="opcoes" role="group" aria-label={TITULO}>
		{#each TIPOS_DA_BUSCA as tipo (tipo)}
			<LinhaLista
				rotulo={ROTULOS_DOS_TIPOS[tipo]}
				valor={contagens?.[tipo] ?? null}
				marcada={escolhidos.includes(tipo)}
				multipla
				desativada={tipoTravado(escolhidos, tipo)}
				onEscolher={() => onAlternar(tipo)}
			/>
		{/each}
	</div>
</FolhaInferior>

<style>
	/* Respiro até a borda de baixo (a área segura vem da própria folha). */
	.opcoes {
		display: flex;
		flex-direction: column;
		padding-bottom: 12px;
	}
</style>
