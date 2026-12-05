<script lang="ts">
	/**
	 * Seção de uma folha de filtros de tarefas (aba Tarefas do projeto e página
	 * Tarefas): cabeçalho 13 em caixa alta ("SITUAÇÃO") e o conteúdo, com o
	 * espaço entre seções do desenho 6B (22) e o fio das linhas recuado dos dois
	 * lados. Sem `titulo`, só o bloco (ex.: os interruptores no fim).
	 *
	 * O conteúdo recebe o id do cabeçalho, para o `aria-labelledby` do grupo.
	 *
	 * Exemplo:
	 *   <SecaoDoFiltro titulo="Prioridade">
	 *     {#snippet children(idDoTitulo)}<div role="group" aria-labelledby={idDoTitulo}>…</div>{/snippet}
	 *   </SecaoDoFiltro>
	 */
	import type { Snippet } from 'svelte';

	interface Props {
		titulo?: string;
		children: Snippet<[string]>;
	}

	let { titulo, children }: Props = $props();

	const idDoTitulo = $props.id();
</script>

{#if titulo}
	<section class="secao" aria-labelledby={idDoTitulo}>
		<h3 id={idDoTitulo} class="cabeca">{titulo}</h3>
		{@render children(idDoTitulo)}
	</section>
{:else}
	<div class="secao">{@render children(idDoTitulo)}</div>
{/if}

<style>
	/* 22 entre seções (cada instância só se vê a si mesma: nada de `.secao + .secao`). */
	.secao {
		margin-top: 22px;
	}
	.secao:first-child {
		margin-top: 12px;
	}
	.secao:last-child {
		padding-bottom: 8px;
	}
	.cabeca {
		margin: 0;
		padding: 0 20px 4px;
		font-size: 13px;
		line-height: 18px;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ds-color-neutral-600);
	}
	/* Fio recuado dos dois lados, como no desenho (a linha padrão vai até a borda). */
	.secao :global(.linha::after) {
		right: 20px;
	}
</style>
