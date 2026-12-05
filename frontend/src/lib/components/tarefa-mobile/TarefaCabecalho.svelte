<script lang="ts">
	/**
	 * Topo do detalhe da tarefa no app mobile, abaixo do "voltar": contexto (nome
	 * do projeto), título 26 bold e as ações — a pílula de situação (abre a
	 * folha "Situação da tarefa") e o botão primário do PRÓXIMO PASSO real
	 * (`proximoPassoDaTarefa`: Iniciar, Pedir validação ou Finalizar).
	 *
	 * Exemplo:
	 *   <TarefaCabecalho contexto={projetoTitulo} titulo={detalhe.descricao}
	 *     status={detalhe.status} passo={passo} ocupado={salvando}
	 *     onAbrirSituacao={() => (folha = 'situacao')} onPasso={avancar} />
	 */
	import IconeSituacao from '$lib/components/mobile/IconeSituacao.svelte';
	import { getStatusLabel } from '$lib/utils/taskStatus';
	import type { ProximoPasso } from '$lib/utils/tarefaMobile';

	interface Props {
		contexto: string;
		titulo: string;
		status: string;
		passo: ProximoPasso | null;
		ocupado?: boolean;
		/** Recusa do servidor ao avançar. */
		erro?: string | null;
		onAbrirSituacao: () => void;
		onPasso: (passo: ProximoPasso) => void;
	}

	let {
		contexto,
		titulo,
		status,
		passo,
		ocupado = false,
		erro = null,
		onAbrirSituacao,
		onPasso
	}: Props = $props();

	const rotuloDaSituacao = $derived(getStatusLabel(status));
</script>

<header class="cabecalho">
	<p class="contexto">{contexto}</p>
	<h1 class="titulo">{titulo}</h1>
	<div class="acoes">
		<button
			type="button"
			class="pilula"
			aria-haspopup="dialog"
			aria-label={`Situação: ${rotuloDaSituacao}`}
			onclick={onAbrirSituacao}
		>
			<IconeSituacao tipo="tarefa" situacao={status} />
			<span>{rotuloDaSituacao}</span>
			<svg class="seta" viewBox="0 0 12 8" width="12" height="8" aria-hidden="true">
				<path d="m1 1.5 5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
			</svg>
		</button>
		{#if passo}
			<button
				type="button"
				class="passo"
				disabled={ocupado}
				aria-busy={ocupado}
				onclick={() => onPasso(passo)}
			>
				{passo.rotulo}
			</button>
		{/if}
	</div>
	{#if erro}<p class="erro" role="alert">{erro}</p>{/if}
</header>

<style>
	.cabecalho {
		display: flex;
		flex-direction: column;
	}
	.contexto {
		margin: 16px 0 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.titulo {
		margin: 4px 0 0;
		font-size: 26px;
		line-height: 32px;
		font-weight: 700;
		letter-spacing: 0;
		overflow-wrap: anywhere;
	}
	.acoes {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-top: 16px;
	}
	.pilula,
	.passo {
		position: relative;
		height: 38px;
		display: inline-flex;
		align-items: center;
		border-radius: 19px;
		font: inherit;
		font-size: 15px;
		line-height: 20px;
		font-weight: 600;
		white-space: nowrap;
	}
	/* Alvo de toque de 44px sem engordar o botão. */
	.pilula::after,
	.passo::after {
		content: '';
		position: absolute;
		inset: -3px 0;
	}
	.pilula {
		gap: 8px;
		padding: 0 14px 0 9px;
		border: 1px solid var(--ds-color-neutral-200);
		background: var(--ds-color-neutral-0);
		color: var(--ds-color-neutral-900);
	}
	.pilula:active {
		background: var(--ds-color-neutral-100);
	}
	.seta {
		flex: none;
		color: var(--ds-color-neutral-600);
	}
	.passo {
		padding: 0 18px;
		border: 0;
		background: var(--ds-color-primary-600);
		color: var(--ds-color-neutral-0);
	}
	.passo:active {
		background: var(--ds-color-primary-700);
	}
	.passo:disabled {
		opacity: 0.6;
	}
	.pilula:focus-visible,
	.passo:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
	.erro {
		margin: 10px 0 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-danger-600);
	}
</style>
