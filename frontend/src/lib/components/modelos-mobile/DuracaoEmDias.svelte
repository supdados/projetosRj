<script lang="ts">
	/**
	 * Linha "Duração em dias" com − N +. O número também se digita: há modelos
	 * com etapas de 80 dias, longe demais para o "+". Vazio enquanto a pessoa
	 * digita; ao sair do campo volta a pelo menos 1, o mínimo do desktop.
	 *
	 * Exemplo: `<DuracaoEmDias dias={etapa.duration_days} onMudar={trocarDias} />`
	 */
	import { diasDigitados } from '$lib/utils/modelosMobile';

	interface Props {
		dias: number;
		onMudar: (dias: number) => void;
	}

	let { dias, onMudar }: Props = $props();

	const idDoCampo = $props.id();

	function aoDigitar(evento: Event): void {
		const campo = evento.currentTarget as HTMLInputElement;
		const novos = diasDigitados(campo.value);
		// Letra digitada não muda `dias`: sem isto ela ficaria à mostra no campo.
		campo.value = novos > 0 ? String(novos) : '';
		onMudar(novos);
	}

	/** Lê o campo, e não `dias`: o Esc tira esta tela com o campo ainda focado, e aí a etapa já não existe. */
	function aoSair(evento: FocusEvent): void {
		onMudar(Math.max(1, diasDigitados((evento.currentTarget as HTMLInputElement).value)));
	}

	function aoTeclar(evento: KeyboardEvent): void {
		if (evento.key !== 'Enter') return;
		evento.preventDefault();
		(evento.currentTarget as HTMLInputElement).blur();
	}
</script>

<div class="linha">
	<label for={idDoCampo}>Duração em dias</label>
	<div class="passo">
		<button type="button" aria-label="Diminuir um dia" disabled={dias <= 1} onclick={() => onMudar(dias - 1)}>
			<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 10h13" /></svg>
		</button>
		<input
			id={idDoCampo}
			type="text"
			inputmode="numeric"
			maxlength="5"
			autocomplete="off"
			enterkeyhint="done"
			value={dias > 0 ? dias : ''}
			oninput={aoDigitar}
			onkeydown={aoTeclar}
			onblur={aoSair}
		/>
		<button type="button" aria-label="Aumentar um dia" onclick={() => onMudar(dias + 1)}>
			<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3.5v13M3.5 10h13" /></svg>
		</button>
	</div>
</div>

<style>
	.linha {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		min-height: 58px;
		padding: 0 16px;
		font-size: 17px;
		line-height: 22px;
	}
	.linha:not(:last-child)::after {
		content: '';
		position: absolute;
		left: 16px;
		right: 0;
		bottom: 0;
		height: 1px;
		background: var(--fio-mobile);
		transform: scaleY(var(--fio-escala));
		transform-origin: bottom;
	}
	.passo {
		flex: none;
		display: flex;
		align-items: center;
		height: 32px;
		border-radius: 8px;
		background: var(--ds-color-neutral-100);
	}
	button {
		position: relative;
		width: 36px;
		height: 32px;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--ds-color-neutral-900);
	}
	/* Alvo de 44 de altura (e 44 de largura para fora) sem engordar o controle. */
	button::after {
		content: '';
		position: absolute;
		inset: -6px 0 -6px -8px;
	}
	button:last-child::after {
		inset: -6px -8px -6px 0;
	}
	button:disabled {
		color: var(--ds-color-neutral-400);
	}
	button:not(:disabled):active {
		opacity: 0.5;
	}
	svg {
		width: 14px;
		height: 14px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
	}
	/* 17: abaixo de 16 o Safari do iPhone dá zoom na página ao focar. Alvo de 44
	   de altura; os fios de 16 dos lados são fundo, para não crescerem junto. */
	input {
		width: 58px;
		height: 44px;
		margin: -6px 0;
		padding: 0;
		border: 0;
		border-radius: 0;
		background:
			linear-gradient(var(--ds-color-neutral-300) 0 0) left / 1px 16px no-repeat,
			linear-gradient(var(--ds-color-neutral-300) 0 0) right / 1px 16px no-repeat;
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
		font-weight: 600;
		text-align: center;
	}
	input:focus {
		outline: none;
	}
	.passo:focus-within {
		outline: 2px solid var(--ds-color-focus-ring);
	}
</style>
