<script lang="ts">
	/**
	 * Linha de ação no fim de um cartão do app mobile ("Nova etapa +",
	 * "Nova tarefa +", "Limpar filtros"): mínimo 50, texto 17 primary-600 e o
	 * "+" de 20 à direita — o mesmo visual de "Adicionar tarefa à etapa +" do
	 * detalhe da etapa. `fioAcima` desenha o fio de 0,5px recuado 16 (quando a
	 * linha de cima não traz o próprio fio, ex.: no `CartaoVazio`).
	 *
	 * Exemplo:
	 *   <div class="cartao">
	 *     …linhas…
	 *     <LinhaAcaoMobile rotulo="Nova etapa" abreDialogo onAcionar={onNovaEtapa} />
	 *   </div>
	 *   <LinhaAcaoMobile rotulo="Limpar filtros" mais={false} fioAcima onAcionar={limpar} />
	 */
	interface Props {
		rotulo: string;
		onAcionar: () => void;
		/** Mostra o "+" à direita. */
		mais?: boolean;
		fioAcima?: boolean;
		/** A ação abre uma folha (`aria-haspopup="dialog"`). */
		abreDialogo?: boolean;
		/** A ação não vale agora: texto apagado, sem toque. */
		desativada?: boolean;
	}

	let {
		rotulo,
		onAcionar,
		mais = true,
		fioAcima = false,
		abreDialogo = false,
		desativada = false
	}: Props = $props();
</script>

<button
	type="button"
	class="acao"
	class:fio={fioAcima}
	aria-haspopup={abreDialogo ? 'dialog' : undefined}
	disabled={desativada}
	onclick={onAcionar}
>
	{rotulo}
	{#if mais}
		<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M10 3.5v13M3.5 10h13" /></svg>
	{/if}
</button>

<style>
	.acao {
		position: relative;
		width: 100%;
		min-height: 50px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 10px 16px;
		border: 0;
		background: transparent;
		color: var(--ds-color-primary-600);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
		text-align: left;
	}
	.acao.fio::before {
		content: '';
		position: absolute;
		top: 0;
		left: 16px;
		right: 0;
		height: 1px;
		background: var(--fio-mobile);
		transform: scaleY(var(--fio-escala));
		transform-origin: top;
	}
	.acao:disabled {
		color: var(--ds-color-neutral-400);
	}
	.acao:not(:disabled):active {
		background: var(--ds-color-neutral-50);
	}
	svg {
		flex: none;
	}
	path {
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
	}
	.acao:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 12px;
	}
</style>
