<script lang="ts">
	/**
	 * Leitor em tela cheia do texto inteiro de uma tarefa ou etapa (o "Ler
	 * mais" do `TopoDoDetalheMobile`, proposta "5 + 7 + 6" de 07/12/2026):
	 * página branca que sobe de baixo, cabeçalho "X | Tarefa #233 | Editar",
	 * a pasta + o projeto em 15 cinza e o texto como foi escrito (17/26, com as
	 * quebras de linha), sem nome derivado nem corte.
	 *
	 * "Editar" só com `onEditar` (quem pode editar o texto): o leitor fecha e
	 * quem chama abre a folha de edição de sempre em `aoSumir` — nunca uma
	 * folha sobre outra. Esc e o "X" fecham; foco preso; página de trás parada.
	 *
	 * Exemplo:
	 *   <LeitorDoTexto open={lendo} titulo="Tarefa #233" contexto="PEDTIC - GESTÃO EXTERNA"
	 *     texto={detalhe.descricao} onFechar={() => (lendo = false)} onEditar={editar}
	 *     aoSumir={abrirEdicaoPedida} />
	 */
	import { fly, type TransitionConfig } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import AppIcon from '$lib/components/AppIcon.svelte';
	import { focusTrap } from '$lib/actions/focusTrap';
	import { dialogoMobile } from '$lib/actions/dialogoMobile';

	interface Props {
		open: boolean;
		/** Código do item ("Tarefa #233", "Etapa 2404.10"). */
		titulo: string;
		/** Nome do projeto, com a pasta. */
		contexto: string;
		texto: string;
		onFechar: () => void;
		/** Abre a edição do texto; ausente = sem "Editar". */
		onEditar?: () => void;
		/** Depois que o leitor saiu de vez (para abrir a folha de edição). */
		aoSumir?: () => void;
	}

	let { open, titulo, contexto, texto, onFechar, onEditar, aoSumir }: Props = $props();

	const tituloId = $props.id();

	function deslizar(node: Element): TransitionConfig {
		const duracao = prefersReducedMotion.current ? 0 : 300;
		return fly(node, { y: '100%', duration: duracao, easing: cubicOut, opacity: 1 });
	}
</script>

{#if open}
	<div
		class="leitor"
		role="dialog"
		aria-modal="true"
		aria-labelledby={tituloId}
		tabindex="-1"
		use:focusTrap
		use:dialogoMobile={{ aoEsc: onFechar }}
		transition:deslizar
		onoutroend={() => aoSumir?.()}
	>
		<header class="cabecalho">
			<button type="button" class="fechar" aria-label="Fechar" onclick={onFechar}>
				<span class="circulo" aria-hidden="true">
					<svg viewBox="0 0 12 12" width="12" height="12">
						<path d="M1.5 1.5l9 9M10.5 1.5l-9 9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
					</svg>
				</span>
			</button>
			<h2 id={tituloId} class="titulo">{titulo}</h2>
			{#if onEditar}
				<button type="button" class="editar" onclick={onEditar}>Editar</button>
			{/if}
		</header>
		<div class="rolagem">
			<p class="contexto">
				<span class="pasta"><AppIcon id="projetos" size={18} /></span>
				<span class="projeto">{contexto}</span>
			</p>
			<p class="texto">{texto}</p>
		</div>
	</div>
{/if}

<style>
	/* Acima da barra de abas e do rodapé do detalhe; empata com as folhas (1050). */
	.leitor {
		position: fixed;
		inset: 0;
		z-index: 1050;
		display: flex;
		flex-direction: column;
		background: var(--ds-color-neutral-0);
		color: var(--ds-color-neutral-900);
		overscroll-behavior: contain;
	}
	.leitor:focus {
		outline: none;
	}
	.cabecalho {
		flex: none;
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		gap: 8px;
		min-height: 44px;
		max-width: 480px;
		width: 100%;
		margin: 0 auto;
		padding: calc(env(safe-area-inset-top) + 10px) 20px 0;
	}
	.fechar {
		justify-self: start;
		width: 44px;
		height: 44px;
		margin-left: -7px;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0;
		border: 0;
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
	.editar {
		grid-column: 3;
		justify-self: end;
		min-height: 44px;
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--ds-color-primary-600);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
	}
	.editar:active {
		opacity: 0.6;
	}
	.rolagem {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		max-width: 480px;
		width: 100%;
		margin: 0 auto;
		padding: 14px 20px calc(env(safe-area-inset-bottom) + 40px);
	}
	.contexto {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.pasta {
		flex: none;
		display: flex;
		color: var(--ds-color-neutral-500);
	}
	.projeto {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.texto {
		margin: 12px 0 0;
		font-size: 17px;
		line-height: 26px;
		white-space: pre-line;
		overflow-wrap: anywhere;
	}
	.fechar:focus-visible,
	.editar:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 22px;
	}
</style>
