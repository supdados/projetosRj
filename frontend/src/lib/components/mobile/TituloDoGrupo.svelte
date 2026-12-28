<script lang="ts">
	/**
	 * Título de grupo das listas do app mobile ("Vencidas 4", "Concluídas 8 ›"):
	 * 20 bold com selo de contagem (`--campo-mobile`; vermelho com `perigo`), que
	 * some sem `contagem` (seção que não é lista: "EEGD", "Observação"). Com
	 * `recolher`, vira botão que abre/fecha o grupo, com a seta que gira 90°.
	 * Com `acao`, uma ação de texto fica à direita, na mesma linha e FORA do h2
	 * (o nome do grupo continua só "Concluídas 8"), ex.: "Arquivar concluídas".
	 *
	 * Exemplo:
	 *   <TituloDoGrupo id="g-vencidas" rotulo="Vencidas" contagem={4} perigo />
	 *   <TituloDoGrupo id="g-concluidas" rotulo="Concluídas" contagem={8}
	 *     recolher={{ aberto, controla: 'g-concluidas-lista', onAlternar: () => (aberto = !aberto) }}
	 *     acao={{ rotulo: 'Arquivar concluídas', aoTocar: arquivar, abreDialogo: true }} />
	 */
	import AcaoDoTitulo from './AcaoDoTitulo.svelte';
	import type { AcaoNoTitulo } from './tipos';

	interface Recolher {
		aberto: boolean;
		/** Id da lista que o botão mostra/esconde (`aria-controls`). */
		controla: string;
		onAlternar: () => void;
	}

	interface Props {
		id: string;
		rotulo: string;
		contagem?: number;
		perigo?: boolean;
		recolher?: Recolher;
		acao?: AcaoNoTitulo;
	}

	let { id, rotulo, contagem, perigo = false, recolher, acao }: Props = $props();
</script>

{#snippet titulo()}
	<h2 class="titulo-grupo" {id}>
		{#if recolher}
			<button
				type="button"
				class="recolher"
				aria-expanded={recolher.aberto}
				aria-controls={recolher.controla}
				onclick={recolher.onAlternar}
			>
				<svg class="seta" class:girada={recolher.aberto} viewBox="0 0 8 14" width="8" height="14" aria-hidden="true">
					<path d="M1.5 1.5 6.5 7l-5 5.5" />
				</svg>
				{rotulo}
				<span class="selo" class:perigo>{contagem}</span>
			</button>
		{:else}
			{rotulo}
			{#if contagem !== undefined}<span class="selo" class:perigo>{contagem}</span>{/if}
		{/if}
	</h2>
{/snippet}

{#if acao}
	<div class="com-acao">
		{@render titulo()}
		<AcaoDoTitulo
			rotulo={acao.rotulo}
			onAcionar={acao.aoTocar}
			desativada={acao.desativada}
			abreDialogo={acao.abreDialogo}
		/>
	</div>
{:else}
	{@render titulo()}
{/if}

<style>
	.titulo-grupo {
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 32px;
		margin: 0 0 8px;
		font-size: 20px;
		line-height: 24px;
		font-weight: 700;
	}
	/* Título + ação na mesma linha: a margem de baixo passa para a linha. */
	.com-acao {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		margin: 0 0 8px;
	}
	.com-acao .titulo-grupo {
		min-width: 0;
		margin: 0;
	}
	.recolher {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-height: 44px;
		margin: -6px 0;
		padding: 0;
		border: 0;
		background: transparent;
		color: inherit;
		font: inherit;
	}
	.seta {
		margin-right: 4px;
		color: var(--ds-color-neutral-600);
		transition: transform 0.16s ease;
	}
	.seta.girada {
		transform: rotate(90deg);
	}
	.seta path {
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.selo {
		min-width: 22px;
		height: 22px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 0 7px;
		border-radius: 7px;
		background: var(--campo-mobile);
		color: var(--ds-color-neutral-600);
		font-size: 15px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.selo.perigo {
		background: var(--ds-color-danger-50);
		color: var(--ds-color-danger-600);
	}
	.recolher:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
		border-radius: 8px;
	}
	@media (prefers-reduced-motion: reduce) {
		.seta {
			transition: none;
		}
	}
</style>
