<script lang="ts">
	/**
	 * Seção "Comentários N" do detalhe da tarefa no app mobile: os comentários
	 * reais da tarefa (mais antigos primeiro, como o backend devolve), cada um
	 * com o avatar de iniciais, autor, data e o texto com as menções em
	 * destaque. Sem comentários: "Nenhum comentário ainda.".
	 *
	 * A linha "Adicionar comentário +" (`LinhaAcaoMobile`, como "Nova etapa +")
	 * fecha o cartão da lista; sem comentários, fica num cartão só dela. Tocar
	 * abre a folha de escrever (`TarefaComentarioFolha`, montada por quem chama).
	 *
	 * Comentário que a pessoa pode editar ou excluir (`acoesDoComentario`, a
	 * permissão que o servidor manda em cada um) vira botão, com um "⋯" discreto
	 * ao lado da data: o toque chama `onEscolher` (a folha de ações). Os outros
	 * ficam parados, como no desktop, onde os ícones só aparecem para o autor.
	 *
	 * Exemplo:
	 *   <TarefaComentarios comentarios={detalhe.comentarios} onAdicionar={abrirComentario} />
	 */
	import type { TaskComment } from '$lib/types/taskDrawer';
	import LinhaAcaoMobile from '$lib/components/mobile/LinhaAcaoMobile.svelte';
	import { acoesDoComentario } from '$lib/utils/acoesComentarioAnexoMobile';
	import {
		formatCommentDate,
		initialsFromName,
		segmentsFromMentions,
		splitMentions,
		type CommentSegment
	} from '$lib/utils/commentPresentation';

	interface Props {
		comentarios: readonly TaskComment[];
		/** Id do título (a seção aponta para ele). */
		tituloId?: string;
		/** Abre a folha de escrever comentário. */
		onAdicionar: () => void;
		/** Toque num comentário com ação permitida (abre a folha de ações). */
		onEscolher?: (comentario: TaskComment) => void;
	}

	let { comentarios, tituloId, onAdicionar, onEscolher }: Props = $props();

	function tocavel(comentario: TaskComment): boolean {
		return onEscolher !== undefined && acoesDoComentario(comentario).length > 0;
	}

	/** Menções resolvidas pelo servidor; comentário antigo cai na heurística do desktop. */
	function trechos(comentario: TaskComment): CommentSegment[] {
		if (comentario.mentions) return segmentsFromMentions(comentario.content, comentario.mentions);
		return splitMentions(comentario.content, []);
	}
</script>

<section class="secao" aria-labelledby={tituloId}>
	<h2 class="titulo" id={tituloId}>
		Comentários <span class="contagem">{comentarios.length}</span>
	</h2>
	{#if comentarios.length === 0}
		<p class="vazio">Nenhum comentário ainda.</p>
	{/if}
	<div class="cartao">
		{#if comentarios.length > 0}
			<ol class="lista">
				{#each comentarios as comentario (comentario.id)}
					{@const comAcoes = tocavel(comentario)}
					<li class="comentario" data-comentario={comentario.id}>
						{#snippet conteudo()}
							<span class="avatar" aria-hidden="true">{initialsFromName(comentario.author_name)}</span>
							<span class="corpo">
								<span class="autor">
									<span class="nome">{comentario.author_name}</span>
									<span class="data">{formatCommentDate(comentario.updated_at ?? comentario.created_at)}</span>
									{#if comAcoes}
										<svg class="mais" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
											<circle cx="4.5" cy="10" r="1.5" />
											<circle cx="10" cy="10" r="1.5" />
											<circle cx="15.5" cy="10" r="1.5" />
										</svg>
									{/if}
								</span>
								<span class="texto">{#each trechos(comentario) as trecho, i (i)}{#if trecho.isMention}<span class="mencao">{trecho.text}</span>{:else}{trecho.text}{/if}{/each}</span>
							</span>
						{/snippet}
						{#if comAcoes}
							<button
								type="button"
								class="miolo tocavel"
								aria-haspopup="dialog"
								onclick={() => onEscolher?.(comentario)}
							>
								{@render conteudo()}
							</button>
						{:else}
							<div class="miolo">{@render conteudo()}</div>
						{/if}
					</li>
				{/each}
			</ol>
		{/if}
		<LinhaAcaoMobile
			rotulo="Adicionar comentário"
			fioAcima={comentarios.length > 0}
			abreDialogo
			onAcionar={onAdicionar}
		/>
	</div>
</section>

<style>
	.secao {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.titulo {
		margin: 0;
		font-size: 20px;
		line-height: 25px;
		font-weight: 700;
		letter-spacing: 0;
	}
	.contagem {
		color: var(--ds-color-neutral-400);
	}
	.vazio {
		margin: 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.cartao {
		margin-top: 4px;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	.lista {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.comentario {
		position: relative;
	}
	.miolo {
		width: 100%;
		display: flex;
		gap: 12px;
		padding: 14px 16px;
		border: 0;
		background: transparent;
		color: inherit;
		font: inherit;
		text-align: left;
	}
	.tocavel:active {
		background: var(--ds-color-neutral-50);
	}
	.tocavel:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 12px;
	}
	/* "⋯" discreto no fim da linha do autor: este comentário tem ações. */
	.mais {
		flex: none;
		margin-left: auto;
		align-self: center;
		fill: var(--ds-color-neutral-400);
	}
	.comentario::after {
		content: '';
		position: absolute;
		left: 56px;
		right: 0;
		bottom: 0;
		height: 1px;
		background: var(--fio-mobile);
		transform: scaleY(var(--fio-escala));
		transform-origin: bottom;
	}
	.comentario:last-child::after {
		display: none;
	}
	.avatar {
		flex: none;
		width: 28px;
		height: 28px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		border-radius: 14px;
		background: var(--ds-color-primary-100);
		color: var(--ds-color-primary-700);
		font-size: 12px;
		font-weight: 700;
	}
	.corpo {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.autor {
		display: flex;
		align-items: baseline;
		gap: 8px;
		min-width: 0;
	}
	.nome {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 15px;
		line-height: 20px;
		font-weight: 600;
	}
	.data {
		flex: none;
		font-size: 13px;
		line-height: 18px;
		color: var(--ds-color-neutral-600);
	}
	.texto {
		font-size: 17px;
		line-height: 22px;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.mencao {
		color: var(--ds-color-primary-600);
		font-weight: 600;
	}
</style>
