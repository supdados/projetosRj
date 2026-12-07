<script lang="ts">
	/**
	 * REDIRECT: o histórico do projeto virou um DRAWER no detalhe
	 * (`ProjectHistoryDrawer`, aberto pelo botão "Ver Histórico" ou pelo
	 * query-param `?historico=1`). Esta rota permanece SÓ para manter os
	 * deep-links antigos vivos — o path segue no matcher de `routes/spa.py`
	 * e na matriz de testes de rotas, então NÃO pode ser removido.
	 *
	 * Celular (até 767px): não redireciona; a rota É a tela de histórico
	 * (`HistoricoMobile`, o conteúdo do drawer como página própria). Se a tela
	 * virar desktop (giro, janela), segue para o drawer como antes.
	 */
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { base } from '$app/paths';
	import { page } from '$app/stores';
	import { telaMobile } from '$lib/stores/telaMobile';
	import HistoricoMobile from '$lib/components/historico-mobile/HistoricoMobile.svelte';

	$effect(() => {
		if ($telaMobile) return;
		untrack(() => {
			void goto(`${base}/projetos/${$page.params.id}?historico=1`, { replaceState: true });
		});
	});
</script>

<svelte:head>
	<title>ProjetosRJ — Histórico do projeto</title>
</svelte:head>

{#if $telaMobile}
	{#key $page.params.id}
		<HistoricoMobile projetoId={Number($page.params.id)} />
	{/key}
{:else}
	<p role="status" aria-live="polite" class="text-text-secondary">Abrindo histórico…</p>
{/if}
