<script lang="ts">
	/**
	 * Índice da administração, só no celular (`AdministracaoMobile`). O desktop já
	 * tem os quatro itens no menu da conta: tela larga vai para Usuários e quem não
	 * é admin vai ao Início, trocando a entrada do histórico.
	 *
	 * Não é `/admin`: esse path responde 404 de propósito
	 * (`tests/routes/test_spa_route_manifest.py`).
	 */
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { base } from '$app/paths';
	import { auth } from '$lib/stores/auth';
	import { telaMobile } from '$lib/stores/telaMobile';
	import AdministracaoMobile from '$lib/components/admin-mobile/AdministracaoMobile.svelte';

	const ehAdmin = $derived($auth.user?.is_admin === true);

	$effect(() => {
		if (ehAdmin && $telaMobile) return;
		const destino = ehAdmin ? '/admin/usuarios' : '/dashboard';
		untrack(() => void goto(`${base}${destino}`, { replaceState: true }));
	});
</script>

<svelte:head>
	<title>ProjetosRJ — Administração</title>
</svelte:head>

{#if ehAdmin && $telaMobile}<AdministracaoMobile />{/if}
