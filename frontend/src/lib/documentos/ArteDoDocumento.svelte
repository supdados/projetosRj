<script lang="ts">
	/**
	 * Desenho de um documento (folha, símbolo e etiqueta), com a miniatura quando é imagem. A dos
	 * outros tipos é uma página inteira: neste tamanho seria só um borrão claro.
	 * O tamanho vem de `--arte` (80px por padrão).
	 */
	import { arte } from './artes';
	import { tipoDe } from './arquivos';
	import type { DocumentoNaTela } from './tipos';

	interface Props {
		documento: DocumentoNaTela;
	}

	let { documento }: Props = $props();

	const tipo = $derived(tipoDe(documento.nome));
	const mini = $derived(tipo === 'imagem' ? documento.url_miniatura : null);
	const desenho = $derived(arte({ nome: documento.nome, tipo, mini }));
</script>

<!-- Desenho fixo por tipo: do nome só entram letras e números da extensão (artes.ts). -->
<span class="arte-do-documento">{@html desenho}</span>

<style>
	.arte-do-documento,
	.arte-do-documento :global(.arte) {
		display: block;
		width: var(--arte, 80px);
		height: var(--arte, 80px);
	}
	.arte-do-documento {
		position: relative;
		flex: none;
		margin: 0 auto;
	}
	.arte-do-documento :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}
</style>
