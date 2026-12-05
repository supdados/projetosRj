<script lang="ts">
	/**
	 * Próximo passo da tarefa no rodapé do app mobile (desenho 1C de
	 * 05/12/2026): o `BotaoAcaoRodape` sozinho no rodapé, como na etapa, e,
	 * quando o servidor recusa o passo, a mensagem logo acima do botão (perto
	 * de onde a pessoa tocou). Sem passo, quem chama não monta o componente.
	 *
	 * Exemplo:
	 *   <TarefaPassoDoRodape passo={passo} enviando={avancando} erro={erroDoPasso}
	 *     onAcionar={avancar} />
	 */
	import BotaoAcaoRodape from '$lib/components/mobile/BotaoAcaoRodape.svelte';
	import type { ProximoPasso } from '$lib/utils/tarefaMobile';

	interface Props {
		passo: ProximoPasso;
		enviando?: boolean;
		/** Recusa do servidor ao avançar. */
		erro?: string | null;
		onAcionar: (passo: ProximoPasso) => void;
	}

	let { passo, enviando = false, erro = null, onAcionar }: Props = $props();
</script>

{#if erro}
	<p class="erro" role="alert">{erro}</p>
{/if}
<BotaoAcaoRodape rotulo={passo.rotulo} {enviando} onAcionar={() => onAcionar(passo)} />

<style>
	/* 8 acima do topo do botão (50 de altura, na base do menu solto). */
	.erro {
		position: fixed;
		z-index: 30;
		left: var(--borda, 20px);
		right: var(--borda, 20px);
		bottom: calc(var(--menu-base, 12px) + 58px);
		margin: 0;
		padding: 10px 14px;
		border-radius: 14px;
		background: var(--ds-color-neutral-0);
		box-shadow: 0 6px 20px color-mix(in srgb, var(--ds-color-neutral-900) 10%, transparent);
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-danger-600);
	}
</style>
