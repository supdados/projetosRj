<script lang="ts">
	/**
	 * Campo do Novo projeto no celular: rótulo 13 em caixa alta (o mesmo texto
	 * do rótulo do desktop, ex.: "Área responsável"), o cartão branco com o
	 * conteúdo e, embaixo, a nota cinza, o aviso (laranja) ou o erro (vermelho).
	 * Uma ação de texto opcional fica à direita do rótulo ("Remover link").
	 *
	 * Os campos de texto dentro do cartão usam as classes `entrada` (uma linha,
	 * 52) e `texto-longo` (várias linhas); `fio` separa dois campos no mesmo cartão.
	 *
	 * Exemplo:
	 *   <CampoDoCadastro titulo="Órgão">
	 *     {#snippet children(idDoRotulo)}
	 *       <input class="entrada" aria-labelledby={idDoRotulo} placeholder="Órgão responsável" />
	 *     {/snippet}
	 *   </CampoDoCadastro>
	 */
	import type { Snippet } from 'svelte';

	interface Props {
		titulo?: string;
		/** Complemento em caixa normal depois do rótulo ("selecione um ou mais"). */
		complemento?: string;
		nota?: string | null;
		aviso?: string | null;
		erro?: string | null;
		acao?: { rotulo: string; aoTocar: () => void };
		children: Snippet<[string]>;
	}

	let { titulo, complemento, nota = null, aviso = null, erro = null, acao, children }: Props = $props();

	const idDoRotulo = $props.id();
</script>

<section class="campo" aria-labelledby={titulo ? idDoRotulo : undefined}>
	{#if titulo}
		<div class="topo">
			<h3 id={idDoRotulo} class="rotulo">
				{titulo}{#if complemento}<span class="complemento">{` · ${complemento}`}</span>{/if}
			</h3>
			{#if acao}
				<button type="button" class="acao" onclick={acao.aoTocar}>{acao.rotulo}</button>
			{/if}
		</div>
	{/if}
	<div class="cartao">{@render children(idDoRotulo)}</div>
	{#if erro}
		<p class="rodape erro" role="alert">{erro}</p>
	{:else if aviso}
		<p class="rodape aviso" role="status">{aviso}</p>
	{:else if nota}
		<p class="rodape">{nota}</p>
	{/if}
</section>

<style>
	.campo {
		margin-top: 24px;
	}
	.campo:first-child {
		margin-top: 0;
	}
	.topo {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 12px;
		padding: 0 16px 6px;
	}
	.rotulo {
		margin: 0;
		font-size: 13px;
		line-height: 18px;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ds-color-neutral-600);
	}
	.complemento {
		font-weight: 400;
		letter-spacing: 0;
		text-transform: none;
	}
	.acao {
		flex: none;
		min-height: 32px;
		margin: -8px 0 -6px;
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--ds-color-primary-600);
		font: inherit;
		font-size: 15px;
	}
	.cartao {
		overflow: hidden;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
	}
	.rodape {
		margin: 0;
		padding: 6px 16px 0;
		font-size: 13px;
		line-height: 18px;
		color: var(--ds-color-neutral-600);
	}
	.rodape.aviso {
		color: var(--ds-color-warning-700);
	}
	.rodape.erro {
		color: var(--ds-color-danger-600);
	}
	.cartao :global(.entrada),
	.cartao :global(.texto-longo) {
		display: block;
		width: 100%;
		border: 0;
		background: transparent;
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
	}
	.cartao :global(.entrada) {
		height: 52px;
		padding: 0 16px;
	}
	/* Campo principal do passo (nome do projeto): 20 semibold, como o "Nome da etapa". */
	.cartao :global(.entrada.grande) {
		font-size: 20px;
		font-weight: 600;
	}
	.cartao :global(.texto-longo) {
		min-height: 52px;
		padding: 15px 16px;
		resize: none;
	}
	.cartao :global(.entrada::placeholder),
	.cartao :global(.texto-longo::placeholder) {
		color: var(--ds-color-neutral-400);
	}
	/* Campo de texto em cartão iOS: o cursor é o sinal de foco (sem anel). */
	.cartao :global(.entrada:focus),
	.cartao :global(.texto-longo:focus) {
		outline: none;
	}
	.cartao :global(.fio) {
		height: 1px;
		margin: 0 0 0 16px;
		border: 0;
		background: var(--fio-mobile);
		transform: scaleY(var(--fio-escala));
		transform-origin: top;
	}
	.acao:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
		border-radius: 6px;
	}
</style>
