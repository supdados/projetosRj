<script lang="ts">
	/**
	 * Campo de busca do topo das listas mobile (desenho de Projetos): 40 de
	 * altura, raio 12, neutral-100, lupa à esquerda e "×" para limpar quando há
	 * texto. Enter fecha o teclado. O valor é `bind:valor`; quem usa filtra.
	 *
	 * Para a busca que vai ao servidor (tela Busca): `onDigitar` avisa cada
	 * mudança (inclusive o "×"), `onEnviar` o Enter, `bind:campo` dá o `<input>`
	 * (foco ao abrir) e `semMargem` tira a margem pensada para baixo do título.
	 *
	 * Exemplo:
	 *   <CampoBuscaMobile bind:valor={busca} placeholder="Buscar tarefa ou projeto" />
	 *   <CampoBuscaMobile bind:valor={termo} bind:campo semMargem onDigitar={agendar}
	 *     onEnviar={buscarJa} placeholder="Buscar projetos, etapas, tarefas e eventos…" />
	 */
	interface Props {
		valor: string;
		placeholder: string;
		/** Nome acessível; padrão = o placeholder. */
		rotulo?: string;
		/** O `<input>`, para quem precisa focar (`bind:campo`). */
		campo?: HTMLInputElement | null;
		/** Cada mudança do texto, digitada ou pelo "×". */
		onDigitar?: (valor: string) => void;
		/** Enter (além de fechar o teclado). */
		onEnviar?: () => void;
		/** Id de um texto de ajuda (`aria-describedby`). */
		descritoPor?: string;
		/** Sem a margem de baixo do título (campo numa linha com outros controles). */
		semMargem?: boolean;
	}

	let {
		valor = $bindable(),
		placeholder,
		rotulo,
		campo = $bindable(null),
		onDigitar,
		onEnviar,
		descritoPor,
		semMargem = false
	}: Props = $props();

	function aoEnviar(evento: SubmitEvent): void {
		evento.preventDefault();
		campo?.blur();
		onEnviar?.();
	}

	function limpar(): void {
		valor = '';
		onDigitar?.('');
		campo?.focus();
	}
</script>

<form class="busca" class:sem-margem={semMargem} role="search" onsubmit={aoEnviar}>
	<svg class="lupa" viewBox="0 0 20 20" width="17" height="17" aria-hidden="true">
		<circle cx="8.5" cy="8.5" r="6.2" fill="none" stroke="currentColor" stroke-width="2" />
		<path d="m13.2 13.2 4.6 4.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
	</svg>
	<input
		bind:this={campo}
		bind:value={valor}
		oninput={(evento) => onDigitar?.(evento.currentTarget.value)}
		type="search"
		autocomplete="off"
		enterkeyhint="search"
		{placeholder}
		aria-label={rotulo ?? placeholder}
		aria-describedby={descritoPor}
	/>
	{#if valor}
		<button type="button" class="limpar" aria-label="Limpar busca" onclick={limpar}>
			<svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true">
				<circle cx="10" cy="10" r="9" fill="currentColor" />
				<path
					d="m7 7 6 6m0-6-6 6"
					fill="none"
					stroke="var(--ds-color-neutral-0)"
					stroke-width="1.8"
					stroke-linecap="round"
				/>
			</svg>
		</button>
	{/if}
</form>

<style>
	.busca {
		position: relative;
		margin: 13px 0 6px;
	}
	.busca.sem-margem {
		flex: 1;
		min-width: 0;
		margin: 0;
	}
	.lupa {
		position: absolute;
		left: 12px;
		top: 50%;
		transform: translateY(-50%);
		color: var(--ds-color-neutral-400);
		pointer-events: none;
	}
	input {
		width: 100%;
		height: 40px;
		padding: 0 40px 0 38px;
		border: 0;
		border-radius: 12px;
		background: var(--ds-color-neutral-100);
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
		-webkit-appearance: none;
		appearance: none;
	}
	input::placeholder {
		color: var(--ds-color-neutral-400);
	}
	input::-webkit-search-cancel-button,
	input::-webkit-search-decoration {
		-webkit-appearance: none;
		appearance: none;
	}
	input:focus {
		outline: 2px solid var(--ds-color-focus-ring);
		outline-offset: 0;
	}
	.limpar {
		position: absolute;
		right: 0;
		top: 50%;
		transform: translateY(-50%);
		width: 44px;
		height: 44px;
		display: flex;
		align-items: center;
		justify-content: center;
		border: 0;
		padding: 0;
		background: transparent;
		color: var(--ds-color-neutral-400);
	}
	.limpar:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
		border-radius: 22px;
	}
</style>
