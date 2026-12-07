<script lang="ts">
	/**
	 * Carregando da página Notificações no celular: um cartão com quatro linhas
	 * em cinza no formato da notificação (ícone, título, mensagem e tempo), para
	 * a lista não pular quando chega. O texto do desktop vai para o leitor de tela.
	 *
	 * Exemplo: `{#if estado === 'carregando'}<NotificacoesEsqueleto />{/if}`
	 */
</script>

<div class="cartao" aria-hidden="true">
	{#each [0, 1, 2, 3] as indice (indice)}
		<span class="linha">
			<span class="cinza icone"></span>
			<span class="textos">
				<span class="cinza titulo"></span>
				<span class="cinza mensagem"></span>
				<span class="cinza quando"></span>
			</span>
		</span>
	{/each}
</div>
<p class="sr-only" role="status">Carregando notificações…</p>

<style>
	.cartao {
		display: flex;
		flex-direction: column;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	/* Mesmo recheio da linha real (12 em cima, 13 embaixo, 12 entre ícone e texto). */
	.linha {
		display: flex;
		align-items: flex-start;
		gap: 12px;
		padding: 12px 16px 13px;
	}
	.textos {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding-top: 3px;
	}
	.cinza {
		display: block;
		border-radius: 4px;
		background: var(--ds-color-neutral-100);
	}
	.icone {
		flex: none;
		width: 22px;
		height: 22px;
		border-radius: 11px;
	}
	.titulo {
		width: 82%;
		height: 16px;
	}
	.mensagem {
		width: 64%;
		height: 13px;
	}
	.quando {
		width: 24%;
		height: 11px;
	}
</style>
