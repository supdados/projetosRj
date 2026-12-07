<script lang="ts">
	/**
	 * Situação numa pílula colorida, só com o texto (topo do detalhe da tarefa
	 * e da etapa, proposta "5 + 7 + 6" de 07/12/2026, sem o ícone desde o
	 * ajuste do mesmo dia): rótulo 15 semibold e, quando abre a folha de
	 * situação, o chevron. A cor é a do chip de situação do desktop
	 * (`corDaPilulaDaTarefa` / `corDaPilulaDaEtapa`): cinza não iniciada, azul
	 * em andamento, amarelo para validação, laranja para ajustes, verde
	 * finalizada/concluída. A etapa pinta pelo FLUXO (o que a pílula escreve):
	 * vencida não fica vermelha, quem avisa o atraso é a faixa "Venceu há…".
	 *
	 * Com `onEscolher` vira botão (nome acessível "Situação: <rótulo>"); sem
	 * ele, texto parado (quem não pode mudar a situação da etapa).
	 *
	 * Exemplo:
	 *   <PilulaSituacao tipo="tarefa" situacao={detalhe.status}
	 *     rotulo={getStatusLabel(detalhe.status)} onEscolher={abrirSituacao} />
	 *   <PilulaSituacao tipo="etapa" situacao={fluxoDaEtapa(etapa)} rotulo="Em andamento" />
	 */
	import type { FluxoDaEtapa } from '$lib/utils/etapasMobile';
	import { corDaPilulaDaEtapa, corDaPilulaDaTarefa } from '$lib/utils/topoDoDetalheMobile';

	type Props = {
		rotulo: string;
		onEscolher?: () => void;
	} & ({ tipo: 'tarefa'; situacao: string | null | undefined } | { tipo: 'etapa'; situacao: FluxoDaEtapa });

	let props: Props = $props();

	const cor = $derived(
		props.tipo === 'tarefa' ? corDaPilulaDaTarefa(props.situacao) : corDaPilulaDaEtapa(props.situacao)
	);
</script>

{#snippet miolo()}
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
		class="pilula cor-{cor}"
		aria-haspopup="dialog"
		aria-label={`Situação: ${props.rotulo}`}
		onclick={props.onEscolher}
	>
		{@render miolo()}
	</button>
{:else}
	<span class="pilula cor-{cor}">{@render miolo()}</span>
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
		padding: 0 12px;
		border: 1px solid transparent;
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
	/* O chevron já dá peso visual à direita: 2px a menos desse lado. */
	button.pilula {
		padding-right: 10px;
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
	/* As cores do chip de situação do desktop, no tema claro (fundo 100, borda
	   200, texto 600): tarefa = `.chip--neutral|brand|warning|attention|success`
	   do app.css; etapa = `.etapa-status-toggle` idle/started/done de
	   styles/stage-chips.css (wash/border/text, os mesmos degraus). */
	.cor-neutral {
		background: var(--ds-color-neutral-100);
		border-color: var(--ds-color-neutral-200);
		color: var(--ds-color-neutral-600);
	}
	.cor-brand {
		background: var(--ds-color-primary-100);
		border-color: var(--ds-color-primary-200);
		color: var(--ds-color-primary-600);
	}
	.cor-warning {
		background: var(--ds-color-warning-100);
		border-color: var(--ds-color-warning-200);
		color: var(--ds-color-warning-600);
	}
	.cor-attention {
		background: var(--ds-color-attention-100);
		border-color: var(--ds-color-attention-200);
		color: var(--ds-color-attention-600);
	}
	.cor-success {
		background: var(--ds-color-success-100);
		border-color: var(--ds-color-success-200);
		color: var(--ds-color-success-600);
	}
</style>
