<script lang="ts">
	/**
	 * Célula da `GradeDeCampos`: rótulo 13 neutral-600 em cima, valor 17 numa
	 * linha que corta no fim ("Demandar exclus…"); com `linhas={2}` o valor
	 * quebra e só corta no fim da 2ª linha (Etapa da tarefa, na largura toda);
	 * com `linhas="todas"` aparece inteiro, com as quebras de quem escreveu.
	 * Com `onEscolher` vira botão e abre a MESMA folha que a linha do cartão
	 * abria; com `linkExterno`, link que abre em nova aba (valor em
	 * primary-600); sem os dois, texto parado.
	 *
	 * Fios de 1 pixel físico: `fio` desenha o de baixo (16 recuado do lado de
	 * fora); `esquerda` desenha o vertical entre as duas colunas.
	 *
	 * Exemplo:
	 *   <CelulaDaGrade rotulo="Prioridade" valor="Alta" tom="perigo" posicao="esquerda" fio
	 *     onEscolher={() => onEditar('prioridade')} />
	 *   <CelulaDaGrade rotulo="Tipo" posicao="direita" fio>
	 *     {#snippet conteudo()}<TaskTipoIcon tipo="melhoria" size={18} /><span>Melhoria</span>{/snippet}
	 *   </CelulaDaGrade>
	 */
	import type { Snippet } from 'svelte';

	interface Props {
		rotulo: string;
		valor?: string | null;
		/** `perigo` = vermelho (atraso, prioridade alta); `apagado` = neutral-600 ("Nenhum"). */
		tom?: 'padrao' | 'perigo' | 'apagado';
		posicao: 'larga' | 'esquerda' | 'direita';
		/** Fio embaixo (todas as linhas menos a última). */
		fio?: boolean;
		onEscolher?: () => void;
		/** Endereço http(s) já conferido; abre em nova aba, sem dar acesso a esta. */
		linkExterno?: string | null;
		/** Valor próprio (avatares, ícone + texto) no lugar de `valor`. */
		conteudo?: Snippet;
		/** Linhas do `valor` antes de cortar com "…" (padrão 1); `todas` = não corta. */
		linhas?: 1 | 2 | 'todas';
		/** O que a célula mostra (`ancora`, `observacao/mencoesNaTela`): a menção da Observação a destaca. */
		mencao?: string;
	}

	let {
		rotulo,
		valor = null,
		tom = 'padrao',
		posicao,
		fio = false,
		onEscolher,
		linkExterno = null,
		conteudo,
		linhas = 1,
		mencao
	}: Props = $props();
</script>

{#snippet miolo()}
	<span class="rotulo">{rotulo}</span>
	<span class="valor tom-{tom}" class:duas-linhas={linhas === 2} class:inteiro={linhas === 'todas'}>
		{#if conteudo}{@render conteudo()}{:else}<span class="texto" data-mencao={mencao}>{valor ?? ''}</span>{/if}
	</span>
{/snippet}

{#if onEscolher}
	<button type="button" class="celula interativa {posicao}" class:fio aria-haspopup="dialog" onclick={onEscolher}>
		{@render miolo()}
	</button>
{:else if linkExterno}
	<a class="celula interativa {posicao}" class:fio href={linkExterno} target="_blank" rel="noopener noreferrer">
		{@render miolo()}
	</a>
{:else}
	<div class="celula {posicao}" class:fio>{@render miolo()}</div>
{/if}

<style>
	.celula {
		position: relative;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 11px 16px 12px;
		border: 0;
		background: transparent;
		color: var(--ds-color-neutral-900);
		font: inherit;
		text-align: left;
	}
	.larga {
		grid-column: span 2;
	}
	a.celula {
		text-decoration: none;
	}
	a.celula .valor {
		color: var(--ds-color-primary-600);
	}
	.interativa:active {
		background: var(--ds-color-neutral-50);
	}
	.interativa:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 12px;
	}
	/* Fio vertical entre as colunas, longe das bordas de cima e de baixo. */
	.esquerda::before {
		content: '';
		position: absolute;
		top: 12px;
		bottom: 12px;
		right: 0;
		width: 1px;
		background: var(--fio-mobile);
		transform: scaleX(var(--fio-escala));
		transform-origin: right;
	}
	.fio::after {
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
	.direita.fio::after {
		left: 0;
		right: 16px;
	}
	.rotulo {
		font-size: 13px;
		line-height: 18px;
		color: var(--ds-color-neutral-600);
	}
	.valor {
		min-width: 0;
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 17px;
		line-height: 22px;
		white-space: nowrap;
	}
	.valor :global(svg) {
		flex: none;
	}
	.texto {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.duas-linhas {
		white-space: normal;
	}
	.duas-linhas .texto {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow-wrap: anywhere;
	}
	.inteiro {
		white-space: pre-line;
	}
	.inteiro .texto {
		overflow-wrap: anywhere;
	}
	.tom-perigo {
		color: var(--ds-color-danger-600);
	}
	.tom-apagado {
		color: var(--ds-color-neutral-600);
	}
</style>
