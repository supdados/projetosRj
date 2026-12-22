<script lang="ts">
	/**
	 * Ícone 3D de uma coleção na cor dela (`static/img/colecoes`), usado no
	 * celular. Decorativo: o nome acessível vive ao lado.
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
		class?: string;
	}

	const MAIOR_LADO_DA_PEQUENA = 64;

	let { icone, cor, size, class: classe = '' }: Props = $props();
</script>

<img
	src={imagemDoIcone(icone, cor, size > MAIOR_LADO_DA_PEQUENA)}
	width={size}
	height={size}
	class={classe}
	alt=""
	decoding="async"
	draggable="false"
/>
