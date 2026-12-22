<script lang="ts">
	/**
	 * Pílula de filtro do app mobile (GERII ⌄, Situação ⌄, Órgão ⌄): altura 32,
	 * raio 16, borda neutral-200, texto 15 semibold e chevron pequeno. Ativa
	 * (filtro aplicado) = fundo primary-50, borda primary-200, texto primary-700.
	 * Abre a escolha numa folha (`aria-haspopup="dialog"`).
	 *
	 * Com `pressionada` definido vira pílula RÁPIDA liga/desliga (aba Tarefas do
	 * projeto: "Minhas", "Alta prioridade"): sem chevron, `aria-pressed`, e o
	 * visual ativo segue `pressionada`. `onAbrir` então alterna o filtro.
	 *
	 * Exemplo:
	 *   <PilulaFiltro rotulo={situacao ?? 'Situação'} ativa={situacao !== null}
	 *     onAbrir={() => (folha = 'situacao')} />
	 *   <PilulaFiltro rotulo="Minhas" pressionada={minhas} onAbrir={alternarMinhas} />
	 */
	interface Props {
		rotulo: string;
		/** Texto leve antes do rótulo ("Ordenar por:"); a pílula não corta o par. */
		prefixo?: string;
		ativa?: boolean;
		onAbrir: () => void;
		/** Nome acessível mais completo (ex.: "Situação: No prazo. Trocar"). */
		rotuloAcessivel?: string;
		/** Definido = pílula liga/desliga (sem chevron, `aria-pressed`). */
		pressionada?: boolean;
	}

	let { rotulo, prefixo, ativa = false, onAbrir, rotuloAcessivel, pressionada }: Props = $props();

	const alterna = $derived(pressionada !== undefined);
</script>

<button
	type="button"
	class="pilula"
	class:ativa={alterna ? pressionada : ativa}
	class:alterna
	class:com-prefixo={prefixo}
	aria-haspopup={alterna ? undefined : 'dialog'}
	aria-pressed={pressionada}
	aria-label={rotuloAcessivel}
	onclick={onAbrir}
>
	<span class="nome">{#if prefixo}<span class="prefixo">{prefixo}</span>{' '}{/if}{rotulo}</span>
	{#if !alterna}
		<svg viewBox="0 0 12 8" aria-hidden="true">
			<path
				d="M1.5 1.5 6 6l4.5-4.5"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
		</svg>
	{/if}
</button>

<style>
	.pilula {
		position: relative;
		flex: none;
		max-width: 220px;
		height: 32px;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 0 12px 0 14px;
		border: 1px solid var(--ds-color-neutral-200);
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 15px;
		line-height: 18px;
		font-weight: 600;
	}
	/* Sem chevron, o respiro fica igual dos dois lados (desenho 6B). */
	.pilula.alterna {
		padding: 0 14px;
	}
	.pilula.com-prefixo {
		max-width: 100%;
	}
	.prefixo {
		font-weight: 400;
	}
	.pilula:not(.ativa) .prefixo {
		color: var(--ds-color-neutral-600);
	}
	/* Alvo de toque de 44px sem engordar a pílula. */
	.pilula::after {
		content: '';
		position: absolute;
		inset: -6px -3px;
	}
	.pilula.ativa {
		border-color: var(--ds-color-primary-200);
		background: var(--ds-color-primary-50);
		color: var(--ds-color-primary-700);
	}
	.pilula:active {
		background: var(--ds-color-neutral-50);
	}
	.pilula.ativa:active {
		background: var(--ds-color-primary-100);
	}
	.nome {
		min-width: 0;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	svg {
		flex: none;
		width: 11px;
		height: 7px;
		color: currentColor;
		opacity: 0.85;
	}
	.pilula:not(.ativa) svg {
		color: var(--ds-color-neutral-600);
		opacity: 1;
	}
	.pilula:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
</style>
