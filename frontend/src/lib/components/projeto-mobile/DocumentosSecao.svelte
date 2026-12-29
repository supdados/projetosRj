<script lang="ts">
	/**
	 * Documentos no Resumo do projeto (celular): os desenhos de 56px numa fileira que rola para o
	 * lado, do mais novo ao mais antigo. Tocar num deles abre a `DocumentoFolha`. "Adicionar" só para
	 * quem edita; sem nenhum documento, a linha "Adicionar documento".
	 *
	 * Enquanto sobe, o documento já aparece, esmaecido e sem abrir.
	 *
	 * Exemplo:
	 *   <DocumentosSecao {documentos} {podeEditar} onAbrir={(id) => abrirDocumento(id)} />
	 */
	import TituloDoGrupo from '$lib/components/mobile/TituloDoGrupo.svelte';
	import ArteDoDocumento from '$lib/documentos/ArteDoDocumento.svelte';
	import { NOME_DO_TIPO, nomeEmDuasLinhas, tipoDe } from '$lib/documentos/arquivos';
	import type { DocumentosDoProjeto } from '$lib/documentos/documentosDoProjeto.svelte';
	import { ACEITA_NO_ANEXO } from '$lib/utils/tarefaMobile';

	interface Props {
		documentos: DocumentosDoProjeto;
		podeEditar: boolean;
		onAbrir: (documentoId: number) => void;
	}

	let { documentos, podeEditar, onAbrir }: Props = $props();

	const TITULO_ID = 'projeto-resumo-documentos';
	const lista = $derived(documentos.lista);

	let fileira = $state<HTMLElement | null>(null);

	function escolher(evento: Event & { currentTarget: HTMLInputElement }): void {
		const campo = evento.currentTarget;
		const arquivos = [...(campo.files ?? [])];
		campo.value = ''; // escolher o mesmo arquivo de novo volta a avisar
		if (arquivos.length === 0) return;
		void documentos.enviar(arquivos);
		if (fileira) fileira.scrollLeft = 0;
	}
</script>

{#snippet campoDeArquivo()}
	<input class="sr-only" type="file" multiple accept={ACEITA_NO_ANEXO} aria-label="Adicionar documento" onchange={escolher} />
{/snippet}

<section class="secao" aria-labelledby={TITULO_ID}>
	<div class="titulo">
		<TituloDoGrupo id={TITULO_ID} rotulo="Documentos" contagem={lista.length || undefined} />
		{#if podeEditar && lista.length > 0}
			<label class="adicionar">Adicionar{@render campoDeArquivo()}</label>
		{/if}
	</div>
	<div class="cartao">
		{#if lista.length > 0}
			<ul class="fileira" bind:this={fileira}>
				{#each lista as documento (documento.id)}
					<li>
						<button
							type="button"
							class="documento"
							class:enviando={documento.enviando}
							aria-label={`Abrir ${documento.nome}, ${NOME_DO_TIPO[tipoDe(documento.nome)]}`}
							aria-haspopup="dialog"
							aria-busy={documento.enviando}
							disabled={documento.enviando}
							onclick={() => onAbrir(documento.id)}
						>
							<ArteDoDocumento {documento} />
							<span class="nome">
								{#each nomeEmDuasLinhas(documento.nome) as linha, i (i)}{#if i > 0}<br />{/if}{linha}{/each}
							</span>
						</button>
					</li>
				{/each}
			</ul>
		{:else}
			<label class="primeiro">Adicionar documento{@render campoDeArquivo()}</label>
		{/if}
	</div>
</section>

<style>
	.secao {
		margin-top: 12px;
	}
	.titulo {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 32px;
		margin-bottom: 8px;
	}
	.titulo :global(.titulo-grupo) {
		margin: 0;
	}
	label {
		position: relative;
		display: flex;
		align-items: center;
		color: var(--ds-color-primary-600);
		font-size: 17px;
		line-height: 22px;
		touch-action: manipulation;
	}
	.adicionar {
		min-height: 44px;
		margin: -6px 0;
	}
	.adicionar:active {
		opacity: 0.6;
	}
	.primeiro {
		min-height: 50px;
		padding: 0 16px;
	}
	.primeiro:active {
		background: var(--ds-color-neutral-50);
	}
	label:has(:focus-visible) {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 12px;
	}
	.cartao {
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	.fileira {
		display: flex;
		margin: 0;
		padding: 10px 8px;
		overflow-x: auto;
		list-style: none;
		scrollbar-width: none;
	}
	.fileira::-webkit-scrollbar {
		display: none;
	}
	li {
		flex: none;
		width: 84px;
	}
	.documento {
		--arte: 56px;
		display: block;
		width: 100%;
		padding: 0;
		border: 0;
		background: transparent;
		color: inherit;
		font: inherit;
		text-align: center;
		touch-action: manipulation;
	}
	.documento:active {
		opacity: 0.6;
	}
	.documento.enviando {
		opacity: 0.45;
	}
	.documento:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -1px;
		border-radius: 10px;
	}
	/* Desenho menor que o do computador: a letra da etiqueta cresce dentro dele para continuar legível. */
	.documento :global(svg text) {
		font-family: inherit;
		font-size: 13px;
		transform: translateY(0.7px);
	}
	.nome {
		display: block;
		margin-top: 4px;
		overflow: hidden;
		font-size: 12px;
		line-height: 15px;
		white-space: nowrap;
	}
</style>
