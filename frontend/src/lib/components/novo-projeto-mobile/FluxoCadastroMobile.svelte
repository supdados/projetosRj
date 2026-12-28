<script lang="ts">
	/**
	 * Moldura do Novo projeto no celular: a mesma folha de página das Novas
	 * etapa/tarefa (véu escuro, folha `--fundo-mobile` de raio 14 quase na altura
	 * toda, que sobe com o teclado), com:
	 *
	 * - barra: "‹ Voltar" à esquerda (quando há passo anterior), o progresso no
	 *   centro ("Passo 1 de 3", "Seção 2 de 4") e "Cancelar"/"Fechar" à direita;
	 * - os segmentos do progresso logo abaixo (os do modal do desktop);
	 * - o título do passo (24, à esquerda), o erro do servidor e o conteúdo, que rola;
	 * - o rodapé, colado acima do teclado: o botão principal largo e, embaixo,
	 *   até duas ações de texto (a da esquerda em cinza, a da direita em azul),
	 *   as mesmas do rodapé do desktop.
	 *
	 * Esc chama `onEsc`; foco preso; a página de trás fica parada.
	 *
	 * Exemplo:
	 *   <FluxoCadastroMobile open chave="passo1" titulo="Nome do projeto"
	 *     progresso={{ feitos: 1, total: 3, rotulo: 'Passo 1 de 3' }}
	 *     fechar={{ rotulo: 'Cancelar', aoTocar: pedirFechar }} onEsc={pedirFechar}
	 *     principal={{ rotulo: 'Continuar', aoTocar: avancar }}>…campos…</FluxoCadastroMobile>
	 */
	import type { Snippet } from 'svelte';
	import { fade, fly } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import { focusTrap } from '$lib/actions/focusTrap';
	import { acimaDoTeclado } from '$lib/actions/acimaDoTeclado';
	import { dialogoMobile } from '$lib/actions/dialogoMobile';

	interface AcaoDeTexto {
		rotulo: string;
		aoTocar: () => void;
	}

	interface Props {
		open: boolean;
		/** Muda a cada passo/seção: o conteúdo troca com um esmaecer curto e volta ao topo. */
		chave: string;
		titulo?: string;
		progresso?: { feitos: number; total: number; rotulo: string } | null;
		onVoltar?: (() => void) | null;
		fechar: AcaoDeTexto;
		onEsc: () => void;
		principal: AcaoDeTexto & { ocupado?: boolean; rotuloOcupado?: string };
		/** Texto à esquerda, abaixo do botão (ex.: "Criar novo projeto"). */
		esquerda?: AcaoDeTexto | null;
		/** Texto à direita, abaixo do botão (ex.: "Ver o projeto"). */
		direita?: AcaoDeTexto | null;
		erro?: string | null;
		/** Algo por cima (confirmação): a folha fica inerte. */
		inerte?: boolean;
		children: Snippet;
	}

	let {
		open,
		chave,
		titulo,
		progresso = null,
		onVoltar = null,
		fechar,
		onEsc,
		principal,
		esquerda = null,
		direita = null,
		erro = null,
		inerte = false,
		children
	}: Props = $props();

	const tituloId = $props.id();
	let erroEl = $state<HTMLParagraphElement | null>(null);
	/** Tempo do teclado subir antes de rolar o campo para a vista. */
	const ESPERA_DO_TECLADO_MS = 320;

	const duracao = (ms: number): number => (prefersReducedMotion.current ? 0 : ms);
	const ocupado = $derived(principal.ocupado === true);

	// O erro fica no alto do conteúdo: com a seção rolada, ele apareceria fora da vista.
	$effect(() => {
		if (erro) erroEl?.scrollIntoView({ block: 'center' });
	});

	/** Campo focado vai para o meio da parte visível (o teclado encolhe a folha). */
	function aoFocarCampo(evento: FocusEvent): void {
		const campo = evento.target as HTMLElement;
		if (!campo.matches('input, textarea')) return;
		setTimeout(() => campo.scrollIntoView({ block: 'center', behavior: 'smooth' }), ESPERA_DO_TECLADO_MS);
	}
</script>

{#if open}
	<div class="veu" role="presentation" transition:fade={{ duration: duracao(200) }}>
		<span class="atras" aria-hidden="true"></span>
		<!-- Entra só esmaecendo: o passo 1 foca o nome ao abrir, e o Safari do
		     iOS rolaria a página atrás de um campo que ainda desliza de fora da tela. -->
		<div
			class="folha"
			role="dialog"
			aria-modal="true"
			aria-labelledby={tituloId}
			tabindex="-1"
			inert={inerte}
			use:focusTrap
			use:dialogoMobile={{ aoEsc: onEsc }}
			use:acimaDoTeclado
			in:fade={{ duration: duracao(200) }}
			out:fly={{ y: '100%', duration: duracao(300), easing: cubicOut, opacity: 1 }}
		>
			<header class="barra">
				<div class="lado">
					{#if onVoltar}
						<button type="button" class="texto-barra voltar" onclick={onVoltar} disabled={ocupado}>
							<svg viewBox="0 0 12 20" width="12" height="20" aria-hidden="true"><path d="M10 2 2 10l8 8" /></svg>
							Voltar
						</button>
					{/if}
				</div>
				<p class="progresso-rotulo">{progresso?.rotulo ?? ''}</p>
				<div class="lado direita">
					<button type="button" class="texto-barra" onclick={fechar.aoTocar} disabled={ocupado}>
						{fechar.rotulo}
					</button>
				</div>
			</header>
			{#if progresso}
				<div
					class="segmentos"
					role="progressbar"
					aria-valuemin={0}
					aria-valuemax={progresso.total}
					aria-valuenow={progresso.feitos}
					aria-label={progresso.rotulo}
				>
					{#each Array.from({ length: progresso.total }) as _, indice (indice)}
						<span class="segmento" class:feito={indice < progresso.feitos}></span>
					{/each}
				</div>
			{/if}

			{#key chave}
				<div class="conteudo" onfocusin={aoFocarCampo} in:fade={{ duration: duracao(160) }}>
					{#if titulo}
						<h2 id={tituloId} class="titulo" tabindex="-1">{titulo}</h2>
					{:else}
						<h2 id={tituloId} class="sr-only">{progresso?.rotulo ?? 'Novo projeto'}</h2>
					{/if}
					{#if erro}<p bind:this={erroEl} class="erro" role="alert">{erro}</p>{/if}
					{@render children()}
				</div>
			{/key}

			<footer class="rodape">
				<button
					type="button"
					class="principal"
					disabled={ocupado}
					aria-busy={ocupado}
					onclick={principal.aoTocar}
				>
					{ocupado && principal.rotuloOcupado ? principal.rotuloOcupado : principal.rotulo}
				</button>
				{#if esquerda || direita}
					<div class="textos">
						{#if esquerda}
							<button type="button" class="texto-rodape" onclick={esquerda.aoTocar} disabled={ocupado}>
								{esquerda.rotulo}
							</button>
						{:else}
							<span></span>
						{/if}
						{#if direita}
							<button type="button" class="texto-rodape azul" onclick={direita.aoTocar} disabled={ocupado}>
								{direita.rotulo}
							</button>
						{/if}
					</div>
				{/if}
			</footer>
		</div>
	</div>
{/if}

<style>
	.veu {
		position: fixed;
		inset: 0;
		z-index: 1050;
		background: rgb(0 0 0 / 0.55);
	}
	/* A tela de trás "recuada" aparecendo acima da folha, como no iOS. */
	.atras {
		position: absolute;
		top: max(2px, env(safe-area-inset-top));
		left: 16px;
		right: 16px;
		max-width: 448px;
		height: 24px;
		margin: 0 auto;
		border-radius: 14px 14px 0 0;
		background: rgb(255 255 255 / 0.35);
	}
	.folha {
		position: absolute;
		top: max(12px, calc(env(safe-area-inset-top) + 10px));
		bottom: var(--teclado, 0px);
		left: 0;
		right: 0;
		max-width: 480px;
		margin: 0 auto;
		display: flex;
		flex-direction: column;
		border-radius: 14px 14px 0 0;
		background: var(--fundo-mobile);
		color: var(--ds-color-neutral-900);
		overscroll-behavior: contain;
	}
	.folha:focus {
		outline: none;
	}
	.barra {
		flex: none;
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		gap: 8px;
		padding: 6px 20px 4px;
	}
	.lado {
		display: flex;
		min-width: 0;
	}
	.lado.direita {
		justify-content: flex-end;
	}
	.texto-barra {
		min-height: 44px;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--ds-color-primary-600);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
		white-space: nowrap;
	}
	.voltar {
		margin-left: -2px;
	}
	.voltar path {
		fill: none;
		stroke: currentColor;
		stroke-width: 2.2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.texto-barra:disabled {
		opacity: 0.5;
	}
	.texto-barra:active {
		opacity: 0.6;
	}
	.progresso-rotulo {
		margin: 0;
		font-size: 15px;
		line-height: 20px;
		font-weight: 600;
		color: var(--ds-color-neutral-600);
		white-space: nowrap;
	}
	.segmentos {
		flex: none;
		display: flex;
		gap: 4px;
		padding: 4px 20px 0;
	}
	.segmento {
		flex: 1;
		height: 3px;
		border-radius: 2px;
		background: var(--ds-color-neutral-200);
	}
	.segmento.feito {
		background: var(--ds-color-primary-600);
	}
	.conteudo {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 20px 20px 24px;
	}
	/* O 1º campo (`CampoDoCadastro`) já traz 24 de respiro acima. */
	.titulo {
		margin: 0;
		font-size: 24px;
		line-height: 30px;
		font-weight: 700;
		letter-spacing: -0.01em;
	}
	.titulo:focus {
		outline: none;
	}
	.erro {
		margin: 16px 0 0;
		padding: 12px 16px;
		border-radius: 12px;
		background: var(--ds-color-danger-50);
		color: var(--ds-color-danger-700);
		font-size: 15px;
		line-height: 20px;
	}
	.rodape {
		flex: none;
		padding: 8px 20px max(12px, calc(env(safe-area-inset-bottom) - var(--teclado, 0px)));
		background: var(--fundo-mobile);
	}
	.principal {
		width: 100%;
		height: 50px;
		border: 0;
		border-radius: 25px;
		background: var(--ds-color-primary-600);
		color: var(--ds-color-neutral-0);
		font: inherit;
		font-size: 17px;
		font-weight: 600;
	}
	.principal:active {
		background: var(--ds-color-primary-700);
	}
	.principal:disabled {
		opacity: 0.6;
	}
	.textos {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		margin-top: 2px;
	}
	.texto-rodape {
		min-height: 44px;
		padding: 0 4px;
		border: 0;
		background: transparent;
		color: var(--ds-color-neutral-600);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
	}
	.texto-rodape.azul {
		color: var(--ds-color-primary-600);
		font-weight: 600;
	}
	.texto-rodape:disabled {
		opacity: 0.5;
	}
	.texto-rodape:active {
		opacity: 0.6;
	}
	.texto-barra:focus-visible,
	.texto-rodape:focus-visible,
	.principal:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
		border-radius: 10px;
	}
	.principal:focus-visible {
		border-radius: 25px;
	}
</style>
