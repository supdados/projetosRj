<script lang="ts">
	/**
	 * Layout do grupo autenticado.
	 *
	 * - Carrega `/api/me` no boot (store de auth).
	 * - Guard: enquanto carrega, mostra estado de loading; se 401, `client.ts`
	 *   ja navegou top-level para /login (aqui so evitamos renderizar conteudo
	 *   protegido).
	 */
	import { onMount } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { base } from '$app/paths';
	import { page } from '$app/stores';
	import type { Snippet } from 'svelte';
	import { auth, loadCurrentUser } from '$lib/stores/auth';
	import { telaMobile } from '$lib/stores/telaMobile';
	import { usaShellMobile } from '$lib/utils/rotasMobile';
	import ShellMobile from '$lib/components/mobile/ShellMobile.svelte';
	import AppTopnav from '$lib/components/AppTopnav.svelte';
	import AppFooter from '$lib/components/AppFooter.svelte';
	import FlashToasts from '$lib/components/FlashToasts.svelte';
	import ConfirmHost from '$lib/components/ConfirmHost.svelte';
	import NovidadesHost from '$lib/components/novidades/NovidadesHost.svelte';
	import ChatbotWidget from '$lib/components/ChatbotWidget.svelte';

	let { children }: { children: Snippet } = $props();

	// Telas cujo conteudo rola o proprio <main> (sem scroll interno de altura
	// fixa): nelas o rodape vive DENTRO do scroll, no fim da pagina, em vez de
	// ancorado na viewport. As demais (ex.: dashboard, com paineis de scroll
	// interno que preenchem a altura do <main>) mantem o rodape fixo no rodape.
	const SCROLL_FOOTER_ROUTES = new Set([
		'/projetos',
		'/projetos/pendentes',
		'/tarefas',
		'/colecoes',
		'/admin/usuarios',
		'/calendarios'
	]);
	const footerInScroll = $derived(
		SCROLL_FOOTER_ROUTES.has($page.url.pathname) ||
			/^\/(projetos|colecoes)\/\d+$/.test($page.url.pathname)
	);

	// Telas com desenho mobile (Início, Projetos, Detalhe do projeto — lista em
	// utils/rotasMobile.ts), até 767px: sem topnav, sem rodapé e SEM o <main>
	// rolável. A página rola o DOCUMENTO, para o Safari do iPhone mostrar o
	// conteúdo por trás da barra de endereço; cada tela traz o próprio topo e a
	// barra de abas. Fundo, fonte, barra de status e aviso: ShellMobile.
	const shellMobile = $derived($telaMobile && usaShellMobile($page.url.pathname, base));

	// O scroller da pagina agora e o <main> (nao mais a janela), entao a
	// restauracao de scroll do Kit nao se aplica: reposiciona no topo a cada
	// navegacao para nao herdar o scroll da pagina anterior.
	let mainEl = $state<HTMLElement | null>(null);

	onMount(() => {
		void loadCurrentUser();
	});

	afterNavigate(() => {
		mainEl?.scrollTo(0, 0);
	});
</script>

<!-- Guard do conteúdo protegido (carregando / erro / tela), comum aos dois shells. -->
{#snippet appContent()}
	{#if $auth.status === 'authenticated'}
		{@render children()}
	{:else if $auth.status === 'unauthenticated' && $auth.error}
		<div
			role="alert"
			class="rounded-lg border border-danger bg-surface px-5 py-4 text-text-primary"
		>
			{$auth.error}
		</div>
	{:else}
		<div
			class="flex items-center gap-3 text-text-secondary"
			role="status"
			aria-live="polite"
		>
			<span
				class="h-4 w-4 animate-spin rounded-full border-2 border-border-subtle border-t-primary-600"
				aria-hidden="true"
			></span>
			<span>Carregando…</span>
		</div>
	{/if}
{/snippet}

{#if shellMobile}
	<!-- Telas mobile: rolam o documento e trazem o próprio topo e a barra de abas.
	     Ficam os anfitriões globais (toasts, Novidades, confirmação). O assistente
	     virtual fica de fora: o lançador fixo no canto cobriria o botão "+". -->
	<ShellMobile>
		<FlashToasts />
		{#if $auth.status === 'authenticated'}
			{@render children()}
		{:else}
			<div class="px-5 py-6">{@render appContent()}</div>
		{/if}
		<NovidadesHost />
		<ConfirmHost />
	</ShellMobile>
{:else}
<div class="app-shell flex flex-col overflow-hidden bg-canvas text-text-primary">
	<AppTopnav user={$auth.user} />

	<!-- Antes do <main> no DOM: o toast e `fixed`, entao a posicao nao muda, mas o
	     botao de fechar passa a ficar no inicio da ordem de tabulacao — pela ordem
	     antiga (depois do rodape) o teclado nunca o alcancava dentro dos 4s de vida. -->
	<FlashToasts />

	<!-- Sem teto de largura: o conteudo (itens) cresce com a tela. O respiro lateral
	     e um padding responsivo que escala em telas menores e TRAVA em ~7rem a partir
	     do tamanho de notebook -> respiro constante em telas grandes, itens aumentam.
	     overflow-y-auto: a barra de rolagem da pagina vive aqui, comecando logo abaixo
	     do topnav fixo (mesmo padrao do painel Projetos Recentes).
	     relative: e o containing block dos descendentes position:absolute (ex.: inputs
	     sr-only de anexo por linha na lista de tarefas). Sem isso eles se ancoram no
	     <html> e esticam o scrollHeight do documento -> 2a barra rolando pagina vazia. -->
	{#if footerInScroll}
		<!-- Rotas que rolam o proprio <main>: rodape vive DENTRO do scroll, no fim
		     da pagina. flex-1 no wrapper empurra o rodape para o fim da viewport
		     quando o conteudo e curto; com scroll, ele so aparece ao rolar ate o fim. -->
		<main
			bind:this={mainEl}
			class="relative flex w-full min-h-0 flex-1 flex-col overflow-y-auto"
		>
			<div class="mx-auto w-full flex-1 px-[clamp(1.5rem,8vw,7rem)] py-6">
				{@render appContent()}
			</div>
			<AppFooter />
		</main>
	{:else}
		<main
			bind:this={mainEl}
			class="relative mx-auto w-full min-h-0 flex-1 overflow-y-auto px-[clamp(1.5rem,8vw,7rem)] py-6"
		>
			{@render appContent()}
		</main>

		<!-- Rodapé fixo do shell (assinatura SETD): vive ABAIXO do <main> rolável,
		     entao ancora no fim da viewport, sem rolar com o conteudo. -->
		<AppFooter />
	{/if}

	<!-- Anfitrião único de `confirmAction()`: nenhuma tela monta o diálogo. Fica no
	     FIM do shell porque empata em z-index com os modais abertos dentro de
	     <main> (ambos 1050) — no empate quem decide é a ordem no DOM, e o diálogo
	     precisa cobrir o modal que o disparou. -->
	<NovidadesHost />
	<ConfirmHost />

	<!-- Assistente virtual: em TODAS as telas autenticadas, como na v4.5 (o widget
	     vivia no base.html, que toda página estendia). Não renderiza nada quando a
	     integração está desligada. -->
	{#if $auth.status === 'authenticated'}
		<ChatbotWidget />
	{/if}
</div>
{/if}
