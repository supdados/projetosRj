<script lang="ts">
	/**
	 * Painel de acesso da tela de login (coluna direita): logo, subtítulo e a área
	 * de ações — botão Gov.br, divisor com o toggle "Entrar com usuário e senha" e
	 * o formulário local. Portado de templates/auth/login.html:196-275 e
	 * static/css/auth/login.css:158-360, 492-525.
	 *
	 * O QUE aparece vem pronto em `view` (`resolveLoginActions`, testado à parte);
	 * aqui ficam só o desenho, a transição de abertura e o foco depois do toggle.
	 * O formulário recolhido fica FORA do DOM (antes era só invisível e seguia
	 * alcançável pelo Tab).
	 *
	 * Exemplo:
	 *   <LoginPanel {next} {view} autofocus={autofoco} onExpandir={() => (expandido = true)} />
	 */
	import { tick } from 'svelte';
	import { cubicOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import { slide } from 'svelte/transition';
	import AppIcon from '$lib/components/AppIcon.svelte';
	import GovBrLoginButton from './GovBrLoginButton.svelte';
	import LocalLoginForm from './LocalLoginForm.svelte';
	import type { LoginActionsView } from '$lib/utils/loginActions';

	interface Props {
		/** Destino depois do login, repassado ao servidor pelo Gov.br e pelo form. */
		next: string;
		view: LoginActionsView;
		/** Autofoco inicial do usuário (fim do carregamento, sem aviso bloqueante). */
		autofocus: boolean;
		/** O usuário clicou em "Entrar com usuário e senha". */
		onExpandir: () => void;
	}

	let { next, view, autofocus, onExpandir }: Props = $props();

	let formulario = $state<ReturnType<typeof LocalLoginForm> | null>(null);
	// Só a abertura pelo toggle desliza e leva o foco; o formulário que já nasce
	// aberto (local=1, Gov.br desligado, falha do contexto) aparece sem animação.
	let abertoPeloToggle = $state(false);

	// Paridade com as transições de max-height do CSS antigo (0,4s divisor / 0,5s form).
	const DIVISOR_MS = 400;
	const FORMULARIO_MS = 450;

	const deslizarFormulario = () => ({
		duration: abertoPeloToggle && !prefersReducedMotion.current ? FORMULARIO_MS : 0,
		easing: cubicOut
	});
	const recolherDivisor = () => ({
		duration: prefersReducedMotion.current ? 0 : DIVISOR_MS,
		easing: cubicOut
	});

	async function abrirFormulario(): Promise<void> {
		abertoPeloToggle = true;
		onExpandir();
		// Sem animação o `introend` sai no mesmo ciclo da montagem; o foco não pode
		// depender dele (nem de transitionend) — vai direto depois do tick.
		if (!prefersReducedMotion.current) return;
		await tick();
		formulario?.focusUsername();
	}

	function aoTerminarAbertura(): void {
		if (abertoPeloToggle) formulario?.focusUsername();
	}
</script>

<div
	class="relative z-10 flex w-full items-center justify-center py-10 min-[960px]:w-[540px] min-[960px]:min-w-[440px] min-[960px]:shrink-0 min-[960px]:py-0 min-[960px]:pb-[140px]"
>
	<!-- Borda irregular que invade a coluna esquerda (só no layout de duas colunas). -->
	<svg
		class="pointer-events-none absolute left-[-78px] top-0 z-[4] hidden h-full w-[156px] min-[960px]:block"
		viewBox="0 0 160 1000"
		preserveAspectRatio="none"
		aria-hidden="true"
	>
		<path
			class="fill-surface"
			d="M160,0 L160,1000 L80,1000
        C85,920 40,860 55,800
        C70,740 30,700 50,640
        C70,580 35,530 55,470
        C75,410 40,360 60,300
        C80,240 45,190 60,130
        C75,70 50,30 80,0 Z"
		/>
	</svg>
	<!-- Fundo do painel: abaixo de 960px cobre a tela inteira. -->
	<div class="absolute inset-0 z-[3] bg-surface min-[960px]:border-l min-[960px]:border-border-subtle"></div>
	<!-- Linha de brilho na emenda das colunas. -->
	<div class="lp-panel-edge absolute left-[-1px] top-0 z-[5] hidden h-full w-[2px] min-[960px]:block"></div>

	<div class="lp-panel-content relative z-10 w-full max-w-[400px] px-6 max-[400px]:px-4 min-[960px]:px-8">
		<div class="-mx-6 mb-3 flex justify-center max-[400px]:-mx-4 min-[960px]:-mx-8">
			<img
				src="/static/img/brand/logo-blue.png?v=20260304h"
				alt="Logo ProjetosRJ"
				width="4262"
				height="1268"
				class="block h-auto w-full max-w-[420px] object-contain dark:[filter:grayscale(1)_brightness(2.8)_contrast(1.05)]"
			/>
		</div>

		<div class="mb-9 text-center">
			<p class="m-0 text-sm text-text-muted">Acesse sua conta para continuar</p>
		</div>

		<!-- Enquanto o contexto carrega sem local=1: vazio, guardando a altura de
		     botão Gov.br + divisor (o caso de produção) para o painel não saltar. -->
		{#if view.reservarAltura}
			<div class="h-[94px]" aria-hidden="true"></div>
		{/if}

		{#if view.govbr === 'visivel'}
			<GovBrLoginButton {next} />
		{:else if view.govbr === 'reservado'}
			<div class="h-[50px]" aria-hidden="true"></div>
		{/if}

		{#if view.divisor}
			<div class="lp-divider flex items-center gap-3 pt-6" out:slide={recolherDivisor()}>
				<button
					type="button"
					class="flex items-center gap-1.5 whitespace-nowrap rounded-md px-1 text-sm font-medium text-text-muted transition-ui duration-fast hover:text-brand focus:outline-none focus-visible:text-brand focus-visible:ring-2 focus-visible:ring-brand"
					aria-expanded="false"
					aria-controls="lpLocalForm"
					onclick={abrirFormulario}
				>
					<AppIcon id="chave" size={14} class="opacity-80" />
					Entrar com usuário e senha
				</button>
			</div>
		{/if}

		{#if view.formulario}
			<div in:slide={deslizarFormulario()} onintroend={aoTerminarAbertura}>
				<LocalLoginForm bind:this={formulario} {next} {autofocus} />
			</div>
		{/if}
	</div>
</div>

<style>
	/* Brilho da emenda: era rgba(0,90,146,…) — o primary antigo; agora o
	   primary-600 da régua em color-mix com transparente. */
	.lp-panel-edge {
		background: linear-gradient(
			to bottom,
			transparent 0%,
			color-mix(in srgb, var(--ds-color-primary-600) 30%, transparent) 20%,
			color-mix(in srgb, var(--ds-color-primary-600) 70%, transparent) 50%,
			color-mix(in srgb, var(--ds-color-primary-600) 30%, transparent) 80%,
			transparent 100%
		);
		opacity: 0.5;
		filter: blur(1px);
	}

	/* Linhas do divisor dos dois lados do toggle. */
	.lp-divider::before,
	.lp-divider::after {
		content: '';
		flex: 1;
		height: 1px;
		background: var(--ds-color-border-base);
	}

	/* O deslocamento lateral da entrada faria a página rolar na horizontal no
	   celular (o conteúdo passa da borda por ~0,9 s); a raiz da tela corta o
	   eixo x com `overflow-x-clip` (ver +page.svelte). */
	.lp-panel-content {
		opacity: 0;
		animation: lp-panel-in 0.9s ease forwards 0.5s;
	}

	@keyframes lp-panel-in {
		from {
			opacity: 0;
			transform: translateX(24px);
		}
		to {
			opacity: 1;
			transform: translateX(0);
		}
	}

	/* Movimento reduzido: painel já no lugar, sem entrada lateral. */
	@media (prefers-reduced-motion: reduce) {
		.lp-panel-content {
			animation: none;
			opacity: 1;
		}
	}
</style>
