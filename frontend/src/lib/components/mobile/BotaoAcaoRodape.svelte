<script lang="ts">
	/**
	 * Botão do PRÓXIMO PASSO fixo no rodapé do detalhe (etapa e tarefa) no app
	 * mobile: largo, 50 de altura, primary-600. Substitui a dupla pílula +
	 * botão do cabeçalho (a situação virou a 1ª linha do cartão de detalhes),
	 * como no desenho 1C de 05/12/2026.
	 *
	 * Fica sozinho no rodapé, na mesma base do menu solto (`--menu-base`): a
	 * barra de abas some nas telas de detalhe. A tela que usa o botão reserva
	 * o espaço embaixo (50 + 12 de folga) no respiro do fim dela.
	 *
	 * Exemplo:
	 *   <BotaoAcaoRodape rotulo="Iniciar etapa" enviando={salvando} onAcionar={avancar} />
	 */
	interface Props {
		rotulo: string;
		onAcionar: () => void;
		enviando?: boolean;
		desativado?: boolean;
	}

	let { rotulo, onAcionar, enviando = false, desativado = false }: Props = $props();
</script>

<div class="rodape">
	<button
		type="button"
		class="botao"
		disabled={desativado || enviando}
		aria-busy={enviando}
		onclick={onAcionar}
	>
		{rotulo}
	</button>
</div>

<style>
	.rodape {
		position: fixed;
		z-index: 30;
		left: var(--borda, 20px);
		right: var(--borda, 20px);
		/* Mesma base do menu solto: acima da barra do Safari. */
		bottom: var(--menu-base, 12px);
	}
	.botao {
		width: 100%;
		height: 50px;
		border: 0;
		border-radius: 25px;
		background: var(--ds-color-primary-600);
		color: var(--ds-color-neutral-0);
		font: inherit;
		font-size: 17px;
		font-weight: 600;
		box-shadow: 0 6px 20px color-mix(in srgb, var(--ds-color-neutral-900) 14%, transparent);
	}
	.botao:active {
		background: var(--ds-color-primary-700);
	}
	.botao:disabled {
		opacity: 0.6;
	}
</style>
