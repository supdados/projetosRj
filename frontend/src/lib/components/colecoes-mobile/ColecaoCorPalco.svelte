<script lang="ts">
	/**
	 * Escolha da cor da coleção no celular (proposta C, aprovada em 22/12/2026):
	 * o ícone grande na cor atual, com as vizinhas dos lados, e as seis bolinhas
	 * embaixo. Deslizar o ícone ou tocar numa bolinha troca a cor; a escolhida
	 * sobe, cresce e ganha um anel (a seleção não depende só da cor).
	 *
	 * Quem escolhe pelo teclado ou leitor de tela usa as bolinhas; o trilho é só
	 * o gesto.
	 *
	 * Exemplo: `<ColecaoCorPalco {icone} {cor} onEscolher={(nova) => (cor = nova)} />`
	 */
	import { prefersReducedMotion } from 'svelte/motion';
	import ColecaoIcone3d from '$lib/components/ColecaoIcone3d.svelte';
	import { COLECAO_COR_OPTIONS } from '$lib/icons/collectionIdentity';
	import type { CollectionColorId, CollectionIconId } from '$lib/types/collections';

	interface Props {
		icone: CollectionIconId;
		cor: CollectionColorId;
		onEscolher: (cor: CollectionColorId) => void;
	}

	let { icone, cor, onEscolher }: Props = $props();

	/** Largura de cada ícone no trilho (a mesma do CSS). */
	const PASSO_PX = 132;

	let trilhoEl = $state<HTMLDivElement | null>(null);
	/** Posição do trilho em ícones (1,5 = entre o 2º e o 3º). */
	let posicao = $state(0);
	/** Bolinha tocada: enquanto o trilho vai até ela, as cores do caminho não contam. */
	let destino: number | null = null;
	/** Última cor escolhida aqui: o trilho já está nela ou a caminho. */
	let escolhida: CollectionColorId | null = null;

	const indiceAtual = $derived(Math.max(0, COLECAO_COR_OPTIONS.findIndex((opcao) => opcao.id === cor)));

	// Cor que veio de fora (abrir para editar): o trilho já aparece nela.
	$effect(() => {
		const indice = indiceAtual;
		if (!trilhoEl || cor === escolhida) return;
		escolhida = cor;
		trilhoEl.scrollTo({ left: indice * PASSO_PX, behavior: 'instant' });
		posicao = indice;
	});

	function escolher(nova: CollectionColorId): void {
		escolhida = nova;
		onEscolher(nova);
	}

	function irPara(indice: number): void {
		destino = indice;
		escolher(COLECAO_COR_OPTIONS[indice].id);
		trilhoEl?.scrollTo({
			left: indice * PASSO_PX,
			behavior: prefersReducedMotion.current ? 'instant' : 'smooth'
		});
	}

	function aoRolar(): void {
		if (!trilhoEl) return;
		posicao = trilhoEl.scrollLeft / PASSO_PX;
		if (destino !== null) {
			if (Math.abs(posicao - destino) < 0.02) destino = null;
			return;
		}
		const perto = COLECAO_COR_OPTIONS[Math.round(posicao)];
		if (perto && perto.id !== cor) escolher(perto.id);
	}

	/** 0 = no centro; 1 = vizinha ou mais longe. */
	const distancia = (indice: number): number => Math.min(1, Math.abs(indice - posicao));
</script>

<div class="palco">
	<div
		bind:this={trilhoEl}
		class="trilho"
		aria-hidden="true"
		onscroll={aoRolar}
		onpointerdown={() => (destino = null)}
	>
		{#each COLECAO_COR_OPTIONS as opcao, indice (opcao.id)}
			<button
				type="button"
				class="peca"
				tabindex="-1"
				style:transform="scale({1 - distancia(indice) * 0.5})"
				style:opacity={1 - distancia(indice) * 0.6}
				onclick={() => irPara(indice)}
			>
				<ColecaoIcone3d {icone} cor={opcao.id} size={124} />
			</button>
		{/each}
	</div>
	<div class="cores" role="radiogroup" aria-label="Cor">
		{#each COLECAO_COR_OPTIONS as opcao, indice (opcao.id)}
			<button
				type="button"
				role="radio"
				class="cor"
				class:marcada={opcao.id === cor}
				aria-checked={opcao.id === cor}
				aria-label={opcao.label}
				style:--c="var(--ds-color-{opcao.id}-400)"
				onclick={() => irPara(indice)}
			>
				<span class="bolinha"></span>
			</button>
		{/each}
	</div>
</div>

<style>
	/* O trilho vai de borda a borda da folha (o conteúdo dela recua 20). */
	.palco {
		margin: -4px -20px 0;
	}
	.trilho {
		display: flex;
		padding: 0 calc(50% - 66px);
		overflow-x: auto;
		scroll-snap-type: x mandatory;
		scrollbar-width: none;
		overscroll-behavior-x: contain;
	}
	.trilho::-webkit-scrollbar {
		display: none;
	}
	.peca {
		flex: 0 0 132px;
		height: 128px;
		padding: 0;
		border: 0;
		background: transparent;
		display: grid;
		place-items: center;
		scroll-snap-align: center;
	}
	.peca :global(img) {
		display: block;
		pointer-events: none;
	}
	.cores {
		display: flex;
		justify-content: center;
		margin: -8px 0 4px;
	}
	/* O desenho tem 14; cada uma ocupa 34 × 44 para o dedo, sem vão entre elas. */
	.cor {
		width: 34px;
		height: 44px;
		padding: 0;
		border: 0;
		background: transparent;
		display: grid;
		place-items: center;
	}
	.bolinha {
		width: 14px;
		height: 14px;
		border-radius: 50%;
		background: var(--c);
		transition:
			transform 0.3s cubic-bezier(0.2, 1.6, 0.4, 1),
			box-shadow 0.2s ease-out;
	}
	.marcada .bolinha {
		transform: translateY(-5px) scale(1.25);
		box-shadow:
			0 0 0 2px var(--fundo-mobile),
			0 0 0 3.6px var(--c);
	}
	.cor:not(.marcada):active .bolinha {
		transform: scale(0.8);
	}
	.cor:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 12px;
	}
	@media (prefers-reduced-motion: reduce) {
		.bolinha {
			transition: none;
		}
	}
</style>
