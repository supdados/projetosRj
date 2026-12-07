<script lang="ts" generics="A extends string">
	/**
	 * Folha de ações do celular no padrão da coleção (`ColecaoAcoesFolha`): o
	 * nome do item no título e uma linha de texto por ação permitida (o "⋯" da
	 * etapa e da tarefa; o toque num comentário ou num anexo). Excluir vem por
	 * último, em vermelho (`itensDaFolha`); a confirmação só abre depois que
	 * esta folha sumiu (`aoSumir`), para nunca haver uma folha sobre outra.
	 *
	 * Exemplo:
	 *   <AcoesDoDetalheFolha open={acoes} titulo={nome}
	 *     itens={itensDaFolha(['editar', 'excluir'], ROTULOS_DAS_ACOES_DA_ETAPA)}
	 *     onEscolher={pedir} onFechar={fechar} aoSumir={abrirPedida} />
	 */
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import type { ItemDaFolhaDeAcoes } from '$lib/utils/acoesDoDetalheMobile';

	interface Props {
		open: boolean;
		titulo: string;
		itens: readonly ItemDaFolhaDeAcoes<A>[];
		onEscolher: (acao: A) => void;
		onFechar: () => void;
		aoSumir?: () => void;
	}

	let { open, titulo, itens, onEscolher, onFechar, aoSumir }: Props = $props();
</script>

<FolhaInferior {open} {titulo} {onFechar} {aoSumir}>
	<div class="acoes">
		{#each itens as item (item.acao)}
			{#if item.perigo}
				<!-- `display: contents`: a linha segue filha do cartão para o fio da
				     linha de cima; a de Excluir, a última, fica sem fio. -->
				<div class="perigo">
					<LinhaLista rotulo={item.rotulo} chevron={false} onEscolher={() => onEscolher(item.acao)} />
				</div>
			{:else}
				<LinhaLista rotulo={item.rotulo} chevron={false} onEscolher={() => onEscolher(item.acao)} />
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
	.perigo :global(.rotulo) {
		color: var(--ds-color-danger-600);
	}
</style>
