<script lang="ts">
	/**
	 * Tela "Admin > Usuários > Editar", com um desenho por largura. O `{#key}`
	 * recria a ficha quando o `[id]` muda: ir de um usuário a outro pelo voltar e
	 * avançar reaproveita esta página, e sem ele o formulário do anterior ficaria.
	 */
	import { page } from '$app/stores';
	import { telaMobile } from '$lib/stores/telaMobile';
	import EditarUsuarioMobile from '$lib/components/usuarios-mobile/EditarUsuarioMobile.svelte';
	import EditarUsuarioDesktop from './EditarUsuarioDesktop.svelte';

	const userId = $derived(Number($page.params.id));
</script>

<svelte:head>
	<title>ProjetosRJ — Editar Usuário</title>
</svelte:head>

{#key userId}
	{#if $telaMobile}
		<EditarUsuarioMobile {userId} />
	{:else}
		<EditarUsuarioDesktop {userId} />
	{/if}
{/key}
