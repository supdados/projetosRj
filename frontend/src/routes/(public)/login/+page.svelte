<script lang="ts">
	/**
	 * Tela de login (`/login`). Substitui templates/auth/login.html: o Flask serve
	 * o shell da SPA no GET (`main.login_page`, KEEP-ENDPOINT) e a tela orquestra:
	 *
	 * - URL: `next` (reduzido a caminho da própria origem e só repassado ao
	 *   servidor, que revalida) e `local=1` (abre o formulário na
	 *   hora — é como o servidor volta de um POST com erro, 429 ou CSRF);
	 * - `GET /api/login/contexto` (Gov.br ligado + números do hero), com timeout de
	 *   5 s; na falha, o formulário local fica disponível e os números somem;
	 * - autofoco no usuário ao fim do carregamento, salvo se o servidor mandou um
	 *   aviso warning/danger (o foco ficaria disputando a leitura do aviso).
	 *
	 * O POST continua formulário nativo (`LocalLoginForm`), sem fetch.
	 *
	 * Celular (até 767px de largura, `$telaMobile` — o mesmo corte do Início):
	 * outra tela, `LoginMobile` (formulário numa folha), com o mesmo contexto e a
	 * mesma URL; acima disso, o desktop de sempre. A troca é pela media query (SPA
	 * sem SSR: o valor já é o certo na 1ª renderização) e não por CSS, para não
	 * haver dois formulários com os mesmos `id` no DOM.
	 */
	import { onMount } from 'svelte';
	import { page } from '$app/stores';
	import AppFooter from '$lib/components/AppFooter.svelte';
	import LoginBackdrop from '$lib/components/login/LoginBackdrop.svelte';
	import LoginHero from '$lib/components/login/LoginHero.svelte';
	import LoginMobile from '$lib/components/login/LoginMobile.svelte';
	import LoginPanel from '$lib/components/login/LoginPanel.svelte';
	import { fetchLoginContexto } from '$lib/api/loginContext';
	import type { LoginContexto } from '$lib/types/login';
	import { resolveLoginActions, type LoginContextoStatus } from '$lib/utils/loginActions';
	import { readLoginUrlState } from '$lib/utils/loginParams';
	import { hasBlockingServerFlash, readServerFlashes } from '$lib/utils/serverFlashes';
	import { telaMobile } from '$lib/stores/telaMobile';

	/** Teto de espera do contexto; passou disso, a tela segue como se tivesse falhado. */
	const CONTEXTO_TIMEOUT_MS = 5000;

	const urlState = $derived(readLoginUrlState($page.url));

	// Lido na inicialização (síncrono, antes de qualquer await): a meta é a do
	// shell desta carga de página e não é consumida pela leitura.
	const avisoBloqueante = hasBlockingServerFlash(readServerFlashes());

	let contexto = $state<LoginContexto | null>(null);
	let status = $state<LoginContextoStatus>('carregando');
	let expandido = $state(false);
	let autofoco = $state(false);

	const view = $derived(
		resolveLoginActions({
			status,
			govbrHabilitado: contexto?.govbr_habilitado ?? null,
			localAberto: urlState.localAberto,
			expandido
		})
	);

	/** Busca o contexto com timeout; devolve o cancelador para o desmonte. */
	function carregarContexto(): () => void {
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), CONTEXTO_TIMEOUT_MS);
		let ativo = true;

		fetchLoginContexto(controller.signal)
			.then((dados) => {
				if (!ativo) return;
				contexto = dados;
				status = 'pronto';
			})
			.catch(() => {
				// Erro de rede, 5xx, forma inválida ou timeout: a tela segue usável
				// (botão Gov.br + formulário); não há o que mostrar ao usuário.
				if (ativo) status = 'falhou';
			})
			.finally(() => {
				clearTimeout(timer);
				if (ativo) autofoco = !avisoBloqueante;
			});

		return () => {
			ativo = false;
			clearTimeout(timer);
			controller.abort();
		};
	}

	onMount(carregarContexto);
</script>

<svelte:head>
	<title>Login - ProjetosRJ</title>
</svelte:head>

{#if $telaMobile}
	<LoginMobile
		next={urlState.next}
		localAberto={urlState.localAberto}
		{status}
		govbrHabilitado={contexto?.govbr_habilitado ?? null}
	/>
{:else}
	<!-- `overflow-x-clip`: o body da SPA não corta o eixo x (a tela Jinja cortava),
	     e a entrada lateral do painel faria a página rolar no celular. `clip` (e não
	     `hidden`) não cria contêiner de rolagem nem afeta o eixo y. -->
	<div class="relative flex min-h-[100dvh] flex-col overflow-x-clip bg-canvas text-text-primary">
		<LoginBackdrop />

		<!-- Landmark principal: o hero some abaixo de 960px e o painel com o
		     formulário precisa estar dentro de um `<main>` em qualquer largura. -->
		<main class="relative z-[1] flex flex-1">
			<LoginHero estatisticas={contexto?.estatisticas ?? null} carregando={status === 'carregando'} />
			<LoginPanel
				next={urlState.next}
				{view}
				autofocus={autofoco}
				onExpandir={() => (expandido = true)}
			/>
		</main>

		<!-- Acima do fundo decorativo (fixo, z-0): os motivos da faixa inferior não
		     passam por cima da assinatura. -->
		<div class="relative z-[1]">
			<AppFooter />
		</div>
	</div>
{/if}
