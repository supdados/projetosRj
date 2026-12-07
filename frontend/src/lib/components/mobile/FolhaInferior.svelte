<script lang="ts">
	/**
	 * Folha que sobe de baixo (bottom sheet) do app mobile: fundo branco, raio 20
	 * no topo, alça 36×5, cabeçalho com "X" (círculo neutral-100) à esquerda,
	 * título centralizado e ação opcional à direita (ex.: "Limpar"). A tela de
	 * trás fica sob um véu preto a 40%.
	 *
	 * Diálogo modal acessível: foco preso (`focusTrap`, que devolve o foco a quem
	 * abriu), Esc fecha, toque no véu fecha, e arrastar a alça/cabeçalho para
	 * baixo fecha. A página por trás não rola enquanto aberta. Fica acima do
	 * teclado (`acimaDoTeclado`) e nunca passa da altura VISÍVEL da tela
	 * (`alturaVisivelDaTela`: o `100svh` passa dela no app instalado).
	 *
	 * Exemplo:
	 *   <FolhaInferior open={aberta} titulo="Filtros" onFechar={fechar}
	 *     acao={{ rotulo: 'Limpar', aoTocar: limpar }}>
	 *     …conteúdo (rola sozinho)…
	 *     {#snippet rodape()}<button class="…">Mostrar 777 projetos</button>{/snippet}
	 *   </FolhaInferior>
	 */
	import type { Snippet } from 'svelte';
	import { fade, fly } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import { focusTrap } from '$lib/actions/focusTrap';
	import { acimaDoTeclado } from '$lib/actions/acimaDoTeclado';
	import { dialogoMobile } from '$lib/actions/dialogoMobile';
	import { alturaVisivelDaTela } from '$lib/actions/encaixeNaAltura';
	import { deslocamentoDaFolha, deveFecharAoSoltar } from '$lib/utils/folhaArrastar';
	import type { AcaoDaFolha } from './tipos';

	interface Props {
		open: boolean;
		titulo: string;
		onFechar: () => void;
		/** Ação à direita do título (ex.: "Limpar"). */
		acao?: AcaoDaFolha;
		/**
		 * Folha com telas (ex.: Compartilhar → Gerenciar acesso): troca o "X" por
		 * "‹", que volta uma tela; `rotulo` é o nome acessível. Esc, véu e
		 * arrastar continuam fechando a folha inteira.
		 */
		voltar?: AcaoDaFolha;
		/** Faixa fixa logo abaixo do cabeçalho, fora da rolagem (ex.: busca). */
		fixoNoTopo?: Snippet;
		/** Faixa fixa no fim, fora da rolagem (ex.: "Mostrar 777 projetos"). */
		rodape?: Snippet;
		/**
		 * Depois que a folha fechou de vez (animação feita, foco devolvido e
		 * rolagem destravada): hora de abrir outro diálogo sem empilhar.
		 */
		aoSumir?: () => void;
		children: Snippet;
	}

	let { open, titulo, onFechar, acao, voltar, fixoNoTopo, rodape, aoSumir, children }: Props =
		$props();

	// O fim da saída do painel (a animação mais longa) vem ANTES de o Svelte
	// desmontar a folha; o `setTimeout` espera a desmontagem (que devolve o foco).
	function aoTerminarDeSair(): void {
		if (aoSumir) setTimeout(aoSumir, 0);
	}

	const tituloId = $props.id();
	let painelEl = $state<HTMLDivElement | null>(null);
	let alturaMaxima = $state(0);
	let arrasto = $state(0);
	let arrastando = $state(false);
	let inicioDoArrasto = { y: 0, t: 0, ultimoY: 0, ultimoT: 0 };

	const duracao = (ms: number): number => (prefersReducedMotion.current ? 0 : ms);

	// A altura visível só é medida ao abrir (folha aberta não muda de largura).
	$effect(() => {
		if (open) alturaMaxima = alturaVisivelDaTela();
	});

	function aoTocarNoVeu(evento: MouseEvent): void {
		if (evento.target === evento.currentTarget) onFechar();
	}

	function comecarArrasto(evento: PointerEvent): void {
		if (!evento.isPrimary || (evento.target as Element).closest('button')) return;
		(evento.currentTarget as HTMLElement).setPointerCapture(evento.pointerId);
		const agora = performance.now();
		inicioDoArrasto = { y: evento.clientY, t: agora, ultimoY: evento.clientY, ultimoT: agora };
		arrastando = true;
	}

	function moverArrasto(evento: PointerEvent): void {
		if (!arrastando) return;
		arrasto = deslocamentoDaFolha(evento.clientY - inicioDoArrasto.y);
		inicioDoArrasto.ultimoY = evento.clientY;
		inicioDoArrasto.ultimoT = performance.now();
	}

	function soltarArrasto(evento: PointerEvent): void {
		if (!arrastando) return;
		arrastando = false;
		const tempo = Math.max(1, performance.now() - inicioDoArrasto.t);
		const velocidade = (evento.clientY - inicioDoArrasto.y) / tempo;
		const altura = painelEl?.getBoundingClientRect().height ?? 0;
		if (deveFecharAoSoltar(arrasto, velocidade, altura)) onFechar();
		else arrasto = 0;
	}
</script>

{#if open}
	<div
		class="veu"
		role="presentation"
		onclick={aoTocarNoVeu}
		transition:fade={{ duration: duracao(180) }}
		onoutroend={() => (arrasto = 0)}
	>
		<div
			bind:this={painelEl}
			class="painel"
			class:arrastando
			role="dialog"
			aria-modal="true"
			aria-labelledby={tituloId}
			tabindex="-1"
			style:--folha-max={alturaMaxima ? `${alturaMaxima}px` : null}
			style:transform={arrasto ? `translateY(${arrasto}px)` : null}
			use:focusTrap
			use:dialogoMobile={{ aoEsc: onFechar }}
			use:acimaDoTeclado
			transition:fly={{ y: '100%', duration: duracao(260), easing: cubicOut, opacity: 1 }}
			onoutroend={aoTerminarDeSair}
		>
			<!-- Arrastar é atalho do toque; teclado e leitor de tela fecham pelo X/Esc. -->
			<div
				class="topo"
				role="presentation"
				onpointerdown={comecarArrasto}
				onpointermove={moverArrasto}
				onpointerup={soltarArrasto}
				onpointercancel={soltarArrasto}
			>
				<span class="alca" aria-hidden="true"></span>
				<div class="cabecalho">
					{#if voltar}
						<button type="button" class="fechar" aria-label={voltar.rotulo} onclick={voltar.aoTocar}>
							<span class="circulo" aria-hidden="true">
								<svg viewBox="0 0 12 12" width="12" height="12">
									<path
										d="M7.75 1.5 3.25 6l4.5 4.5"
										fill="none"
										stroke="currentColor"
										stroke-width="2"
										stroke-linecap="round"
										stroke-linejoin="round"
									/>
								</svg>
							</span>
						</button>
					{:else}
						<button type="button" class="fechar" aria-label="Fechar" onclick={onFechar}>
							<span class="circulo" aria-hidden="true">
								<svg viewBox="0 0 12 12" width="12" height="12">
									<path
										d="M1.5 1.5l9 9M10.5 1.5l-9 9"
										fill="none"
										stroke="currentColor"
										stroke-width="2"
										stroke-linecap="round"
									/>
								</svg>
							</span>
						</button>
					{/if}
					<h2 id={tituloId} class="titulo">{titulo}</h2>
					{#if acao}
						<button
							type="button"
							class="acao"
							disabled={acao.desativada}
							onclick={acao.aoTocar}
						>
							{acao.rotulo}
						</button>
					{/if}
				</div>
			</div>
			{#if fixoNoTopo}
				<div class="fixo">{@render fixoNoTopo()}</div>
			{/if}
			<div class="corpo">{@render children()}</div>
			{#if rodape}
				<div class="rodape">{@render rodape()}</div>
			{/if}
		</div>
	</div>
{/if}

<style>
	/* Acima da barra de abas (30) e do véu do menu de criar (40); empata com os
	   modais do shell e perde para eles pela ordem no DOM (ConfirmHost vem depois). */
	.veu {
		position: fixed;
		inset: 0;
		z-index: 1050;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		background: rgb(0 0 0 / 0.4);
	}
	.painel {
		position: relative;
		width: 100%;
		max-width: 480px;
		/* Altura visível (medida) ou a que sobra acima do teclado, menos o topo. */
		max-height: calc(
			min(var(--folha-max, 100svh), var(--visivel, 100svh)) -
				max(24px, env(safe-area-inset-top) + 12px)
		);
		margin-bottom: var(--teclado, 0px);
		display: flex;
		flex-direction: column;
		padding-bottom: calc(env(safe-area-inset-bottom) + 16px);
		border-radius: 20px 20px 0 0;
		background: var(--ds-color-neutral-0);
		color: var(--ds-color-neutral-900);
		box-shadow: 0 -8px 32px color-mix(in srgb, var(--ds-color-neutral-900) 12%, transparent);
		overscroll-behavior: contain;
		transition: transform 0.22s ease;
	}
	.painel.arrastando {
		transition: none;
	}
	.painel:focus {
		outline: none;
	}
	/* Área de arrasto: alça + cabeçalho. Sem pan do navegador enquanto arrasta. */
	.topo {
		flex: none;
		padding-top: 8px;
		touch-action: none;
		cursor: grab;
	}
	.alca {
		display: block;
		width: 36px;
		height: 5px;
		margin: 0 auto;
		border-radius: 3px;
		background: var(--ds-color-neutral-200);
	}
	.cabecalho {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		gap: 8px;
		min-height: 44px;
		margin-top: 6px;
		padding: 0 20px;
	}
	.fechar {
		justify-self: start;
		width: 44px;
		height: 44px;
		margin-left: -7px;
		display: flex;
		align-items: center;
		justify-content: center;
		border: 0;
		padding: 0;
		background: transparent;
		color: var(--ds-color-neutral-600);
	}
	.circulo {
		width: 30px;
		height: 30px;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 15px;
		background: var(--ds-color-neutral-100);
	}
	.fechar:active .circulo {
		background: var(--ds-color-neutral-200);
	}
	.titulo {
		grid-column: 2;
		min-width: 0;
		max-width: 60vw;
		margin: 0;
		font-size: 17px;
		line-height: 22px;
		font-weight: 600;
		letter-spacing: 0;
		text-align: center;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.acao {
		grid-column: 3;
		justify-self: end;
		min-height: 44px;
		margin-right: -8px;
		padding: 0 8px;
		border: 0;
		background: transparent;
		color: var(--ds-color-primary-600);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
	}
	.acao:disabled {
		color: var(--ds-color-neutral-400);
	}
	.acao:not(:disabled):active {
		opacity: 0.6;
	}
	.fixo {
		flex: none;
		padding: 4px 20px 8px;
	}
	/* Linhas de lista nas folhas recuam 20 (a margem da folha), não 16. */
	.corpo {
		--linha-x: 20px;
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
	}
	.rodape {
		flex: none;
		padding: 12px 20px 0;
	}
	.fechar:focus-visible,
	.acao:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 22px;
	}
	@media (prefers-reduced-motion: reduce) {
		.painel {
			transition: none;
		}
	}
</style>
