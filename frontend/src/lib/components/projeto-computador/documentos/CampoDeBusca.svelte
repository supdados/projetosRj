<script lang="ts">
	import { icone } from './icones';

	interface Props {
		busca: string;
		onBuscar: (texto: string) => void;
		campo?: HTMLInputElement | null;
	}

	let { busca, onBuscar, campo = $bindable(null) }: Props = $props();
</script>

<label class="busca">
	{@html icone('lupa', 16)}
	<input
		bind:this={campo}
		type="search"
		autocomplete="off"
		spellcheck="false"
		placeholder="Buscar documento"
		aria-label="Buscar documento"
		value={busca}
		oninput={(e) => onBuscar(e.currentTarget.value)}
	/>
</label>

<style>
	.busca {
		position: relative;
		display: block;
	}
	.busca :global(svg) {
		position: absolute;
		left: 10px;
		top: 9px;
		color: var(--suave);
	}
	input {
		width: 100%;
		height: 34px;
		padding: 0 8px 0 33px;
		border: 1px solid transparent;
		border-radius: 7px;
		background: var(--passa);
		color: inherit;
		font-size: 13.5px;
		outline: none !important;
		transition:
			background 0.12s,
			border-color 0.12s;
	}
	input::placeholder {
		color: var(--suave);
		opacity: 1;
	}
	input:hover {
		background: #e9ecef;
	}
	input:focus {
		border-color: var(--foco);
		background: var(--papel);
	}
	input::-webkit-search-cancel-button {
		-webkit-appearance: none;
		width: 16px;
		height: 16px;
		cursor: pointer;
		background: no-repeat center/14px
			url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23686f76' stroke-width='2.500' stroke-linecap='round'%3E%3Cpath d='M6 6l12 12M18 6L6 18'/%3E%3C/svg%3E");
	}
</style>
