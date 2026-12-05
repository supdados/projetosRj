<script lang="ts">
	/**
	 * Campo de comentário FIXO no rodapé do detalhe da tarefa (no lugar da barra
	 * de abas): clipe (anexo da tarefa, como o clipe do composer do desktop),
	 * campo "Escrever comentário" que cresce até 4 linhas e o botão de enviar,
	 * apagado enquanto o campo está vazio.
	 *
	 * É uma pílula branca SOLTA (sem faixa de largura total colada embaixo: no
	 * iOS 26 o Safari pinta essa faixa como barra sólida), acima da barra do
	 * Safari (`--menu-base`) e, com o teclado aberto, logo acima dele
	 * (`acimaDoTeclado` → `--teclado`). A pílula tem 52px numa linha; a tela
	 * reserva embaixo `var(--menu-base) + 52px` e um respiro para o conteúdo
	 * não ficar por trás.
	 *
	 * Exemplo:
	 *   <TarefaCampoComentario enviando={enviando} anexando={anexando}
	 *     onEnviar={(texto) => store.addComment(texto)} onAnexar={escolherArquivo} />
	 */
	import { tick } from 'svelte';
	import { acimaDoTeclado } from '$lib/actions/acimaDoTeclado';
	import { podeEnviarComentario } from '$lib/utils/tarefaMobile';

	interface Props {
		enviando?: boolean;
		anexando?: boolean;
		/** Grava; `true` limpa o campo. */
		onEnviar: (texto: string) => Promise<boolean>;
		onAnexar: () => void;
	}

	let { enviando = false, anexando = false, onEnviar, onAnexar }: Props = $props();

	/** Linhas máximas antes de o campo rolar por dentro. */
	const ALTURA_MAXIMA_PX = 4 * 22 + 18;

	let texto = $state('');
	let campo = $state<HTMLTextAreaElement | null>(null);

	const pronto = $derived(podeEnviarComentario(texto, enviando));

	/** Cresce com o texto até 4 linhas (sem `field-sizing`, que o Safari não tem). */
	function ajustarAltura(): void {
		if (!campo) return;
		campo.style.height = 'auto';
		campo.style.height = `${Math.min(campo.scrollHeight, ALTURA_MAXIMA_PX)}px`;
	}

	async function enviar(evento: SubmitEvent): Promise<void> {
		evento.preventDefault();
		if (!pronto) return;
		if (!(await onEnviar(texto.trim()))) return;
		texto = '';
		await tick();
		ajustarAltura();
	}
</script>

<form class="campo" use:acimaDoTeclado onsubmit={enviar} aria-label="Escrever comentário">
	<button
		type="button"
		class="clipe"
		aria-label="Adicionar anexo"
		disabled={anexando}
		aria-busy={anexando}
		onclick={onAnexar}
	>
		<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
			<path
				d="M20 11.5 12.3 19.2a5 5 0 0 1-7.1-7.1l8-8a3.3 3.3 0 0 1 4.7 4.7l-8 8a1.7 1.7 0 0 1-2.4-2.4l7.4-7.4"
				fill="none"
				stroke="currentColor"
				stroke-width="1.8"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
		</svg>
	</button>
	<textarea
		bind:this={campo}
		bind:value={texto}
		rows="1"
		placeholder="Escrever comentário"
		aria-label="Comentário"
		oninput={ajustarAltura}
	></textarea>
	<button type="submit" class="enviar" class:pronto aria-label="Enviar comentário" disabled={!pronto}>
		<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
			<path d="M3 10.2 16.5 3.6 13 16.6l-3-5.1z" fill="currentColor" />
			<path d="M10 11.5 16.5 3.6" stroke="currentColor" stroke-width="1.2" />
		</svg>
	</button>
</form>

<style>
	.campo {
		position: fixed;
		z-index: 30;
		left: var(--borda, 20px);
		right: var(--borda, 20px);
		/* Acima da barra do Safari; com teclado, logo acima dele. */
		bottom: max(var(--menu-base, 12px), calc(var(--teclado, 0px) + 8px));
		display: flex;
		align-items: flex-end;
		gap: 4px;
		margin: 0;
		padding: 5px;
		border-radius: 26px;
		background: var(--ds-color-neutral-0);
		box-shadow:
			0 0 0 0.5px color-mix(in srgb, var(--ds-color-neutral-900) 10%, transparent),
			0 6px 20px color-mix(in srgb, var(--ds-color-neutral-900) 10%, transparent);
	}
	.clipe,
	.enviar {
		flex: none;
		width: 42px;
		height: 42px;
		display: flex;
		align-items: center;
		justify-content: center;
		border: 0;
		padding: 0;
		border-radius: 21px;
		background: transparent;
		color: var(--ds-color-neutral-600);
	}
	.clipe:disabled {
		opacity: 0.45;
	}
	.clipe:active {
		background: var(--ds-color-neutral-100);
	}
	textarea {
		flex: 1;
		min-width: 0;
		min-height: 42px;
		max-height: 106px;
		margin: 0;
		padding: 10px 4px;
		border: 0;
		background: transparent;
		color: var(--ds-color-neutral-900);
		font: inherit;
		/* 17px: abaixo de 16px o Safari dá zoom no campo. */
		font-size: 17px;
		line-height: 22px;
		resize: none;
		outline: none;
	}
	textarea::placeholder {
		color: var(--ds-color-neutral-400);
	}
	.enviar {
		background: var(--ds-color-neutral-200);
		color: var(--ds-color-neutral-0);
	}
	.enviar.pronto {
		background: var(--ds-color-primary-600);
	}
	.enviar.pronto:active {
		background: var(--ds-color-primary-700);
	}
	.campo:focus-within {
		box-shadow:
			0 0 0 1.5px var(--ds-color-primary-600),
			0 6px 20px color-mix(in srgb, var(--ds-color-neutral-900) 10%, transparent);
	}
	.clipe:focus-visible,
	.enviar:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 1px;
	}
</style>
