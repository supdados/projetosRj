<script lang="ts">
	/**
	 * Processos SEI do Novo projeto no celular (o `SeiProcessField` do desktop
	 * em linhas): cada número numa linha com "×" para remover e, no fim, o campo
	 * com o "SEI-" fixo — digita-se só os números (teclado numérico), a máscara
	 * 000000/000000/0000 entra sozinha e "Adicionar" acende a partir de 6
	 * dígitos. Número repetido não entra duas vezes.
	 *
	 * Exemplo:
	 *   <ProcessosSeiMobile processos={lista} onMudar={(nova) => (lista = nova)} />
	 */
	import { formatSeiDigits, hasMinimumSeiDigits, seiDigitsOnly } from '$lib/utils/seiFormat';

	interface Props {
		processos: readonly string[];
		onMudar: (lista: string[]) => void;
		/** Nome acessível do campo (o rótulo "Processo SEI-RJ" do cartão). */
		idDoRotulo: string;
	}

	let { processos, onMudar, idDoRotulo }: Props = $props();

	let digitos = $state('');

	const podeAdicionar = $derived(hasMinimumSeiDigits(digitos));

	function aoDigitar(evento: Event): void {
		const campo = evento.currentTarget as HTMLInputElement;
		digitos = seiDigitsOnly(campo.value);
		campo.value = formatSeiDigits(digitos);
	}

	function adicionar(): void {
		if (!podeAdicionar) return;
		const numero = `SEI-${formatSeiDigits(digitos)}`;
		const repetido = processos.some((item) => item.toLowerCase() === numero.toLowerCase());
		if (!repetido) onMudar([...processos, numero]);
		digitos = '';
	}

	function aoTeclar(evento: KeyboardEvent): void {
		if (evento.key !== 'Enter') return;
		evento.preventDefault();
		adicionar();
	}
</script>

<ul class="lista" aria-labelledby={idDoRotulo}>
	{#each processos as numero (numero)}
		<li class="linha">
			<span class="numero">{numero}</span>
			<button
				type="button"
				class="remover"
				aria-label={`Remover ${numero}`}
				onclick={() => onMudar(processos.filter((item) => item !== numero))}
			>
				<svg viewBox="0 0 20 20" width="12" height="12" aria-hidden="true"><path d="M5 5l10 10M15 5 5 15" /></svg>
			</button>
		</li>
	{/each}
</ul>
<div class="novo">
	<span class="prefixo" aria-hidden="true">SEI-</span>
	<input
		class="campo"
		type="text"
		inputmode="numeric"
		autocomplete="off"
		enterkeyhint="done"
		placeholder="000000/000000/0000"
		aria-label="Novo número de processo SEI (somente números)"
		value={formatSeiDigits(digitos)}
		oninput={aoDigitar}
		onkeydown={aoTeclar}
	/>
	<button
		type="button"
		class="adicionar"
		disabled={!podeAdicionar}
		aria-label="Adicionar processo SEI"
		onclick={adicionar}
	>
		Adicionar
	</button>
</div>

<style>
	.lista {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.linha {
		position: relative;
		min-height: 50px;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 0 8px 0 16px;
		font-size: 17px;
		line-height: 22px;
		font-variant-numeric: tabular-nums;
	}
	.linha::after {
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
	.numero {
		flex: 1;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.remover {
		flex: none;
		width: 44px;
		height: 44px;
		display: grid;
		place-items: center;
		border: 0;
		background: transparent;
		color: var(--ds-color-neutral-600);
	}
	.remover svg {
		width: 22px;
		height: 22px;
		padding: 5px;
		border-radius: 11px;
		background: var(--ds-color-neutral-100);
	}
	.remover path {
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
	}
	.novo {
		min-height: 52px;
		display: flex;
		align-items: center;
		gap: 4px;
		padding: 0 8px 0 16px;
	}
	.prefixo {
		flex: none;
		font-size: 17px;
		font-weight: 600;
		color: var(--ds-color-neutral-600);
	}
	.campo {
		flex: 1;
		min-width: 0;
		height: 52px;
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 17px;
		font-variant-numeric: tabular-nums;
	}
	.campo::placeholder {
		color: var(--ds-color-neutral-400);
	}
	.campo:focus {
		outline: none;
	}
	.adicionar {
		flex: none;
		min-height: 44px;
		padding: 0 8px;
		border: 0;
		background: transparent;
		color: var(--ds-color-primary-600);
		font: inherit;
		font-size: 17px;
		font-weight: 600;
	}
	.adicionar:disabled {
		color: var(--ds-color-neutral-400);
		font-weight: 400;
	}
	.remover:focus-visible,
	.adicionar:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 10px;
	}
</style>
