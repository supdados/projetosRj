<script lang="ts">
	/**
	 * Seção de chips de escolha múltipla das folhas de filtro de tarefas
	 * (PRIORIDADE, TIPO): tocar liga/desliga o valor.
	 *
	 * Exemplo:
	 *   <FiltroChipsTarefas titulo="Prioridade" opcoes={PRIORIDADES_DA_FOLHA}
	 *     marcados={rascunho.prioridades} onAlternar={(v) => alternar(v)} />
	 */
	import ChipEscolha from '$lib/components/mobile/ChipEscolha.svelte';
	import SecaoDoFiltro from './SecaoDoFiltro.svelte';

	interface Props {
		titulo: string;
		opcoes: readonly { valor: string; rotulo: string }[];
		marcados: readonly string[];
		onAlternar: (valor: string) => void;
	}

	let { titulo, opcoes, marcados, onAlternar }: Props = $props();
</script>

<SecaoDoFiltro {titulo}>
	{#snippet children(idDoTitulo)}
		<div class="chips" role="group" aria-labelledby={idDoTitulo}>
			{#each opcoes as opcao (opcao.valor)}
				<ChipEscolha
					rotulo={opcao.rotulo}
					modo="multiplo"
					selecionado={marcados.includes(opcao.valor)}
					onEscolher={() => onAlternar(opcao.valor)}
				/>
			{/each}
		</div>
	{/snippet}
</SecaoDoFiltro>

<style>
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		padding: 8px 20px 4px;
	}
	.chips :global(.chip) {
		padding: 0 14px;
	}
</style>
