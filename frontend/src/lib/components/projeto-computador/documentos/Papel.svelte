<script lang="ts">
	/**
	 * A primeira página em miniatura, na proporção dela, com o desenho do tipo no canto. Sem
	 * miniatura, a folha em branco com o desenho no meio, no mesmo espaço.
	 */
	import { artePequena } from '$lib/documentos/artes';
	import { tipoDe } from '$lib/documentos/arquivos';
	import type { DocumentoNaTela } from '$lib/documentos/tipos';

	interface Props {
		documento: DocumentoNaTela;
		/** Caixa em que o papel precisa caber, em px. */
		larg: number;
		alt: number;
	}

	let { documento, larg, alt }: Props = $props();

	const A4 = [794, 1123];
	/** Miniaturas de antes de as medidas virem do servidor. */
	const ANTIGA = [240, 168];

	/** O endereço que não abriu: o desenho entra no lugar. */
	let falhou = $state<string | null>(null);
	const mini = $derived(
		documento.enviando || documento.falha || falhou === documento.url_miniatura
			? null
			: documento.url_miniatura
	);
	const [l, a] = $derived.by(() => {
		const [x, y] = mini ? (documento.medidas_da_miniatura ?? ANTIGA) : A4;
		const escala = Math.min(larg / x, alt / y);
		return [Math.round(x * escala), Math.round(y * escala)];
	});
	const selo = $derived(artePequena({ tipo: tipoDe(documento.nome) }));
</script>

<span class="papel" class:nu={!mini} style:width="{l}px" style:height="{a}px">
	{#if mini}
		<img
			src={mini}
			width={l}
			height={a}
			alt=""
			draggable="false"
			decoding="async"
			onerror={() => (falhou = mini)}
		/>
	{/if}
	<!-- Desenho fixo por tipo (artes.ts). -->
	<span class="selo">{@html selo}</span>
</span>

<style>
	.papel {
		position: relative;
		display: block;
		flex: none;
		background: #fff;
		box-shadow:
			0 0 0 1px rgb(28 30 33 / 0.1),
			0 1px 3px rgb(28 30 33 / 0.12);
	}
	.papel.nu {
		display: grid;
		place-items: center;
		background: #fafbfb;
	}
	img {
		display: block;
		width: 100%;
		height: 100%;
		max-width: none;
	}
	.selo {
		position: absolute;
		right: -6px;
		bottom: var(--selo-pe, -4px);
		display: block;
		width: var(--selo, 20px);
		height: var(--selo, 20px);
		filter: drop-shadow(0 0 1px #fff) drop-shadow(0 0 0.5px #fff);
	}
	.nu .selo {
		position: static;
		width: var(--selo-so, 44px);
		height: var(--selo-so, 44px);
		filter: none;
	}
	.selo :global(.arte),
	.selo :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}
</style>
