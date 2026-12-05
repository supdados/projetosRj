<script lang="ts">
	/**
	 * Folha "Situação" da etapa no celular (abre pela linha "Situação" do
	 * cartão de detalhes): as três situações do fluxo da etapa — Não iniciada,
	 * Em andamento, Concluída — com o ícone de cada uma e o check na atual. A troca usa os endpoints do
	 * desktop (`toggle-iniciada` / `toggle`); quando o backend recusa (ex.:
	 * tarefas abertas, sem responsável), a mensagem dele aparece aqui.
	 */
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import IconeSituacao from '$lib/components/mobile/IconeSituacao.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import { ORDEM_DO_FLUXO, ROTULOS_DO_FLUXO, type FluxoDaEtapa } from '$lib/utils/etapasMobile';

	interface Props {
		open: boolean;
		atual: FluxoDaEtapa;
		ocupado: boolean;
		erro: string | null;
		onEscolher: (alvo: FluxoDaEtapa) => void;
		onFechar: () => void;
	}

	let { open, atual, ocupado, erro, onEscolher, onFechar }: Props = $props();
</script>

<FolhaInferior {open} titulo="Situação" {onFechar}>
	<div role="radiogroup" aria-label="Situação da etapa" aria-busy={ocupado}>
		{#each ORDEM_DO_FLUXO as fluxo (fluxo)}
			<LinhaLista
				rotulo={ROTULOS_DO_FLUXO[fluxo]}
				marcada={fluxo === atual}
				desativada={ocupado}
				onEscolher={() => onEscolher(fluxo)}
			>
				{#snippet icone()}<IconeSituacao tipo="etapa" situacao={fluxo} />{/snippet}
			</LinhaLista>
		{/each}
	</div>
	{#if erro}<p class="erro" role="alert">{erro}</p>{/if}
</FolhaInferior>

<style>
	.erro {
		margin: 12px 20px 8px;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-danger-600);
	}
</style>
