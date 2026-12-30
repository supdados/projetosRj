<script lang="ts">
	/**
	 * O assistente que age na tela do projeto. Não desenha nada aqui: a seta, os balões e o painel moram num elemento próprio (raiz.ts),
	 * por cima de tudo. Só é importado com a meta `assistente` ligada, dentro de um projeto e no computador (AppTopnav).
	 */
	import { onMount } from 'svelte';
	import { iniciar } from './iniciar';
	import { aoTrocarPonte } from './ponte/atual';

	onMount(() => {
		let sair: (() => void) | undefined;
		const largar = aoTrocarPonte((ponte) => {
			sair?.();
			sair = ponte ? iniciar(ponte) : undefined;
		});
		return () => {
			largar();
			sair?.();
		};
	});
</script>
