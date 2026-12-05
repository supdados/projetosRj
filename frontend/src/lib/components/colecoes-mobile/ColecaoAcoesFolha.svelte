<script lang="ts">
	/**
	 * Folha do "⋯" do detalhe da coleção (desenho 11-A-3): o nome da coleção
	 * no título e uma linha de texto por ação que o papel permite
	 * (`acoesDaColecao`): Adicionar projetos; Editar nome e ícone e Apagar
	 * coleção (dono, fora Favoritos); Sair da coleção (quem recebeu). Apagar
	 * fica em texto neutro, com a nota de que os projetos ficam — a
	 * confirmação vem depois, na tela.
	 *
	 * Exemplo:
	 *   <ColecaoAcoesFolha open={acoes} titulo={colecao.nome} acoes={acoesDaColecao(colecao)}
	 *     onEscolher={executar} onFechar={() => (acoes = false)} />
	 */
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import type { AcaoDaColecao } from '$lib/utils/colecoesMobile';

	interface Props {
		open: boolean;
		titulo: string;
		acoes: readonly AcaoDaColecao[];
		onEscolher: (acao: AcaoDaColecao) => void;
		onFechar: () => void;
	}

	let { open, titulo, acoes, onEscolher, onFechar }: Props = $props();

	const ROTULOS: Readonly<Record<AcaoDaColecao, string>> = {
		adicionar: 'Adicionar projetos',
		editar: 'Editar nome e ícone',
		apagar: 'Apagar coleção',
		sair: 'Sair da coleção'
	};

	/** Nota da 2ª linha: o que acontece com os projetos. */
	const NOTAS: Readonly<Partial<Record<AcaoDaColecao, string>>> = {
		apagar: 'Os projetos continuam intactos.',
		sair: 'Você deixa de ver a coleção.'
	};
</script>

<FolhaInferior {open} {titulo} {onFechar}>
	<div class="acoes">
		{#each acoes as acao (acao)}
			{@const nota = NOTAS[acao]}
			{#if nota}
				<LinhaLista rotulo={ROTULOS[acao]} chevron={false} onEscolher={() => onEscolher(acao)}>
					{#snippet detalhe()}{nota}{/snippet}
				</LinhaLista>
			{:else}
				<LinhaLista rotulo={ROTULOS[acao]} chevron={false} onEscolher={() => onEscolher(acao)} />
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
</style>
