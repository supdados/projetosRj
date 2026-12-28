<script lang="ts">
	/**
	 * Ícone 3D de uma coleção na cor dela (`static/img/colecoes`), no
	 * celular e no computador. Decorativo: o nome acessível vive ao lado.
	 *
	 * Exemplo:
	 *   <ColecaoIcone3d icone={colecao.icone} cor={colecao.cor} size={40} />
	 */
	import { imagemDoIcone } from '$lib/icons/collectionIdentity';
	import type { CollectionColorId, CollectionIconId } from '$lib/types/collections';

	interface Props {
		icone: CollectionIconId;
		cor: CollectionColorId;
		/** Lado em px: até 64 usa a imagem de 192; acima, a de 384 (nítida em tela 3x). */
		size: number;
		/**
		 * Marca-d'água: a imagem de 192 em qualquer tamanho, o mesmo arquivo do ícone
		 * ao lado (apagada, a de 384 seria um download a mais sem diferença à vista).
		 */
		marcaDagua?: boolean;
		class?: string;
	}

	const MAIOR_LADO_DA_PEQUENA = 64;

	let { icone, cor, size, marcaDagua = false, class: classe = '' }: Props = $props();
</script>

<img
	src={imagemDoIcone(icone, cor, !marcaDagua && size > MAIOR_LADO_DA_PEQUENA)}
	width={size}
	height={size}
	class={classe}
	alt=""
	decoding="async"
	draggable="false"
/>
