<script lang="ts" generics="T extends string">
	/**
	 * Controle segmentado do app mobile (ex.: Resumo | Etapas 13 | Tarefas 9):
	 * trilho `--campo-mobile` de raio 12; o item escolhido fica branco, raio 9, com
	 * sombra leve; a contagem vai ao lado do rótulo em tom mais claro.
	 *
	 * Acessível como abas (`tablist`/`tab`): setas ←/→, Home e End trocam de
	 * item e levam o foco junto (foco itinerante: só o escolhido entra no Tab).
	 * `controla` liga cada aba ao painel (`aria-controls` = `${controla}-${valor}`).
	 *
	 * Exemplo:
	 *   <ControleSegmentado rotulo="Seções do projeto" valor={aba} onEscolher={(v) => (aba = v)}
	 *     itens={[{ valor: 'resumo', rotulo: 'Resumo' }, { valor: 'etapas', rotulo: 'Etapas', contagem: 13 }]} />
	 */
	import type { ItemSegmentado } from './tipos';

	interface Props {
		itens: readonly ItemSegmentado<T>[];
		valor: T;
		onEscolher: (valor: T) => void;
		/** Nome acessível do grupo. */
		rotulo: string;
		/** Prefixo do id dos painéis, para `aria-controls`. */
		controla?: string;
	}

	let { itens, valor, onEscolher, rotulo, controla }: Props = $props();

	let trilhoEl = $state<HTMLDivElement | null>(null);

	/** Índice do item para onde a tecla leva; `null` = tecla não navega. */
	function destinoDaTecla(tecla: string, atual: number): number | null {
		if (tecla === 'ArrowRight') return (atual + 1) % itens.length;
		if (tecla === 'ArrowLeft') return (atual - 1 + itens.length) % itens.length;
		if (tecla === 'Home') return 0;
		if (tecla === 'End') return itens.length - 1;
		return null;
	}

	function aoTeclar(evento: KeyboardEvent): void {
		const atual = itens.findIndex((item) => item.valor === valor);
		const destino = destinoDaTecla(evento.key, Math.max(0, atual));
		if (destino === null) return;
		evento.preventDefault();
		onEscolher(itens[destino].valor);
		trilhoEl?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[destino]?.focus();
	}
</script>

<div
	bind:this={trilhoEl}
	class="trilho"
	role="tablist"
	aria-label={rotulo}
	tabindex="-1"
	onkeydown={aoTeclar}
>
	{#each itens as item (item.valor)}
		{@const escolhido = item.valor === valor}
		<button
			type="button"
			class="item"
			role="tab"
			aria-selected={escolhido}
			aria-controls={controla ? `${controla}-${item.valor}` : undefined}
			tabindex={escolhido ? 0 : -1}
			onclick={() => onEscolher(item.valor)}
		>
			<span class="rotulo">{item.rotulo}</span>
			{#if item.contagem !== undefined && item.contagem !== null}
				<span class="contagem">{item.contagem}</span>
			{/if}
		</button>
	{/each}
</div>

<style>
	.trilho {
		display: grid;
		grid-auto-columns: minmax(0, 1fr);
		grid-auto-flow: column;
		gap: 2px;
		height: 40px;
		padding: 3px;
		border-radius: 12px;
		background: var(--campo-mobile);
	}
	.trilho:focus {
		outline: none;
	}
	.item {
		position: relative;
		min-width: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 5px;
		padding: 0 6px;
		border: 0;
		border-radius: 9px;
		background: transparent;
		color: var(--ds-color-neutral-600);
		font: inherit;
		font-size: 15px;
		line-height: 20px;
		font-weight: 500;
		transition:
			background-color 0.15s ease,
			box-shadow 0.15s ease;
	}
	/* Alvo de toque de 44px sem engordar o trilho. */
	.item::after {
		content: '';
		position: absolute;
		inset: -5px 0;
	}
	.item[aria-selected='true'] {
		background: var(--ds-color-neutral-0);
		color: var(--ds-color-neutral-900);
		font-weight: 600;
		box-shadow:
			0 1px 3px color-mix(in srgb, var(--ds-color-neutral-900) 10%, transparent),
			0 0 0 0.5px color-mix(in srgb, var(--ds-color-neutral-900) 4%, transparent);
	}
	.rotulo {
		min-width: 0;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.contagem {
		flex: none;
		color: var(--ds-color-neutral-400);
		font-weight: 400;
	}
	.item:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 0;
	}
	@media (prefers-reduced-motion: reduce) {
		.item {
			transition: none;
		}
	}
</style>
