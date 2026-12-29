<script lang="ts">
	/**
	 * Um documento do projeto aberto no celular: a prévia e, no pé, tipo, tamanho e quem enviou, com
	 * "Excluir" (quem enviou ou administrador: `pode_excluir`), "Abrir em nova aba" e "Baixar".
	 *
	 * Exemplo:
	 *   <DocumentoFolha documento={aberto} onFechar={fecharCamada} onExcluir={excluirDocumento} />
	 */
	import { untrack } from 'svelte';
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import PreviaDoDocumento from '$lib/documentos/PreviaDoDocumento.svelte';
	import { legendaDoDocumento } from '$lib/documentos/arquivos';
	import type { DocumentoDoProjeto } from '$lib/documentos/tipos';
	import { urlDeBaixar } from '$lib/api/projetoConteudo';

	interface Props {
		/** `null` = fechada. */
		documento: DocumentoDoProjeto | null;
		onFechar: () => void;
		onExcluir: (documento: DocumentoDoProjeto) => void;
	}

	let { documento, onFechar, onExcluir }: Props = $props();

	/** O último aberto: a folha ainda o mostra enquanto desce. */
	let mostrado = $state.raw<DocumentoDoProjeto | null>(null);
	$effect.pre(() => {
		const atual = documento;
		untrack(() => {
			// Mesmo documento num detalhe relido: trocar o objeto recarregaria a prévia.
			if (atual && atual.id !== mostrado?.id) mostrado = atual;
		});
	});
</script>

<FolhaInferior open={documento !== null} titulo={mostrado?.nome ?? ''} {onFechar}>
	{#if mostrado}
		<div class="previa"><PreviaDoDocumento documento={mostrado} /></div>
	{/if}
	{#snippet rodape()}
		{#if mostrado}
			{@const aberto = mostrado}
			<p class="legenda">{legendaDoDocumento(aberto)}</p>
			<div class="acoes">
				{#if aberto.pode_excluir}
					<button type="button" class="acao" onclick={() => onExcluir(aberto)}>Excluir</button>
				{/if}
				<a class="acao" href={aberto.url} target="_blank" rel="noopener">Abrir em nova aba</a>
				<a class="acao principal" href={urlDeBaixar(aberto)} download={aberto.nome}>Baixar</a>
			</div>
		{/if}
	{/snippet}
</FolhaInferior>

<style>
	.previa {
		--previa-altura: 52svh;
		--previa-letra: 15px;
		--previa-folga: 0;
		--previa-papel: transparent;
		color: var(--ds-color-neutral-600);
		font-size: 17px;
		line-height: 22px;
	}
	.previa :global(pre) {
		color: var(--ds-color-neutral-900);
	}
	.legenda {
		margin: 0 0 8px;
		color: var(--ds-color-neutral-600);
		font-size: 15px;
		line-height: 20px;
	}
	.acoes {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.acao {
		flex: 1 1 auto;
		height: 46px;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0 10px;
		border: 0;
		border-radius: 12px;
		background: var(--ds-color-neutral-100);
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 15px;
		font-weight: 600;
		text-decoration: none;
		white-space: nowrap;
	}
	.acao.principal {
		background: var(--ds-color-primary-600);
		color: var(--ds-color-neutral-0);
	}
	.acao:active {
		opacity: 0.6;
	}
	.acao:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
</style>
