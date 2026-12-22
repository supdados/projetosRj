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
		/** Lado em px (a imagem tem 144: até 48 em tela 3x). */
		size: number;
		class?: string;
	}

	let { icone, cor, size, class: classe = '' }: Props = $props();
</script>

<img
	src={imagemDoIcone(icone, cor)}
	width={size}
	height={size}
	class={classe}
	alt=""
	decoding="async"
	draggable="false"
/>
