<script lang="ts">
	/**
	 * Ícone das Novidades (raios de traço), o mesmo do botão do topnav e da
	 * linha "Novidades" da folha da conta no celular. Com `ponto`, o ponto
	 * laranja de "há novidade não vista" ocupa o lugar do raio de cima à
	 * direita (desenho aprovado do topo claro do Início).
	 *
	 * Exemplo:
	 *   <IconeNovidades tamanho={17} traco={2} />
	 *   <IconeNovidades ponto={naoVista} />
	 */
	interface Props {
		/** Lado em px. */
		tamanho?: number;
		/** Espessura do traço. */
		traco?: number;
		/** Há novidade não vista. */
		ponto?: boolean;
	}

	let { tamanho = 22, traco = 1.9, ponto = false }: Props = $props();

	const RAIOS = 'M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1';
	const RAIO_DO_CANTO = 'M16.3 7.7l2.1-2.1';
</script>

<svg
	width={tamanho}
	height={tamanho}
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width={traco}
	stroke-linecap="round"
	aria-hidden="true"
>
	<path d={ponto ? RAIOS : `${RAIOS}${RAIO_DO_CANTO}`} />
	{#if ponto}<circle class="ponto" cx="19" cy="4.5" r="2.6" />{/if}
</svg>

<style>
	.ponto {
		fill: var(--ds-color-warning-300);
		stroke: none;
	}
</style>
