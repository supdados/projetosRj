<script lang="ts">
	/**
	 * O conteúdo de um documento aberto no celular: imagem, PDF, vídeo, áudio, texto ou o desenho do
	 * tipo. No computador, quem mostra é o leitor (`leitor/`). A folha que o envolve ajusta por variável:
	 * `--previa-altura`, `--previa-letra`, `--previa-folga` e `--previa-papel` (texto).
	 */
	import ArteDoDocumento from './ArteDoDocumento.svelte';
	import { abreComoTexto, textoDaResposta, tipoDe } from './arquivos';
	import type { DocumentoDoProjeto } from './tipos';

	interface Props {
		documento: DocumentoDoProjeto;
	}

	let { documento }: Props = $props();

	const LIMITE_DO_TEXTO = 200_000;
	const tipo = $derived(tipoDe(documento.nome));

	let texto = $state<string | null>(null);
	/** O endereço que o navegador não conseguiu abrir: o desenho entra no lugar. */
	let falhou = $state<string | null>(null);

	$effect(() => {
		const { url, nome } = documento;
		texto = null;
		if (!abreComoTexto(nome)) return;
		const pedido = new AbortController();
		fetch(url, { credentials: 'include', signal: pedido.signal })
			.then(async (resposta) => {
				if (!resposta.ok) throw new Error(`Documento respondeu ${resposta.status}; esperado 200.`);
				texto = (await textoDaResposta(resposta)).slice(0, LIMITE_DO_TEXTO);
			})
			.catch(() => {
				if (!pedido.signal.aborted) falhou = url;
			});
		return () => pedido.abort();
	});
</script>

<div class="previa">
	{#if falhou === documento.url}
		{@render semPrevia()}
	{:else if tipo === 'imagem'}
		<img src={documento.url} alt={documento.nome} onerror={() => (falhou = documento.url)} />
	{:else if tipo === 'pdf'}
		<iframe src={documento.url} title={documento.nome}></iframe>
	{:else if tipo === 'video'}
		<!-- svelte-ignore a11y_media_has_caption -->
		<video src={documento.url} controls></video>
	{:else if tipo === 'audio'}
		<ArteDoDocumento {documento} />
		<audio src={documento.url} controls></audio>
	{:else if abreComoTexto(documento.nome)}
		{#if texto !== null}<pre>{texto}</pre>{/if}
	{:else}
		{@render semPrevia()}
	{/if}
</div>

{#snippet semPrevia()}
	<ArteDoDocumento {documento} />
	<p>Preview não disponível para este tipo de arquivo.</p>
{/snippet}

<style>
	.previa {
		--arte: 120px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 14px;
		height: var(--previa-altura, min(56vh, 520px));
		padding: 16px;
		overflow: auto;
		background: var(--ds-color-neutral-50);
	}
	img,
	video {
		max-width: 100%;
		max-height: 100%;
		object-fit: contain;
		border-radius: 4px;
	}
	audio {
		width: 100%;
	}
	iframe {
		width: 100%;
		height: 100%;
		border: 0;
		background: var(--ds-color-neutral-0);
	}
	pre {
		align-self: stretch;
		flex: 1;
		margin: 0;
		padding: var(--previa-folga, 16px);
		overflow: auto;
		background: var(--previa-papel, var(--ds-color-neutral-0));
		font-family: ui-monospace, Menlo, Consolas, monospace;
		font-size: var(--previa-letra, 13px);
		white-space: pre-wrap;
	}
	p {
		margin: 0;
		text-align: center;
	}
</style>
