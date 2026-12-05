<script lang="ts">
	/**
	 * Tela de login do CELULAR (até 767px; a troca é no `+page.svelte`). Desenho
	 * aprovado no redesenho mobile: fundo marinho com grade sutil, logo, a chamada
	 * e um desenho de cronograma em linhas; embaixo, o painel branco com "Acesse
	 * sua conta", o botão Gov.br (ação principal) e "Entrar com usuário e senha"
	 * discreto, que abre a folha do formulário (`LoginMobileSheet`). Sem a
	 * assinatura PRODERJ/Governo no celular (pedido do usuário).
	 *
	 * O QUE aparece vem de `resolveLoginMobile` (testado à parte): Gov.br
	 * desligado tira o botão Gov.br e promove "usuário e senha" a botão
	 * principal; `local=1` (volta de erro do POST) e Gov.br desligado abrem a
	 * folha sozinhos. Na volta de erro, o aviso do servidor aparece DENTRO da
	 * folha — e o toast igual, que o layout raiz entrega, é dispensado.
	 *
	 * Altura: a tela ocupa a altura VISÍVEL do aparelho (`use:alturaDaTela`; o
	 * `100svh` sozinho passava da tela no app instalado) e a sobra fica na parte
	 * azul, em volta da chamada. Se o conteúdo não couber (iPhone pequeno),
	 * a página rola até o fim do painel, sem espaço extra. Enquanto montada,
	 * `html.lpm-tela` tira o rebote do iOS e pinta o body de azul (é dele que o
	 * iOS tira a cor da barra de status); `html.lpm-com-folha` trava a rolagem
	 * com a folha aberta.
	 *
	 * Exemplo:
	 *   <LoginMobile {next} {localAberto} {status} govbrHabilitado={contexto?.govbr_habilitado ?? null} />
	 */
	import { alturaDaTela } from '$lib/actions/alturaDaTela';
	import { flash } from '$lib/stores/flash';
	import type { LoginContextoStatus } from '$lib/utils/loginActions';
	import { folhaEstaAberta, resolveLoginMobile, type EscolhaFolha } from '$lib/utils/loginMobile';
	import { hasBlockingServerFlash, readServerFlashes, type ServerFlash } from '$lib/utils/serverFlashes';
	import GovBrLoginButton from './GovBrLoginButton.svelte';
	import LoginMobileSheet from './LoginMobileSheet.svelte';

	interface Props {
		/** Destino depois do login (Gov.br e formulário o repassam ao servidor). */
		next: string;
		/** `?local=1`: volta de erro do POST; a folha já abre. */
		localAberto: boolean;
		status: LoginContextoStatus;
		/** `null` enquanto o contexto não chegou (ou se falhou). */
		govbrHabilitado: boolean | null;
	}

	let { next, localAberto, status, govbrHabilitado }: Props = $props();

	const view = $derived(resolveLoginMobile({ status, govbrHabilitado, localAberto }));

	let escolha = $state<EscolhaFolha>(null);
	let abertaPeloToque = $state(false);
	let gatilho = $state<HTMLButtonElement | null>(null);
	const folhaAberta = $derived(folhaEstaAberta(escolha, view.folhaAutomatica));

	// Lido uma vez (a meta é desta carga de página). Só o último aviso que pede
	// atenção vai para a folha; info/sucesso seguem como toast.
	const ultimoAvisoBloqueante: ServerFlash | null =
		readServerFlashes()
			.filter((item) => hasBlockingServerFlash([item]))
			.at(-1) ?? null;
	const avisoDaFolha = $derived(localAberto ? ultimoAvisoBloqueante : null);

	// O layout raiz entrega os mesmos avisos ao store de toasts DEPOIS desta
	// montagem; o que já está na folha não se repete no canto da tela.
	let toastDispensado = false;
	$effect(() => {
		const alvo = avisoDaFolha;
		if (toastDispensado || !alvo) return;
		const repetido = $flash.find(
			(item) => item.message === alvo.message && item.category === alvo.category
		);
		if (!repetido) return;
		toastDispensado = true;
		flash.dismiss(repetido.id);
	});

	$effect(() => {
		const raiz = document.documentElement;
		raiz.classList.add('lpm-tela');
		return () => raiz.classList.remove('lpm-tela');
	});

	$effect(() => {
		const raiz = document.documentElement;
		raiz.classList.toggle('lpm-com-folha', folhaAberta);
		return () => raiz.classList.remove('lpm-com-folha');
	});

	function abrirFolha(): void {
		abertaPeloToque = true;
		escolha = 'aberta';
	}

	function fecharFolha(): void {
		escolha = 'fechada';
	}

	// A folha que nasceu aberta não tem a quem devolver o foco: vai para o
	// acesso por usuário e senha (o leitor de tela não fica perdido no <body>).
	function aoSairFolha(): void {
		const ativo = document.activeElement;
		if (ativo === null || ativo === document.body) gatilho?.focus();
	}
</script>

<div class="lpm-raiz" use:alturaDaTela>
	<div class="lpm-grade" aria-hidden="true"></div>

	<main class="lpm-main">
		<div class="lpm-topo">
			<!-- Não há versão branca do logo em static/img/brand: o recorte do
			     logo-blue.png (caixa da marca: x 507–3754, y 394–926) em branco. -->
			<svg class="lpm-logo" viewBox="507 394 3248 533" role="img" aria-label="ProjetosRJ">
				<image href="/static/img/brand/logo-blue.png?v=20260304h" width="4262" height="1268" />
			</svg>

			<div class="lpm-chamada">
				<h1 class="lpm-frase">
					Gerencie seus <span class="lpm-destaque">projetos digitais</span> do Estado do Rio de
					Janeiro.
				</h1>
				<svg class="lpm-arte" viewBox="0 0 342 150" aria-hidden="true">
					<path class="lpm-arte-guia" d="M0 0V150M86 0V150M172 0V150M258 0V150M342 0V150" />
					<rect class="lpm-arte-barra" x="6" y="10" width="118" height="14" rx="7" />
					<path class="lpm-arte-linha" d="M124 17h14v30h10" />
					<rect class="lpm-arte-linha" x="148" y="40" width="132" height="14" rx="7" />
					<rect class="lpm-arte-barra-clara" x="64" y="70" width="96" height="14" rx="7" />
					<rect class="lpm-arte-linha" x="186" y="100" width="118" height="14" rx="7" />
					<path class="lpm-arte-linha" d="M160 77h12v30h14" />
					<path class="lpm-arte-barra" d="M322 126l8 8-8 8-8-8z" />
				</svg>
			</div>
		</div>

		<section class="lpm-painel" aria-labelledby="lpm-painel-titulo">
			<h2 id="lpm-painel-titulo" class="lpm-painel-titulo">Acesse sua conta</h2>

			{#if view.govbr === 'visivel'}
				<div class="lpm-govbr"><GovBrLoginButton {next} variante="celular" /></div>
			{:else if view.govbr === 'reservado'}
				<div class="lpm-govbr lpm-reserva-govbr" aria-hidden="true"></div>
			{/if}

			{#if view.acessoLocal === 'link'}
				<button
					bind:this={gatilho}
					type="button"
					class="lpm-link"
					aria-haspopup="dialog"
					onclick={abrirFolha}
				>
					Entrar com usuário e senha
				</button>
			{:else if view.acessoLocal === 'botao'}
				<button
					bind:this={gatilho}
					type="button"
					class="lpm-principal"
					aria-haspopup="dialog"
					onclick={abrirFolha}
				>
					Entrar com usuário e senha
				</button>
			{:else}
				<div class="lpm-link lpm-reserva-link" aria-hidden="true"></div>
			{/if}

		</section>
	</main>

	{#if folhaAberta}
		<LoginMobileSheet
			{next}
			aviso={avisoDaFolha}
			animarEntrada={abertaPeloToque}
			onFechar={fecharFolha}
			onSaiu={aoSairFolha}
		/>
	{/if}
</div>

<style>
	/* Enquanto a tela do celular está montada: sem rebote do iOS. O fundo do body
	   é o azul da tela: é dele que o iOS tira a cor da área da barra de status
	   (com branco, o topo ficava embaçado). O painel branco já vai até o fim. */
	:global(html.lpm-tela),
	:global(html.lpm-tela body) {
		overscroll-behavior: none;
	}

	:global(html.lpm-tela body) {
		background: var(--ds-color-primary-700);
	}

	/* Folha aberta: a página de trás não rola. */
	:global(html.lpm-com-folha),
	:global(html.lpm-com-folha body) {
		overflow: hidden;
	}

	/* `--lpm-lateral`: laterais de 24px; em tela mais larga (tablet pequeno) o
	   conteúdo para em 432px e centraliza (a folha usa o mesmo recuo). */
	.lpm-raiz {
		--lpm-lateral: max(24px, calc((100% - 432px) / 2));
		position: relative;
		display: flex;
		flex-direction: column;
		min-height: 100vh;
		min-height: var(--altura-tela, 100svh);
		overflow-x: clip;
		background: var(--ds-color-primary-700);
		color: var(--ds-color-text-primary);
		-webkit-tap-highlight-color: transparent;
	}

	/* Grade de linhas brancas a 7% que some para baixo. Começa (em fade) abaixo da
	   faixa que o iOS desfoca sob a barra de status no app instalado (~50pt): ali
	   fica só o azul liso, onde o desfoque não aparece. */
	.lpm-grade {
		position: absolute;
		inset: calc(env(safe-area-inset-top) + 24px) 0 auto;
		height: 580px;
		background-image:
			linear-gradient(color-mix(in srgb, var(--ds-color-neutral-0) 7%, transparent) 1px, transparent 1px),
			linear-gradient(90deg, color-mix(in srgb, var(--ds-color-neutral-0) 7%, transparent) 1px, transparent 1px);
		background-size: 26px 26px;
		-webkit-mask-image: linear-gradient(transparent, #000 56px, #000 30%, transparent 92%);
		mask-image: linear-gradient(transparent, #000 56px, #000 30%, transparent 92%);
	}

	.lpm-main {
		position: relative;
		display: flex;
		flex: 1 0 auto;
		flex-direction: column;
	}

	/* A parte azul cresce com a sobra da tela; a chamada fica centrada nela. O logo
	   desce para fora da faixa que o iOS desfoca sob a barra de status (~50pt). */
	.lpm-topo {
		display: flex;
		flex: 1 0 auto;
		flex-direction: column;
		padding: calc(env(safe-area-inset-top) + clamp(28px, 7svh, 64px)) var(--lpm-lateral) 0;
	}

	.lpm-logo {
		display: block;
		flex: none;
		width: 188px;
		height: 31px;
		/* logo-blue.png → branco (a marca é de uma cor só). */
		filter: brightness(0) invert(1);
	}

	.lpm-chamada {
		display: flex;
		flex: 1 1 auto;
		flex-direction: column;
		justify-content: center;
		gap: clamp(28px, 5svh, 44px);
		padding: clamp(20px, 4svh, 40px) 0;
	}

	/* 31px do desenho a partir de 400px de largura; abaixo, acompanha a tela para
	   a frase seguir em 3 linhas (em 4 ela empurra o painel para fora no 375×667). */
	.lpm-frase {
		margin: 0;
		font-size: min(31px, 7.75vw);
		line-height: 1.13;
		font-weight: 800;
		letter-spacing: -0.015em;
		color: var(--ds-color-neutral-0);
		text-wrap: balance;
	}

	.lpm-destaque {
		color: var(--ds-color-primary-300);
	}

	.lpm-arte {
		display: block;
		width: 100%;
		height: auto;
	}

	.lpm-arte-guia {
		fill: none;
		stroke: color-mix(in srgb, var(--ds-color-neutral-0) 20%, transparent);
		stroke-width: 1;
		stroke-dasharray: 3 5;
	}

	.lpm-arte-linha {
		fill: none;
		stroke: color-mix(in srgb, var(--ds-color-neutral-0) 34%, transparent);
		stroke-width: 1.3;
	}

	.lpm-arte-barra {
		fill: color-mix(in srgb, var(--ds-color-primary-300) 55%, transparent);
	}

	.lpm-arte-barra-clara {
		fill: color-mix(in srgb, var(--ds-color-primary-300) 28%, transparent);
	}

	.lpm-painel {
		display: flex;
		flex: none;
		flex-direction: column;
		align-items: center;
		padding: 32px var(--lpm-lateral) calc(20px + env(safe-area-inset-bottom));
		border-radius: 28px 28px 0 0;
		background: var(--ds-color-surface-base);
		text-align: center;
	}

	.lpm-painel-titulo {
		margin: 0;
		font-size: 22px;
		line-height: 1.2;
		font-weight: 800;
		letter-spacing: -0.01em;
		color: var(--ds-color-text-primary);
	}

	.lpm-govbr {
		width: 100%;
		margin-top: 24px;
	}

	.lpm-reserva-govbr {
		height: 56px;
	}

	.lpm-link {
		height: 44px;
		margin-top: 8px;
		padding: 0 12px;
		border: 0;
		border-radius: 10px;
		background: transparent;
		color: var(--ds-color-text-label);
		font-size: 15px;
		font-weight: 600;
		text-decoration: underline;
		text-underline-offset: 3px;
		cursor: pointer;
	}

	.lpm-link:active {
		color: var(--ds-color-text-primary);
	}

	.lpm-reserva-link {
		width: 1px;
	}

	/* Sem Gov.br, usuário e senha é a única porta: botão principal. */
	.lpm-principal {
		width: 100%;
		height: 56px;
		margin-top: 24px;
		border: 0;
		border-radius: 12px;
		background: var(--ds-color-fill-brand);
		color: var(--ds-color-fill-brand-fg);
		font-size: 17px;
		font-weight: 700;
		cursor: pointer;
	}

	.lpm-principal:active {
		background: var(--ds-color-fill-brand-hover);
	}

	.lpm-link:focus-visible,
	.lpm-principal:focus-visible {
		outline: 2px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}

</style>
