<script lang="ts">
	/**
	 * Situação numa pílula colorida, sempre com texto (topo do detalhe da
	 * tarefa e da etapa, proposta "5 + 7 + 6" de 07/12/2026): ícone de 16 da
	 * `IconeSituacao`, rótulo 15 semibold e, quando abre a folha de situação,
	 * o chevron. A cor segue o tom do ícone (`desenhoDaSituacao`): cinza não
	 * iniciada, azul em andamento, âmbar para validação, vermelho para ajustes
	 * e etapa vencida, verde finalizada/concluída. A cor nunca vem sozinha: o
	 * texto e o desenho do ícone dizem a situação.
	 *
	 * Com `onEscolher` vira botão (nome acessível "Situação: <rótulo>"); sem
	 * ele, texto parado (quem não pode mudar a situação da etapa).
	 *
	 * Exemplo:
	 *   <PilulaSituacao tipo="tarefa" situacao={detalhe.status}
	 *     rotulo={getStatusLabel(detalhe.status)} onEscolher={abrirSituacao} />
	 */
	import IconeSituacao from './IconeSituacao.svelte';
	import { desenhoDaSituacao, type SituacaoEtapa } from '$lib/utils/situacaoMobile';

	type Props = {
		rotulo: string;
		onEscolher?: () => void;
	} & ({ tipo: 'tarefa'; situacao: string | null | undefined } | { tipo: 'etapa'; situacao: SituacaoEtapa });

	let props: Props = $props();

	const tom = $derived(
		props.tipo === 'tarefa'
			? desenhoDaSituacao('tarefa', props.situacao).tom
			: desenhoDaSituacao('etapa', props.situacao).tom
	);
</script>

{#snippet miolo()}
	{#if props.tipo === 'tarefa'}
		<IconeSituacao tipo="tarefa" situacao={props.situacao} tamanho={16} />
	{:else}
		<IconeSituacao tipo="etapa" situacao={props.situacao} tamanho={16} />
	{/if}
	<span class="texto">{props.rotulo}</span>
	{#if props.onEscolher}
		<svg class="chevron" viewBox="0 0 7 12" width="7" height="12" aria-hidden="true">
			<path d="M1 1l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
		</svg>
	{/if}
{/snippet}

{#if props.onEscolher}
	<button
		type="button"
		class="pilula tom-{tom}"
		aria-haspopup="dialog"
		aria-label={`Situação: ${props.rotulo}`}
		onclick={props.onEscolher}
	>
		{@render miolo()}
	</button>
{:else}
	<span class="pilula tom-{tom}">{@render miolo()}</span>
{/if}

<style>
	.pilula {
		position: relative;
		flex: 0 1 auto;
		min-width: 0;
		height: 28px;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 0 10px 0 7px;
		border: 0;
		border-radius: 14px;
		font: inherit;
		font-size: 15px;
		line-height: 20px;
		font-weight: 600;
		white-space: nowrap;
	}
	/* Alvo de toque de 44 sem mudar o desenho de 28. */
	button.pilula::before {
		content: '';
		position: absolute;
		inset: -8px 0;
	}
	button.pilula:active {
		filter: brightness(0.96);
	}
	button.pilula:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
	.texto {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.chevron {
		flex: none;
		margin-left: 2px;
		opacity: 0.55;
	}
	.tom-neutro {
		background: var(--bloco-mobile);
		color: var(--ds-color-neutral-700);
	}
	.tom-primario {
		background: var(--ds-color-primary-50);
		color: var(--ds-color-primary-700);
	}
	.tom-atencao {
		background: var(--ds-color-attention-50);
		color: var(--ds-color-attention-700);
	}
	.tom-perigo {
		background: var(--ds-color-danger-50);
		color: var(--ds-color-danger-700);
	}
	.tom-sucesso {
		background: var(--ds-color-success-50);
		color: var(--ds-color-success-700);
	}
</style>
