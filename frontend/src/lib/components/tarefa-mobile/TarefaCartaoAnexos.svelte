<script lang="ts">
	/**
	 * Cartão de ações do detalhe da tarefa no app mobile: os anexos reais da
	 * tarefa (abrem o arquivo, mesmo link de download do desktop) e a linha
	 * "Adicionar anexo +". Quem chama escolhe o arquivo e envia
	 * (`POST /api/tarefas/<id>/anexos`); o cartão mostra "Enviando…" e o erro.
	 *
	 * "Adicionar anexo" só com `onAdicionar` (quem edita a tarefa,
	 * `podeAdicionarAnexo`, como o drawer do desktop). Sem ele e sem anexos o
	 * cartão não aparece (ficaria um cartão vazio).
	 *
	 * Com `onEscolher` (quem pode excluir anexo, `acoesDoAnexo`), cada anexo
	 * vira botão com um "⋯" discreto à direita e o toque abre a folha de ações
	 * (Abrir em nova aba, Excluir anexo); sem ele, o toque abre o arquivo.
	 *
	 * Exemplo:
	 *   <TarefaCartaoAnexos anexos={detalhe.anexos} enviando={anexando} erro={erroAnexo}
	 *     onAdicionar={escolherArquivo} />
	 */
	import type { TaskAttachment } from '$lib/types/taskDrawer';
	import { attachmentDownloadUrl } from '$lib/api/taskDrawer';

	interface Props {
		anexos: readonly TaskAttachment[];
		enviando?: boolean;
		erro?: string | null;
		/** Escolher o arquivo; ausente = sem a linha "Adicionar anexo" (quem não edita). */
		onAdicionar?: () => void;
		/** Toque num anexo quando há ações (abre a folha); ausente = link para o arquivo. */
		onEscolher?: (anexo: TaskAttachment) => void;
	}

	let { anexos, enviando = false, erro = null, onAdicionar, onEscolher }: Props = $props();
</script>

{#if anexos.length > 0 || onAdicionar}
	<div class="cartao">
		{#each anexos as anexo (anexo.id)}
			{#snippet conteudo()}
				{#if anexo.is_image && anexo.url}
					<img class="miniatura" src={anexo.url} alt="" loading="lazy" />
				{:else}
					<span class="miniatura arquivo" aria-hidden="true">
						<svg viewBox="0 0 20 20" width="18" height="18">
							<path d="M5 2.5h6.5L16 7v10.5H5z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" />
							<path d="M11.5 2.5V7H16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" />
						</svg>
					</span>
				{/if}
				<span class="textos">
					<span class="nome">{anexo.filename}</span>
					<span class="quem">{anexo.uploaded_by}</span>
				</span>
			{/snippet}
			{#if onEscolher}
				<button type="button" class="linha anexo" aria-haspopup="dialog" onclick={() => onEscolher(anexo)}>
					{@render conteudo()}
					<svg class="mais" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
						<circle cx="4.5" cy="10" r="1.5" />
						<circle cx="10" cy="10" r="1.5" />
						<circle cx="15.5" cy="10" r="1.5" />
					</svg>
				</button>
			{:else}
				<a class="linha anexo" href={anexo.url ?? attachmentDownloadUrl(anexo.id)} target="_blank" rel="noopener">
					{@render conteudo()}
				</a>
			{/if}
		{/each}
		{#if onAdicionar}
			<button type="button" class="linha adicionar" disabled={enviando} aria-busy={enviando} onclick={onAdicionar}>
				<span class="rotulo">{enviando ? 'Enviando…' : 'Adicionar anexo'}</span>
				<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
					<path d="M10 3.5v13M3.5 10h13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
				</svg>
			</button>
		{/if}
	</div>
{/if}
{#if erro}<p class="erro" role="alert">{erro}</p>{/if}

<style>
	.cartao {
		display: flex;
		flex-direction: column;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	.linha {
		position: relative;
		width: 100%;
		min-height: 50px;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 16px;
		border: 0;
		background: transparent;
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
		text-align: left;
		text-decoration: none;
	}
	.linha::after {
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
	.linha:last-child::after {
		display: none;
	}
	.linha:active {
		background: var(--ds-color-neutral-50);
	}
	.linha:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 12px;
	}
	.miniatura {
		flex: none;
		width: 32px;
		height: 32px;
		border-radius: 8px;
		object-fit: cover;
		background: var(--ds-color-neutral-100);
	}
	.arquivo {
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--ds-color-primary-600);
	}
	.textos {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
	}
	.nome,
	.quem {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.quem {
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	/* "⋯" discreto: este anexo tem ações. */
	.mais {
		flex: none;
		fill: var(--ds-color-neutral-400);
	}
	.adicionar {
		justify-content: space-between;
		color: var(--ds-color-primary-600);
	}
	.adicionar:disabled {
		color: var(--ds-color-neutral-400);
	}
	.erro {
		margin: 8px 4px 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-danger-600);
	}
</style>
