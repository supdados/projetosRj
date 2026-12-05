<script lang="ts">
	/**
	 * Campo de busca do topo das listas mobile (desenho de Projetos): 40 de
	 * altura, raio 12, neutral-100, lupa à esquerda e "×" para limpar quando há
	 * texto. Enter fecha o teclado. O valor é `bind:valor`; quem usa filtra.
	 *
	 * Exemplo:
	 *   <CampoBuscaMobile bind:valor={busca} placeholder="Buscar tarefa ou projeto" />
	 */
	interface Props {
		valor: string;
		placeholder: string;
		/** Nome acessível; padrão = o placeholder. */
		rotulo?: string;
	}

	let { valor = $bindable(), placeholder, rotulo }: Props = $props();

	let campo = $state<HTMLInputElement | null>(null);

	function aoEnviar(evento: SubmitEvent): void {
		evento.preventDefault();
		campo?.blur();
	}

	function limpar(): void {
		valor = '';
		campo?.focus();
	}
</script>

<form class="busca" role="search" onsubmit={aoEnviar}>
	<svg class="lupa" viewBox="0 0 20 20" width="17" height="17" aria-hidden="true">
		<circle cx="8.5" cy="8.5" r="6.2" fill="none" stroke="currentColor" stroke-width="2" />
		<path d="m13.2 13.2 4.6 4.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
	</svg>
	<input
		bind:this={campo}
		bind:value={valor}
		type="search"
		autocomplete="off"
		enterkeyhint="search"
		{placeholder}
		aria-label={rotulo ?? placeholder}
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
