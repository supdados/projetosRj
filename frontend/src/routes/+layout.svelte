<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import { flash } from '$lib/stores/flash';
	import { deliverServerFlashes, readServerFlashes } from '$lib/utils/serverFlashes';

	let { children } = $props();

	// Entrega os flashes que o servidor gravou no shell (meta `server-flashes`).
	// Fica no onMount da RAIZ porque o do pai roda depois do dos filhos: quando ele
	// dispara, o `<FlashToasts>` do grupo ((app) ou (public)) já montou e trata o
	// toast como nascimento, anunciando-o na região aria-live. Entregar antes da
	// montagem faria o toast ser visto como "já vivo" e o leitor de tela o calaria.
	// Roda uma vez por carga de página: a raiz não remonta em navegação cliente.
	onMount(() => deliverServerFlashes(flash, readServerFlashes()));
</script>

{@render children()}
