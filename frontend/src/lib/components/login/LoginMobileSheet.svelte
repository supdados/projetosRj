<script lang="ts">
	/**
	 * Folha "Usuário e senha" da tela de login do celular (bottom sheet): véu
	 * escurecido, alça, título, Fechar, o aviso de erro e o `LocalLoginForm` na
	 * variante `folha` (o mesmo formulário e o mesmo contrato com o Flask).
	 *
	 * Fecha pelo X, tocando no véu, com Esc e arrastando a alça para baixo. É um
	 * diálogo modal: prende o Tab (`focusTrap`), devolve o foco a quem a abriu e
	 * põe o foco no usuário ao abrir — com o aviso do servidor ligado ao campo
	 * (`aria-describedby`), o leitor de tela lê o erro junto.
	 *
	 * O aviso mostrado é o do servidor (volta de erro do POST, `local=1`) até o
	 * usuário tentar enviar com campo vazio; aí o de campos vazios toma o lugar.
	 *
	 * Exemplo:
	 *   {#if aberta}
	 *     <LoginMobileSheet {next} aviso={avisoDoServidor} animarEntrada onFechar={fechar} />
	 *   {/if}
	 */
	import { onMount } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { cubicOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import { fade, type TransitionConfig } from 'svelte/transition';
	import FeedbackIcon from '$lib/components/FeedbackIcon.svelte';
	import { acimaDoTeclado } from '$lib/actions/acimaDoTeclado';
	import { focusTrap } from '$lib/actions/focusTrap';
	import type { ServerFlash } from '$lib/utils/serverFlashes';
	import LocalLoginForm from './LocalLoginForm.svelte';

	interface Props {
		/** Destino depois do login (campo oculto do formulário). */
		next: string;
		/** Aviso do servidor a mostrar na folha (warning/danger), ou `null`. */
		aviso: ServerFlash | null;
		/** Desliza ao abrir (aberta pelo toque); a que nasce aberta aparece parada. */
		animarEntrada: boolean;
		onFechar: () => void;
		/** A saída terminou (a folha saiu do DOM). */
		onSaiu?: () => void;
	}

	let { next, aviso, animarEntrada, onFechar, onSaiu }: Props = $props();

	const ERRO_ID = 'lpm-erro';
	const ENTRADA_MS = 280;
	const SAIDA_MS = 220;
	/** Arrasto (px) a partir do qual soltar a alça fecha a folha. */
	const ARRASTO_FECHA_PX = 96;
	/** Velocidade (px/ms) de um "peteleco" que fecha mesmo com arrasto curto. */
	const PETELECO_PX_MS = 0.5;

	let formulario = $state<ReturnType<typeof LocalLoginForm> | null>(null);
	let avisoLocal = $state<ServerFlash | null>(null);
	const avisoVisivel = $derived(avisoLocal ?? aviso);

	let arrasto = $state(0);
	let arrastando = $state(false);
	let inicioArrasto = { y: 0, t: 0 };

	const duracao = (ms: number): number => (prefersReducedMotion.current ? 0 : ms);

	/** Desliza do fundo (`desde` px já arrastados) até o lugar, ou de volta. */
	function deslizar(node: HTMLElement, opcoes: { ms: number; desde: number }): TransitionConfig {
		const altura = node.offsetHeight;
		return {
			duration: duracao(opcoes.ms),
			easing: cubicOut,
			css: (t) => `transform: translateY(${opcoes.desde + (1 - t) * (altura - opcoes.desde)}px)`
		};
	}

	function focarUsuario(): void {
		formulario?.focusUsername();
	}

	// Sem animação, o `introend` pode nem sair (folha montada junto com a tela).
	onMount(() => {
		if (!animarEntrada || prefersReducedMotion.current) focarUsuario();
	});

	// A folha que nasce com a tela (`local=1`) monta DURANTE a navegação inicial
	// do Kit, que ao terminar devolve o foco ao <body> (reset de foco do router)
	// e desfaria o do onMount; o foco é refeito depois dela.
	afterNavigate(() => {
		const ativo = document.activeElement;
		if (!animarEntrada && (ativo === null || ativo === document.body)) focarUsuario();
	});

	function aoTerminarEntrada(): void {
		if (animarEntrada) focarUsuario();
	}

	function aoTeclar(event: KeyboardEvent): void {
		if (event.key !== 'Escape' || event.defaultPrevented) return;
		event.preventDefault();
		onFechar();
	}

	function mostrarCamposVazios(mensagem: string): void {
		avisoLocal = { category: 'warning', message: mensagem };
	}

	function aoTocarAlca(event: PointerEvent): void {
		if ((event.target as Element).closest('button')) return;
		arrastando = true;
		inicioArrasto = { y: event.clientY, t: event.timeStamp };
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
	}

	function aoArrastarAlca(event: PointerEvent): void {
		if (!arrastando) return;
		arrasto = Math.max(0, event.clientY - inicioArrasto.y);
	}

	function aoSoltarAlca(event: PointerEvent): void {
		if (!arrastando) return;
		arrastando = false;
		const velocidade = arrasto / Math.max(1, event.timeStamp - inicioArrasto.t);
		if (arrasto > ARRASTO_FECHA_PX || (arrasto > 24 && velocidade > PETELECO_PX_MS)) {
			onFechar();
			return;
		}
		arrasto = 0;
	}
</script>

<svelte:window onkeydown={aoTeclar} />

<div
	class="lpm-veu"
	role="presentation"
	onclick={onFechar}
	in:fade={{ duration: animarEntrada ? duracao(200) : 0 }}
	out:fade={{ duration: duracao(SAIDA_MS) }}
></div>

<div
	class="lpm-folha"
	class:lpm-folha--solta={!arrastando}
	style:transform={arrasto > 0 ? `translateY(${arrasto}px)` : undefined}
	role="dialog"
	aria-modal="true"
	aria-labelledby="lpm-folha-titulo"
	tabindex="-1"
	use:focusTrap
	use:acimaDoTeclado
	in:deslizar={{ ms: animarEntrada ? ENTRADA_MS : 0, desde: 0 }}
	out:deslizar={{ ms: SAIDA_MS, desde: arrasto }}
	onintroend={aoTerminarEntrada}
	onoutroend={() => onSaiu?.()}
>
	<div
		class="lpm-alca-zona"
		role="presentation"
		onpointerdown={aoTocarAlca}
		onpointermove={aoArrastarAlca}
		onpointerup={aoSoltarAlca}
		onpointercancel={aoSoltarAlca}
	>
		<span class="lpm-alca" aria-hidden="true"></span>
		<div class="lpm-cabecalho">
			<h2 id="lpm-folha-titulo" class="lpm-titulo">Usuário e senha</h2>
			<button type="button" class="lpm-fechar" aria-label="Fechar" onclick={onFechar}>
				<FeedbackIcon id="close" size={20} />
			</button>
		</div>
	</div>

	{#if avisoVisivel}
		<div
			id={ERRO_ID}
			class="lpm-aviso"
			class:lpm-aviso--atencao={avisoVisivel.category === 'warning'}
			role="alert"
		>
			<FeedbackIcon id="alert" size={20} class="mt-px" />
			<span>{avisoVisivel.message}</span>
		</div>
	{/if}

	<LocalLoginForm
		bind:this={formulario}
		{next}
		variante="folha"
		erroId={avisoVisivel ? ERRO_ID : null}
		onCamposVazios={mostrarCamposVazios}
	/>
</div>

<style>
	/* Véu: o marinho mais escuro da régua, não o preto do overlay dos modais —
	   a tela de trás é azul e o véu preto a acinzentaria. */
	.lpm-veu {
		position: fixed;
		inset: 0;
		z-index: 1040;
		background: color-mix(in srgb, var(--ds-color-primary-900) 60%, transparent);
	}

	/* `bottom`/`max-height` seguem o teclado (`use:acimaDoTeclado`); acima da
	   altura visível a folha rola por dentro, sem arrastar a página. Laterais
	   como as da tela (`LoginMobile`): 24px, conteúdo até 432px centralizado. */
	.lpm-folha {
		position: fixed;
		left: 0;
		right: 0;
		bottom: var(--teclado, 0px);
		z-index: 1050;
		box-sizing: border-box;
		max-height: calc(var(--visivel, 100dvh) - 12px);
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 10px max(24px, calc((100% - 432px) / 2)) calc(28px + env(safe-area-inset-bottom));
		border-radius: 28px 28px 0 0;
		background: var(--ds-color-surface-base);
		box-shadow: 0 -12px 40px color-mix(in srgb, var(--ds-color-primary-900) 25%, transparent);
		outline: none;
	}

	/* Fora do arrasto, a volta ao lugar é animada; durante, segue o dedo. */
	.lpm-folha--solta {
		transition: transform 180ms ease-out;
	}

	/* Zona da alça + título: é ela que se arrasta (o navegador não rola aqui). */
	.lpm-alca-zona {
		touch-action: none;
		cursor: grab;
	}

	.lpm-alca {
		display: block;
		width: 40px;
		height: 5px;
		margin: 0 auto;
		border-radius: 3px;
		background: var(--ds-color-neutral-200);
	}

	.lpm-cabecalho {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		margin-top: 14px;
	}

	.lpm-titulo {
		margin: 0;
		font-size: 21px;
		line-height: 1.2;
		font-weight: 800;
		letter-spacing: -0.01em;
		color: var(--ds-color-text-primary);
	}

	.lpm-fechar {
		display: flex;
		flex: none;
		align-items: center;
		justify-content: center;
		width: 44px;
		height: 44px;
		border: 0;
		border-radius: 22px;
		background: var(--ds-color-neutral-100);
		color: var(--ds-color-text-primary);
		cursor: pointer;
	}

	.lpm-fechar:active {
		background: var(--ds-color-neutral-200);
	}

	.lpm-fechar:focus-visible {
		outline: 2px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}

	.lpm-aviso {
		display: flex;
		align-items: flex-start;
		gap: 10px;
		margin-top: 16px;
		padding: 12px 14px;
		border: 1px solid var(--ds-color-danger-200);
		border-radius: 12px;
		background: var(--ds-color-danger-50);
		color: var(--ds-color-danger-600);
		font-size: 15px;
		line-height: 20px;
		font-weight: 600;
	}

	.lpm-aviso--atencao {
		border-color: var(--ds-color-warning-200);
		background: var(--ds-color-warning-50);
		color: var(--ds-color-warning-600);
	}
</style>
