<script lang="ts">
	/**
	 * Seção "Comentário" (singular) do detalhe da etapa no celular — desenho 2B
	 * de 05/12/2026. A etapa tem UM campo de texto (`comentarios`), não uma
	 * conversa: por isso o "+" só aparece quando está vazio.
	 *
	 * - Preenchido: título "Comentário" com o link "✎ Editar" à direita, na mesma
	 *   linha, e o cartão branco só com o texto.
	 * - Vazio: título + a linha "Escrever comentário +".
	 * - Sem permissão (ou etapa concluída): sem link nem linha de ação; vazio
	 *   mostra "Nenhum comentário ainda.".
	 *
	 * Exemplo:
	 *   <EtapaComentario comentario={texto} podeEditar={podeMexer} onAbrir={abrirFolha} />
	 */
	interface Props {
		/** Texto já sem espaços nas pontas; vazio = sem comentário. */
		comentario: string;
		podeEditar: boolean;
		/** Abre a folha de edição (`ComentarioEtapaFolha`). */
		onAbrir: () => void;
	}

	let { comentario, podeEditar, onAbrir }: Props = $props();
</script>

<section class="secao" aria-labelledby="etapa-comentario">
	<div class="cabecalho">
		<h2 class="titulo" id="etapa-comentario">Comentário</h2>
		{#if comentario && podeEditar}
			<button type="button" class="editar" aria-haspopup="dialog" aria-label="Editar comentário" onclick={onAbrir}>
				<svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true">
					<path d="M12.6 4.2l3.2 3.2-8.6 8.6H4v-3.2zM10.8 6l3.2 3.2" />
				</svg>
				Editar
			</button>
		{/if}
	</div>
	{#if comentario}
		<div class="cartao"><p class="texto">{comentario}</p></div>
	{:else if podeEditar}
		<div class="cartao">
			<button type="button" class="escrever" aria-haspopup="dialog" onclick={onAbrir}>
				Escrever comentário
				<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M10 3.5v13M3.5 10h13" /></svg>
			</button>
		</div>
	{:else}
		<p class="vazio">Nenhum comentário ainda.</p>
	{/if}
</section>

<style>
	.secao {
		margin-top: 24px;
	}
	.cabecalho {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 12px;
		margin-bottom: 8px;
	}
	.titulo {
		margin: 0;
		font-size: 20px;
		line-height: 24px;
		font-weight: 700;
	}
	.editar {
		position: relative;
		flex: none;
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 0;
		border: 0;
		background: none;
		color: var(--ds-color-primary-600);
		font: inherit;
		font-size: 15px;
		line-height: 20px;
		font-weight: 500;
	}
	/* Alvo de 44 sem empurrar o título: a área de toque passa do texto de 20. */
	.editar::after {
		content: '';
		position: absolute;
		inset: -12px -8px;
	}
	.editar path {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.editar:active {
		opacity: 0.6;
	}
	.cartao {
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	.texto {
		margin: 0;
		padding: 14px 16px;
		font-size: 17px;
		line-height: 22px;
		white-space: pre-line;
		overflow-wrap: anywhere;
	}
	.escrever {
		width: 100%;
		min-height: 50px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 10px 16px;
		border: 0;
		background: transparent;
		color: var(--ds-color-primary-600);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
		text-align: left;
	}
	.escrever:active {
		background: var(--ds-color-neutral-50);
	}
	.escrever path {
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
	}
	.vazio {
		margin: 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.editar:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 4px;
		border-radius: 6px;
	}
	.escrever:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 12px;
	}
</style>
