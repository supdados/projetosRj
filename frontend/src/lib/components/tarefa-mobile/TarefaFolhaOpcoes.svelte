<script lang="ts">
	/**
	 * Folha de escolha única das telas de tarefa (Etapa, Prioridade, Tipo):
	 * linhas com check na opção atual. `valor: null` é a opção "nenhuma"
	 * (ex.: Etapa "Nenhuma"). Etapas trazem o código do desktop ("114.3") numa
	 * coluna à esquerda. Quem chama grava e devolve o erro do servidor.
	 *
	 * Exemplo:
	 *   <TarefaFolhaOpcoes open={folha === 'etapa'} titulo="Etapa" valor={etapaId}
	 *     opcoes={[{ valor: null, rotulo: 'Nenhuma' }, ...etapas]}
	 *     onEscolher={(v) => (etapaId = v)} onFechar={fechar} />
	 */
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import type { OpcaoDaFolha } from '$lib/utils/tarefaMobile';
	import { larguraDosCodigos } from '$lib/utils/etapasMobile';

	interface Props {
		open: boolean;
		titulo: string;
		opcoes: readonly OpcaoDaFolha[];
		valor: string | null;
		salvando?: boolean;
		erro?: string | null;
		onEscolher: (valor: string | null) => void;
		onFechar: () => void;
	}

	let {
		open,
		titulo,
		opcoes,
		valor,
		salvando = false,
		erro = null,
		onEscolher,
		onFechar
	}: Props = $props();

	// Etapas vêm com o código do desktop ("114.3"): os nomes alinham depois dele.
	const larguraDoNumero = $derived(larguraDosCodigos(opcoes.map((opcao) => opcao.numero)));

	function escolher(opcao: OpcaoDaFolha): void {
		if (salvando) return;
		if (opcao.valor === valor) onFechar();
		else onEscolher(opcao.valor);
	}
</script>

<FolhaInferior {open} {titulo} {onFechar}>
	<div
		class="opcoes"
		role="radiogroup"
		aria-label={titulo}
		aria-busy={salvando}
		style:--numero-largura={larguraDoNumero}
	>
		{#each opcoes as opcao (opcao.valor ?? '')}
			<LinhaLista
				rotulo={opcao.rotulo}
				numero={opcao.numero}
				marcada={opcao.valor === valor}
				onEscolher={() => escolher(opcao)}
			/>
		{/each}
	</div>
	{#if erro}
		<p class="erro" role="alert">{erro}</p>
	{/if}
</FolhaInferior>

<style>
	.opcoes {
		display: flex;
		flex-direction: column;
	}
	.erro {
		margin: 12px 20px 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-danger-600);
	}
</style>
