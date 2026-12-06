<script lang="ts">
	/**
	 * Linha com interruptor do app mobile (51×31, estilo iOS): rótulo 17 à
	 * esquerda, trilho à direita; a linha inteira é o alvo de toque
	 * (`role="switch"`). Usada nas folhas de filtro ("Criadas por mim",
	 * "Mostrar arquivadas").
	 *
	 * Exemplo:
	 *   <InterruptorMobile rotulo="Mostrar arquivadas" ligado={rascunho.arquivadas}
	 *     onAlternar={() => (rascunho.arquivadas = !rascunho.arquivadas)} />
	 */
	interface Props {
		rotulo: string;
		ligado: boolean;
		onAlternar: () => void;
		/** Fio embaixo (recuado 20 dos dois lados), quando vem outra linha depois. */
		fio?: boolean;
	}

	let { rotulo, ligado, onAlternar, fio = false }: Props = $props();
</script>

<button type="button" class="interruptor" class:fio role="switch" aria-checked={ligado} onclick={onAlternar}>
	<span>{rotulo}</span>
	<span class="trilho" aria-hidden="true"></span>
</button>

<style>
	.interruptor {
		position: relative;
		width: 100%;
		min-height: 50px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 10px 20px;
		border: 0;
		background: transparent;
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
		text-align: left;
	}
	.fio::after {
		content: '';
		position: absolute;
		left: 20px;
		right: 20px;
		bottom: 0;
		height: 1px;
		background: var(--fio-mobile);
		transform: scaleY(var(--fio-escala));
		transform-origin: bottom;
	}
	.trilho {
		position: relative;
		flex: none;
		width: 51px;
		height: 31px;
		border-radius: 16px;
		background: var(--ds-color-neutral-200);
		transition: background-color 0.16s ease;
	}
	.trilho::after {
		content: '';
		position: absolute;
		top: 2px;
		left: 2px;
		width: 27px;
		height: 27px;
		border-radius: 14px;
		background: var(--ds-color-neutral-0);
		box-shadow:
			0 1px 3px color-mix(in srgb, var(--ds-color-neutral-900) 10%, transparent),
			0 0 0 0.5px color-mix(in srgb, var(--ds-color-neutral-900) 4%, transparent);
		transition: transform 0.16s ease;
	}
	.interruptor[aria-checked='true'] .trilho {
		background: var(--ds-color-primary-600);
	}
	.interruptor[aria-checked='true'] .trilho::after {
		transform: translateX(20px);
	}
	.interruptor:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
	@media (prefers-reduced-motion: reduce) {
		.trilho,
		.trilho::after {
			transition: none;
		}
	}
</style>
