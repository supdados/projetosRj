<script lang="ts">
	/**
	 * Confirmação do app mobile no formato de folha de ação do iOS: véu escuro,
	 * cartão branco no pé da tela com a pergunta e a explicação (13, centrados)
	 * e a ação; abaixo, num cartão separado, o "ficar" em destaque. Quem só
	 * tocou no véu ou apertou Esc não confirma nada.
	 *
	 * `conteudo` entra entre a pergunta e a ação, no mesmo cartão (a revisão do
	 * "Arquivar concluídas"); `confirmarDesativado` apaga a ação e `ocupado`
	 * trava os dois botões enquanto o pedido anda (véu e Esc seguem chamando
	 * `onCancelar`: quem usa ignora enquanto ocupado).
	 *
	 * `comCampo`: o `conteudo` tem um campo de texto ("Digite apagar modelo"): a
	 * folha sobe com o teclado e o fio fica só acima da ação.
	 *
	 * Exemplo:
	 *   <ConfirmacaoMobile open={pergunta} titulo="Descartar o cadastro?"
	 *     mensagem="As informações preenchidas serão perdidas e o projeto não será criado."
	 *     rotuloConfirmar="Descartar cadastro" rotuloCancelar="Continuar editando" perigo
	 *     onConfirmar={descartar} onCancelar={() => (pergunta = false)} />
	 */
	import { tick, type Snippet } from 'svelte';
	import { fade, fly } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import { focusTrap } from '$lib/actions/focusTrap';
	import { acimaDoTeclado } from '$lib/actions/acimaDoTeclado';
	import { dialogoMobile } from '$lib/actions/dialogoMobile';

	interface Props {
		open: boolean;
		titulo: string;
		mensagem?: string;
		rotuloConfirmar: string;
		rotuloCancelar: string;
		/** A ação apaga ou descarta algo: texto em vermelho. */
		perigo?: boolean;
		/** Entre a pergunta e a ação, no mesmo cartão. */
		conteudo?: Snippet;
		/** O `conteudo` tem campo de texto: a folha fica acima do teclado. */
		comCampo?: boolean;
		confirmarDesativado?: boolean;
		/** Pedido em andamento: os dois botões travam. */
		ocupado?: boolean;
		onConfirmar: () => void;
		onCancelar: () => void;
	}

	let {
		open,
		titulo,
		mensagem,
		rotuloConfirmar,
		rotuloCancelar,
		perigo = false,
		conteudo,
		comCampo = false,
		confirmarDesativado = false,
		ocupado = false,
		onConfirmar,
		onCancelar
	}: Props = $props();

	const tituloId = $props.id();
	let cancelarEl = $state<HTMLButtonElement | null>(null);

	const duracao = (ms: number): number => (prefersReducedMotion.current ? 0 : ms);

	// O foco cai no "ficar": Enter por engano não descarta nada.
	$effect(() => {
		if (open) void tick().then(() => cancelarEl?.focus());
	});

	function aoTocarNoVeu(evento: MouseEvent): void {
		if (evento.target === evento.currentTarget) onCancelar();
	}
</script>

{#if open}
	<div class="veu" role="presentation" onclick={aoTocarNoVeu} transition:fade={{ duration: duracao(180) }}>
		<div
			class="pilha"
			class:com-campo={comCampo}
			role="alertdialog"
			aria-modal="true"
			aria-labelledby={tituloId}
			tabindex="-1"
			use:focusTrap
			use:acimaDoTeclado
			use:dialogoMobile={{ aoEsc: onCancelar }}
			transition:fly={{ y: 40, duration: duracao(240), easing: cubicOut }}
		>
			<div class="cartao">
				<div class="cabeca">
					<h2 id={tituloId} class="titulo">{titulo}</h2>
					{#if mensagem}<p class="mensagem">{mensagem}</p>{/if}
				</div>
				{#if conteudo}{@render conteudo()}{/if}
				<button
					type="button"
					class="botao"
					class:perigo
					disabled={confirmarDesativado || ocupado}
					aria-busy={ocupado}
					onclick={onConfirmar}>{rotuloConfirmar}</button
				>
			</div>
			<div class="cartao">
				<button type="button" class="botao ficar" bind:this={cancelarEl} disabled={ocupado} onclick={onCancelar}>
					{rotuloCancelar}
				</button>
			</div>
		</div>
	</div>
{/if}

<style>
	.veu {
		position: fixed;
		inset: 0;
		z-index: 1070;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		background: rgb(0 0 0 / 0.4);
	}
	.pilha {
		width: 100%;
		max-width: 480px;
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 0 8px calc(env(safe-area-inset-bottom) + 8px);
	}
	.pilha.com-campo {
		margin-bottom: var(--teclado, 0px);
	}
	.pilha.com-campo .cabeca {
		box-shadow: none;
	}
	.pilha:focus {
		outline: none;
	}
	.cartao {
		overflow: hidden;
		border-radius: 14px;
		background: var(--ds-color-neutral-0);
	}
	.cabeca {
		padding: 14px 16px 12px;
		text-align: center;
		box-shadow: inset 0 calc(-1 * var(--fio-largura)) 0 var(--fio-mobile);
	}
	.titulo {
		margin: 0;
		font-size: 13px;
		line-height: 18px;
		font-weight: 600;
		color: var(--ds-color-neutral-600);
	}
	.mensagem {
		margin: 2px 0 0;
		font-size: 13px;
		line-height: 18px;
		color: var(--ds-color-neutral-600);
	}
	.botao {
		width: 100%;
		min-height: 56px;
		border: 0;
		background: transparent;
		color: var(--ds-color-primary-600);
		font: inherit;
		font-size: 20px;
		line-height: 24px;
	}
	.botao.perigo {
		color: var(--ds-color-danger-600);
	}
	.botao.ficar {
		font-weight: 600;
	}
	.botao:not(:disabled):active {
		background: var(--ds-color-neutral-50);
	}
	.botao:disabled {
		color: var(--ds-color-neutral-400);
	}
	.botao:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 14px;
	}
</style>
