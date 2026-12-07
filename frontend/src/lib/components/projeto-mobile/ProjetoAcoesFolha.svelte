<script lang="ts">
	/**
	 * Folha do "⋯" do detalhe do projeto no celular, no mesmo molde da folha da
	 * coleção: o título do projeto no topo e uma linha de texto por ação que a
	 * permissão deixa (`acoesDoProjeto`). "Ver histórico" é link; Concluir fica
	 * apagado, com o motivo do desktop na 2ª linha, enquanto houver etapa
	 * aberta, e vira "Concluindo..." com o pedido no ar; Excluir vem por último,
	 * em vermelho (a confirmação vem depois, já sem a folha).
	 *
	 * Exemplo:
	 *   <ProjetoAcoesFolha open={acoes} titulo={projeto.titulo} acoes={acoesDoProjeto(dados)}
	 *     hrefHistorico={hrefDoHistorico(base, id)} concluirLiberado={true} concluindo={false}
	 *     onEscolher={executar} onFechar={() => (acoes = false)} aoSumir={abrirProxima} />
	 */
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import {
		NOTA_DE_CONCLUIR_BLOQUEADO,
		ROTULO_CONCLUINDO,
		ROTULOS_DAS_ACOES_DO_PROJETO,
		type AcaoDoProjeto
	} from '$lib/utils/acoesProjetoMobile';

	interface Props {
		open: boolean;
		titulo: string;
		acoes: readonly AcaoDoProjeto[];
		hrefHistorico: string;
		/** Todas as etapas concluídas: Concluir acende. */
		concluirLiberado: boolean;
		/** Pedido de conclusão no ar. */
		concluindo: boolean;
		onEscolher: (acao: AcaoDoProjeto) => void;
		onFechar: () => void;
		/** A folha sumiu de vez: hora de abrir a próxima (sem empilhar). */
		aoSumir: () => void;
	}

	let {
		open,
		titulo,
		acoes,
		hrefHistorico,
		concluirLiberado,
		concluindo,
		onEscolher,
		onFechar,
		aoSumir
	}: Props = $props();
</script>

<FolhaInferior {open} {titulo} {onFechar} {aoSumir}>
	<div class="acoes">
		{#each acoes as acao (acao)}
			{#if acao === 'historico'}
				<LinhaLista rotulo={ROTULOS_DAS_ACOES_DO_PROJETO.historico} href={hrefHistorico} chevron={false} />
			{:else if acao === 'concluir' && !concluirLiberado}
				<LinhaLista
					rotulo={ROTULOS_DAS_ACOES_DO_PROJETO.concluir}
					chevron={false}
					desativada
					onEscolher={() => undefined}
				>
					{#snippet detalhe()}{NOTA_DE_CONCLUIR_BLOQUEADO}{/snippet}
				</LinhaLista>
			{:else if acao === 'concluir'}
				<LinhaLista
					rotulo={concluindo ? ROTULO_CONCLUINDO : ROTULOS_DAS_ACOES_DO_PROJETO.concluir}
					chevron={false}
					desativada={concluindo}
					onEscolher={() => onEscolher('concluir')}
				/>
			{:else if acao === 'excluir'}
				<!-- `display: contents`: a linha segue filha "visual" do grupo (o fio da
				     linha de cima continua) e só ela pinta o texto de vermelho. -->
				<div class="perigo">
					<LinhaLista rotulo={ROTULOS_DAS_ACOES_DO_PROJETO.excluir} chevron={false} onEscolher={() => onEscolher('excluir')} />
				</div>
			{:else}
				<LinhaLista rotulo={ROTULOS_DAS_ACOES_DO_PROJETO[acao]} chevron={false} onEscolher={() => onEscolher(acao)} />
			{/if}
		{/each}
	</div>
</FolhaInferior>

<style>
	.acoes {
		padding-bottom: 8px;
	}
	.acoes :global(.linha) {
		min-height: 52px;
	}
	.perigo {
		display: contents;
	}
	.perigo :global(.linha) {
		color: var(--ds-color-danger-600);
	}
</style>
