<script lang="ts">
	/**
	 * Formulário em folha de página do app mobile (Nova etapa, Nova tarefa):
	 * véu escuro atrás, folha `--fundo-mobile` com raio 14 no topo quase na altura
	 * toda, cabeçalho "Cancelar" | título (+ linha de contexto) | ação.
	 *
	 * A ação ("Adicionar") fica apagada (neutral-400) e desativada até
	 * `podeConfirmar`; então fica primary-600 semibold. O conteúdo rola; a folha
	 * sobe junto com o teclado (`acimaDoTeclado`) e o campo focado é trazido
	 * para a parte visível. Esc cancela, foco preso, página de trás parada.
	 *
	 * Exemplo:
	 *   <FolhaPagina open={aberta} titulo="Nova etapa" contexto={projeto.titulo}
	 *     podeConfirmar={nome.trim() !== '' && fim !== null} enviando={salvando}
	 *     onCancelar={fechar} onConfirmar={salvar}>
	 *     …campos…
	 *   </FolhaPagina>
	 */
	import type { Snippet } from 'svelte';
	import { fade, fly, type TransitionConfig } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import { focusTrap } from '$lib/actions/focusTrap';
	import { acimaDoTeclado } from '$lib/actions/acimaDoTeclado';
	import { dialogoMobile } from '$lib/actions/dialogoMobile';
	import type { AcaoDaFolha } from './tipos';

	interface Props {
		open: boolean;
		titulo: string;
		/** Linha pequena sob o título (ex.: nome do projeto). */
		contexto?: string;
		/** Texto da ação da direita. */
		rotuloConfirmar?: string;
		/** Campos obrigatórios preenchidos: a ação acende. */
		podeConfirmar: boolean;
		/** Salvando: a ação não reage de novo. */
		enviando?: boolean;
		onCancelar: () => void;
		onConfirmar: () => void;
		/**
		 * A tela foca um campo assim que a folha abre (ex.: comentário). A folha
		 * então ENTRA sem deslizar: o foco abre o teclado e o Safari do iOS rola a
		 * página até o campo; se ele estivesse descendo de fora da tela (animação
		 * de entrada), a página ficava deslocada para baixo e a folha aparecia em
		 * branco. A saída continua deslizando.
		 */
		focoAoAbrir?: boolean;
		/**
		 * Folha com telas (Editar modelo → Etapa 8): "‹ rótulo" no lugar do
		 * "Cancelar" e sem a ação da direita. Esc também volta uma tela, para não
		 * descartar a folha inteira.
		 */
		voltar?: AcaoDaFolha;
		children: Snippet;
	}

	let {
		open,
		titulo,
		contexto,
		rotuloConfirmar = 'Adicionar',
		podeConfirmar,
		enviando = false,
		onCancelar,
		onConfirmar,
		focoAoAbrir = false,
		voltar,
		children
	}: Props = $props();

	const tituloId = $props.id();
	/** Tempo do teclado subir antes de rolar o campo para a vista. */
	const ESPERA_DO_TECLADO_MS = 320;

	const duracao = (ms: number): number => (prefersReducedMotion.current ? 0 : ms);

	/** Desliza de baixo; com foco ao abrir, só aparece (o campo não sai da tela). */
	function entrada(node: Element): TransitionConfig {
		if (focoAoAbrir) return fade(node, { duration: duracao(200) });
		return saida(node);
	}

	function saida(node: Element): TransitionConfig {
		return fly(node, { y: '100%', duration: duracao(300), easing: cubicOut, opacity: 1 });
	}

	/** Campo focado vai para o meio da parte visível (o teclado encolhe a folha). */
	function aoFocarCampo(evento: FocusEvent): void {
		const campo = evento.target as HTMLElement;
		if (!campo.matches('input, textarea, select, [contenteditable="true"]')) return;
		setTimeout(() => campo.scrollIntoView({ block: 'center', behavior: 'smooth' }), ESPERA_DO_TECLADO_MS);
	}

	function confirmar(evento: SubmitEvent): void {
		evento.preventDefault();
		if (!voltar && podeConfirmar && !enviando) onConfirmar();
	}
</script>

{#if open}
	<div class="veu" role="presentation" transition:fade={{ duration: duracao(200) }}>
		<span class="atras" aria-hidden="true"></span>
		<div
			class="folha"
			role="dialog"
			aria-modal="true"
			aria-labelledby={tituloId}
			tabindex="-1"
			use:focusTrap
			use:dialogoMobile={{ aoEsc: voltar?.aoTocar ?? onCancelar }}
			use:acimaDoTeclado
			in:entrada
			out:saida
		>
			<!-- Formulário: Enter num campo de uma linha confirma, como o "Adicionar". -->
			<form class="formulario" novalidate onsubmit={confirmar}>
				<header class="cabecalho">
					<button type="button" class="cancelar" onclick={voltar?.aoTocar ?? onCancelar}>
						{#if voltar}
							<svg class="seta" viewBox="0 0 12 12" aria-hidden="true"><path d="M7.75 1.5 3.25 6l4.5 4.5" /></svg>
							{voltar.rotulo}
						{:else}
							Cancelar
						{/if}
					</button>
					<div class="centro">
						<h2 id={tituloId} class="titulo">{titulo}</h2>
						{#if contexto}<p class="contexto">{contexto}</p>{/if}
					</div>
					{#if !voltar}
						<button
							type="submit"
							class="confirmar"
							class:pronto={podeConfirmar}
							disabled={!podeConfirmar || enviando}
							aria-busy={enviando}
						>
							{rotuloConfirmar}
						</button>
					{/if}
				</header>
				<div class="conteudo" onfocusin={aoFocarCampo}>{@render children()}</div>
			</form>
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
	.formulario {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		margin: 0;
	}
	.cabecalho {
		flex: none;
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: start;
		gap: 8px;
		padding: 16px 20px 12px;
	}
	.cancelar,
	.confirmar {
		min-height: 44px;
		margin-top: -10px;
		padding: 0;
		border: 0;
		background: transparent;
		font: inherit;
		font-size: 17px;
		line-height: 22px;
	}
	.cancelar {
		justify-self: start;
		display: inline-flex;
		align-items: center;
		white-space: nowrap;
		color: var(--ds-color-primary-600);
	}
	.seta {
		flex: none;
		width: 12px;
		height: 12px;
		margin-right: 4px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.confirmar {
		justify-self: end;
		color: var(--ds-color-neutral-400);
	}
	.confirmar.pronto {
		color: var(--ds-color-primary-600);
		font-weight: 600;
	}
	.confirmar[aria-busy='true'] {
		opacity: 0.6;
	}
	.cancelar:active,
	.confirmar.pronto:active {
		opacity: 0.6;
	}
	.centro {
		min-width: 0;
		max-width: 56vw;
		text-align: center;
	}
	.titulo {
		margin: 0;
		font-size: 17px;
		line-height: 22px;
		font-weight: 600;
		letter-spacing: 0;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.contexto {
		margin: 3px 0 0;
		font-size: 13px;
		line-height: 16px;
		color: var(--ds-color-neutral-600);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.conteudo {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 4px 20px calc(env(safe-area-inset-bottom) + 24px);
	}
	.cancelar:focus-visible,
	.confirmar:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
		border-radius: 8px;
	}
</style>
