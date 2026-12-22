<script lang="ts">
	/**
	 * Folha "Papel em SIGLA": nome inteiro e caminho da área (há siglas repetidas
	 * na SETD e no PRODERJ), os três papéis em escolha única e "Remover vínculo".
	 * Escolher ou remover muda só o rascunho da ficha e fecha.
	 *
	 * Exemplo:
	 *   <FolhaPapel open={folha === 'papel'} {area} {areas} papel="gestor"
	 *     onEscolher={trocar} onRemover={remover} onFechar={fechar} />
	 */
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import type { OrgaoPapel } from '$lib/types/adminUsers';
	import type { OrgaoSelectOption } from '$lib/types/orgaoTreeSelect';
	import { PAPEL_OPTIONS } from '$lib/utils/orgaoPapel';
	import { caminhoDaArea } from '$lib/utils/usuariosMobile';
	import LinhaPerigo from './LinhaPerigo.svelte';

	interface Props {
		open: boolean;
		area: OrgaoSelectOption | null;
		areas: readonly OrgaoSelectOption[];
		papel: OrgaoPapel | null;
		onEscolher: (papel: OrgaoPapel) => void;
		onRemover: () => void;
		onFechar: () => void;
	}

	let { open, area, areas, papel, onEscolher, onRemover, onFechar }: Props = $props();

	const titulo = $derived(`Papel em ${area?.sigla ?? ''}`);
	const caminho = $derived(area ? caminhoDaArea(area.value, areas) : null);
</script>

<FolhaInferior {open} {titulo} {onFechar}>
	{#if area}
		<div class="area">
			{#if area.nome && area.nome !== area.sigla}<p class="nome">{area.nome}</p>{/if}
			{#if caminho}<p class="caminho">{caminho}</p>{/if}
		</div>
	{/if}
	<div role="radiogroup" aria-label={titulo}>
		{#each PAPEL_OPTIONS as opcao (opcao.value)}
			<LinhaLista
				rotulo={opcao.label}
				marcada={opcao.value === papel}
				onEscolher={() => onEscolher(opcao.value)}
			/>
		{/each}
	</div>
	<div class="remover"><LinhaPerigo rotulo="Remover vínculo" onAcionar={onRemover} /></div>
</FolhaInferior>

<style>
	.area {
		padding: 0 20px 10px;
		text-align: center;
	}
	p {
		margin: 0;
		color: var(--ds-color-neutral-600);
	}
	.nome {
		font-size: 15px;
		line-height: 20px;
	}
	.caminho {
		margin-top: 2px;
		font-size: 13px;
		line-height: 18px;
	}
	.remover {
		margin-top: 16px;
	}
</style>
