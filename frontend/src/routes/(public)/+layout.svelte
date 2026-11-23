<script lang="ts">
	/**
	 * Layout do grupo PÚBLICO (hoje só `/login`): páginas para quem ainda não
	 * entrou.
	 *
	 * Fica fora do grupo `(app)` de propósito:
	 * - o `(app)` carrega `/api/me` e, no 401, `client.ts` navega para `/login` —
	 *   na própria tela de login isso seria um loop de reload;
	 * - `scripts/emit-routes-manifest.js` só varre `(app)`, então nada daqui entra
	 *   no `routes.json` do catch-all: o Flask serve o shell nestes paths pela rota
	 *   própria (KEEP-ENDPOINT, ex.: `main.login_page`).
	 *
	 * Sem topnav nem chatbot; só os toasts, para os flashes do servidor (meta
	 * `server-flashes`, entregues pelo layout raiz) e os avisos da própria tela.
	 */
	import type { Snippet } from 'svelte';
	import FlashToasts from '$lib/components/FlashToasts.svelte';

	let { children }: { children: Snippet } = $props();
</script>

<FlashToasts />
{@render children()}
