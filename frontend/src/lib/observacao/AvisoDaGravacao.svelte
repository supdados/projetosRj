<script lang="ts">
	/**
	 * Aviso de que a Observação não foi gravada, ou de que outra pessoa gravou antes. Sem problema,
	 * não ocupa espaço. O texto da pessoa continua na tela nos dois casos.
	 */
	import type { ObservacaoViva } from './observacaoViva.svelte';

	interface Props {
		viva: ObservacaoViva;
	}

	let { viva }: Props = $props();
</script>

{#if viva.fase === 'erro'}
	<div class="aviso" role="alert">
		<p>Não foi possível salvar. {viva.mensagem ?? ''}</p>
		<button type="button" onclick={() => void viva.tentarDeNovo()}>Tentar de novo</button>
	</div>
{:else if viva.fase === 'conflito'}
	<div class="aviso" role="alert">
		<p>
			Outra pessoa alterou esta observação enquanto você escrevia. {viva.mensagem ?? ''}
		</p>
		<button type="button" onclick={() => void viva.manterMinha()}>Manter a minha</button>
		<button type="button" onclick={() => viva.usarNova()}>Usar a dela</button>
	</div>
{/if}

<style>
	.aviso {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 8px;
		padding: 8px 12px;
		border: 1px solid var(--ds-color-warning-200);
		border-radius: 8px;
		background: var(--ds-color-warning-50);
		color: var(--ds-color-warning-700);
		font-size: var(--aviso-letra, 13px);
		line-height: 1.4;
	}
	p {
		flex: 1 1 180px;
		margin: 0;
	}
	button {
		min-height: var(--aviso-botao, 28px);
		padding: 0 8px;
		border: 0;
		border-radius: 6px;
		background: transparent;
		color: inherit;
		font-weight: 600;
		text-decoration: underline;
		text-underline-offset: 2px;
		cursor: pointer;
	}
</style>
