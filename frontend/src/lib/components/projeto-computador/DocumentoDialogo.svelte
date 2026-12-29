<script lang="ts">
	/** Um documento aberto: prévia, quem enviou, "Excluir", "Abrir em nova aba" e "Baixar". */
	import { onMount } from 'svelte';
	import { urlDeBaixar } from '$lib/api/projetoConteudo';
	import { legendaDoDocumento } from '$lib/documentos/arquivos';
	import PreviaDoDocumento from '$lib/documentos/PreviaDoDocumento.svelte';
	import type { DocumentoDoProjeto } from '$lib/documentos/tipos';
	import { TRACOS, iconeDeTraco } from '$lib/observacao/comandos';

	interface Props {
		documento: DocumentoDoProjeto;
		onFechar: () => void;
		onExcluir: (documento: DocumentoDoProjeto) => void;
	}

	let { documento, onFechar, onExcluir }: Props = $props();

	let janela = $state<HTMLDialogElement | null>(null);

	onMount(() => janela?.showModal());

	function clicarNoFundo(evento: MouseEvent): void {
		if (evento.target === janela) janela?.close();
	}

	function excluir(): void {
		janela?.close();
		onExcluir(documento);
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={janela} aria-labelledby="documento-aberto" onclose={onFechar} onclick={clicarNoFundo}>
	<header>
		<h2 id="documento-aberto">{documento.nome}</h2>
		<button type="button" class="fechar" aria-label="Fechar" onclick={() => janela?.close()}>
			{@html iconeDeTraco(TRACOS.fechar)}
		</button>
	</header>
	<PreviaDoDocumento {documento} />
	<footer>
		<span>{legendaDoDocumento(documento)}</span>
		{#if documento.pode_excluir}
			<button type="button" class="botao" onclick={excluir}>Excluir</button>
		{/if}
		<a class="botao" href={documento.url} target="_blank" rel="noopener">Abrir em nova aba</a>
		<a class="botao azul" href={urlDeBaixar(documento)} download={documento.nome}>Baixar</a>
	</footer>
</dialog>

<style>
	dialog {
		width: min(860px, 92vw);
		max-height: 90vh;
		margin: auto;
		padding: 0;
		border: 0;
		border-radius: 12px;
		background: var(--ds-color-surface-base);
		box-shadow: 0 24px 64px rgb(28 30 33 / 0.32);
		color: var(--ds-color-text-primary);
		font-size: 14px;
	}
	dialog::backdrop {
		background: rgb(6 7 10 / 0.45);
	}
	header,
	footer {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 14px 18px;
	}
	header {
		border-bottom: 1px solid var(--ds-color-neutral-100);
	}
	footer {
		border-top: 1px solid var(--ds-color-neutral-100);
	}
	h2 {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		font-size: 15px;
		font-weight: 600;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	footer span {
		flex: 1;
		color: var(--ds-color-neutral-600);
		font-size: 13px;
	}
	.fechar {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 28px;
		height: 28px;
		border-radius: 6px;
		color: var(--ds-color-neutral-600);
	}
	.fechar:hover {
		background: var(--ds-color-neutral-100);
		color: var(--ds-color-neutral-900);
	}
	.botao {
		display: inline-flex;
		align-items: center;
		height: 36px;
		padding: 0 12px;
		border: 1px solid var(--ds-color-neutral-200);
		border-radius: 6px;
		background: var(--ds-color-surface-base);
		color: inherit;
		font-weight: 500;
		text-decoration: none;
		white-space: nowrap;
	}
	.botao.azul {
		border-color: var(--ds-color-primary-600);
		background: var(--ds-color-primary-600);
		color: var(--ds-color-neutral-0);
		font-weight: 600;
	}
	button:focus-visible,
	.botao:focus-visible {
		outline: 2px solid var(--ds-color-primary-500);
		outline-offset: 2px;
	}
</style>
