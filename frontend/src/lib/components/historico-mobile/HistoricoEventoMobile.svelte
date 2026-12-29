<script lang="ts">
	/**
	 * Um evento do Histórico do projeto no celular: linha do cartão do dia com o
	 * MESMO conteúdo do drawer do desktop — rótulo do tipo e hora, a descrição,
	 * "por …" e, quando houver, os valores "Antes" e "Depois" (inteiros, como no
	 * desktop). Sem o ponto colorido da linha do tempo: o tipo já está escrito
	 * e, no celular, cor fica para atraso e conclusão.
	 *
	 * Fio de 1 pixel físico embaixo, recuado 16, que some no último da lista.
	 *
	 * Exemplo: `<ol class="cartao">{#each eventos as e (e.id)}<HistoricoEventoMobile evento={e} />{/each}</ol>`
	 */
	import { autorDoEvento, descricaoDoEvento, horaDoEvento, rotuloDoEvento } from '$lib/utils/historicoMobile';
	import type { HistoryEntry } from '$lib/types/history';

	interface Props {
		evento: HistoryEntry;
	}

	let { evento }: Props = $props();
</script>

<li class="evento">
	<div class="cabeca">
		<span class="tipo">{rotuloDoEvento(evento.action_type)}</span>
		<time class="hora" datetime={evento.timestamp ?? undefined}>{horaDoEvento(evento.timestamp)}</time>
	</div>
	{#if evento.action_description}
		<p class="descricao">{descricaoDoEvento(evento)}</p>
	{/if}
	<p class="autor">por {autorDoEvento(evento)}</p>
	{#if evento.old_value || evento.new_value}
		<dl class="mudanca">
			{#if evento.old_value}
				<dt>Antes</dt>
				<dd>{evento.old_value}</dd>
			{/if}
			{#if evento.new_value}
				<dt>Depois</dt>
				<dd>{evento.new_value}</dd>
			{/if}
		</dl>
	{/if}
</li>

<style>
	.evento {
		position: relative;
		display: flex;
		flex-direction: column;
		padding: 12px 16px 13px;
	}
	.evento::after {
		content: '';
		position: absolute;
		left: 16px;
		right: 0;
		bottom: 0;
		height: 1px;
		background: var(--fio-mobile);
		transform: scaleY(var(--fio-escala));
		transform-origin: bottom;
	}
	.evento:last-child::after {
		display: none;
	}
	.cabeca {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 12px;
		font-size: 13px;
		line-height: 18px;
		color: var(--ds-color-neutral-600);
	}
	.tipo {
		min-width: 0;
		font-weight: 600;
	}
	.hora {
		flex: none;
		font-variant-numeric: tabular-nums;
	}
	.descricao {
		margin: 3px 0 0;
		font-size: 17px;
		line-height: 22px;
		color: var(--ds-color-neutral-900);
		overflow-wrap: anywhere;
	}
	.autor {
		margin: 2px 0 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
		overflow-wrap: anywhere;
	}
	/* Bloco um degrau abaixo do cartão (tema A): "Antes"/"Depois" numa coluna
	   à esquerda e o valor ao lado (data curta cabe numa linha; texto longo
	   quebra na própria coluna), com fio entre os dois. */
	.mudanca {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		margin: 10px 0 0;
		padding: 0 12px;
		border-radius: 10px;
		background: var(--bloco-mobile);
		font-size: 15px;
		line-height: 20px;
	}
	dt,
	dd {
		padding: 8px 0 9px;
	}
	dt {
		padding-right: 12px;
		color: var(--ds-color-neutral-600);
	}
	dd {
		margin: 0;
		color: var(--ds-color-neutral-900);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	dt:not(:first-child),
	dt:not(:first-child) + dd {
		box-shadow: inset 0 var(--fio-largura) 0 var(--fio-mobile);
	}
</style>
