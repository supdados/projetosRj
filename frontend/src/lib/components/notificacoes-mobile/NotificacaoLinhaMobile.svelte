<script lang="ts">
	/**
	 * Uma notificação na página do celular (opção A): ícone do tipo (o mesmo do
	 * sino do desktop) em primary-600, título 17 semibold (até 2 linhas), "ator +
	 * mensagem" 15 com o ator em destaque e o nome uma vez só, e o tempo
	 * relativo 13 na 3ª linha. A que era nova ganha o ponto azul na margem. O
	 * toque abre o `target_url`, como no desktop. Medidas da `LinhaLista` (fio de
	 * 1 pixel físico recuado 16, que some na última linha do cartão).
	 *
	 * Exemplo: `<div class="cartao"><NotificacaoLinhaMobile {notificacao} agora={Date.now()} /></div>`
	 */
	import AppIcon from '$lib/components/AppIcon.svelte';
	import { notificationIcon } from '$lib/utils/notificationIcon';
	import {
		tempoRelativoDaNotificacao,
		textoDaNotificacao,
		tituloDaNotificacao
	} from '$lib/utils/notificacoesLista';
	import type { Notificacao } from '$lib/types/notifications';

	interface Props {
		notificacao: Notificacao;
		/** Instante da carga (ms): base do "há N dias". */
		agora: number;
	}

	let { notificacao, agora }: Props = $props();

	const texto = $derived(textoDaNotificacao(notificacao.actor_name, notificacao.message));
	const quando = $derived(tempoRelativoDaNotificacao(notificacao.created_at, agora));
</script>

{#snippet miolo()}
	{#if notificacao.is_unread}<span class="ponto" aria-hidden="true"></span>{/if}
	<span class="icone"><AppIcon id={notificationIcon(notificacao.event_type)} size={22} /></span>
	<span class="textos">
		<span class="titulo">{tituloDaNotificacao(notificacao.title)}</span>
		{#if texto.ator || texto.mensagem}
			<span class="mensagem"
				>{#if texto.ator}<span class="ator">{texto.ator}</span>{/if}{#if texto.ator && texto.mensagem}{' '}{/if}{texto.mensagem}</span
			>
		{/if}
		{#if quando}<span class="quando">{quando}</span>{/if}
	</span>
{/snippet}

{#if notificacao.target_url}
	<a class="linha interativa" href={notificacao.target_url}>{@render miolo()}</a>
{:else}
	<div class="linha">{@render miolo()}</div>
{/if}

<style>
	.linha {
		position: relative;
		display: flex;
		align-items: flex-start;
		gap: 12px;
		padding: 12px var(--linha-x, 16px) 13px;
		color: var(--ds-color-neutral-900);
		text-decoration: none;
	}
	.linha::after {
		content: '';
		position: absolute;
		left: var(--linha-x, 16px);
		right: 0;
		bottom: 0;
		height: 1px;
		background: var(--fio-mobile);
		transform: scaleY(var(--fio-escala));
		transform-origin: bottom;
	}
	.linha:last-child::after {
		display: none;
	}
	.interativa:active {
		background: var(--ds-color-neutral-50);
	}
	.interativa:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 12px;
	}
	/* Nova: o ponto azul na margem, à altura da 1ª linha (como o Mail do iOS). */
	.ponto {
		position: absolute;
		left: calc(var(--linha-x, 16px) / 2 - 4px);
		top: 19px;
		width: 8px;
		height: 8px;
		border-radius: 4px;
		background: var(--ds-color-primary-600);
	}
	.icone {
		flex: none;
		width: 22px;
		height: 22px;
		display: flex;
		color: var(--ds-color-primary-600);
	}
	.textos {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
	}
	.titulo {
		font-size: 17px;
		line-height: 22px;
		font-weight: 600;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
		overflow-wrap: anywhere;
	}
	.mensagem {
		margin-top: 2px;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
		overflow-wrap: anywhere;
	}
	.ator {
		font-weight: 500;
		color: var(--ds-color-neutral-900);
	}
	.quando {
		margin-top: 3px;
		font-size: 13px;
		line-height: 18px;
		color: var(--ds-color-neutral-600);
	}
</style>
