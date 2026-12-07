<script lang="ts">
	/**
	 * Lista agrupada de atalhos do Início mobile (cartão branco, linhas de 50px
	 * separadas por fio): Pendentes N ›, Minhas tarefas N › e Favoritos N ›. Os
	 * números só aparecem quando chegam (nunca um 0 provisório). Projetos não
	 * entra: já está no menu inferior.
	 */
	import { base } from '$app/paths';
	import type { ColecaoResumo } from '$lib/types/collections';
	import { formatarContagem } from '$lib/utils/inicioMobile';

	interface Props {
		/** Quantos projetos a tela Pendentes lista (`contagemDePendentes`); `null` enquanto carrega (ou se falhou). */
		pendentes: number | null;
		/** Tarefas abertas comigo de responsável; `null` enquanto carrega (ou se falhou). */
		minhasTarefas: number | null;
		hrefTarefas: string;
		favoritos: ColecaoResumo | null;
	}

	let { pendentes, minhasTarefas, hrefTarefas, favoritos }: Props = $props();

	const hrefFavoritos = $derived(favoritos ? `${base}/colecoes/${favoritos.id}` : `${base}/colecoes`);

	function rotuloComNumero(nome: string, numero: number | null): string {
		return numero === null ? nome : `${nome}, ${formatarContagem(numero)}`;
	}
</script>

<ul class="lista" aria-label="Atalhos">
	<li>
		<a
			class="linha"
			href={`${base}/projetos/pendentes`}
			aria-label={rotuloComNumero('Pendentes', pendentes)}
		>
			<svg class="ico alerta" viewBox="0 0 24 24" aria-hidden="true">
				<path
					d="M10.4 4.2a1.8 1.8 0 0 1 3.2 0l7.3 13a1.8 1.8 0 0 1-1.6 2.7H4.7a1.8 1.8 0 0 1-1.6-2.7zM12 9.5v4.2M12 16.6v.1"
				/>
			</svg>
			<span class="corpo">
				<span class="nome">Pendentes</span>
				{#if pendentes !== null}<span class="qtd">{formatarContagem(pendentes)}</span>{/if}
				{@render seta()}
			</span>
		</a>
	</li>
	<li>
		<a class="linha" href={hrefTarefas} aria-label={rotuloComNumero('Minhas tarefas', minhasTarefas)}>
			<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
				<path
					d="M6.5 3h7.2L18.5 8v11a2 2 0 0 1-2 2h-10a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM13.5 3v5h5M8.5 13h7M8.5 16.5h4.5"
				/>
			</svg>
			<span class="corpo">
				<span class="nome">Minhas tarefas</span>
				{#if minhasTarefas !== null}<span class="qtd">{formatarContagem(minhasTarefas)}</span>{/if}
				{@render seta()}
			</span>
		</a>
	</li>
	<li>
		<a
			class="linha"
			href={hrefFavoritos}
			aria-label={rotuloComNumero('Favoritos', favoritos?.projetos ?? null)}
		>
			<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
				<path d="m12 3.5 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" />
			</svg>
			<span class="corpo">
				<span class="nome">Favoritos</span>
				{#if favoritos}<span class="qtd">{formatarContagem(favoritos.projetos)}</span>{/if}
				{@render seta()}
			</span>
		</a>
	</li>
</ul>

{#snippet seta()}
	<svg class="seta" viewBox="0 0 7 12" aria-hidden="true">
		<path
			d="m1 1 5 5-5 5"
			fill="none"
			stroke="currentColor"
			stroke-width="1.8"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
	</svg>
{/snippet}

<style>
	/* Medidas do desenho aprovado; a distância até o cartão de cima cresce com a
	   sobra da tela (`--e`). */
	.lista {
		margin: calc(12px + var(--e) * 0.15) 0 0;
		padding: 0 16px;
		list-style: none;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
	}
	/* A linha ocupa a largura toda do cartão (margem negativa) para o toque
	   acender a faixa inteira; o conteúdo fica no lugar pelo padding. */
	.linha {
		min-height: 50px;
		margin: 0 -16px;
		padding: 0 16px;
		display: flex;
		align-items: center;
		gap: 12px;
		color: var(--ds-color-neutral-900);
		text-decoration: none;
	}
	li:first-child .linha {
		border-radius: 16px 16px 0 0;
	}
	li:last-child .linha {
		border-radius: 0 0 16px 16px;
	}
	.linha:active {
		background: var(--ds-color-neutral-100);
	}
	.linha:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
	}
	.ico {
		flex: none;
		width: 22px;
		height: 22px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
		color: var(--ds-color-primary-600);
	}
	.ico.alerta {
		color: var(--ds-color-danger-600);
	}
	/* O fio entre as linhas começa no texto (não sob o ícone), como no iOS. */
	.corpo {
		flex: 1;
		min-width: 0;
		align-self: stretch;
		display: flex;
		align-items: center;
		gap: 8px;
		box-shadow: inset 0 var(--fio-largura) 0 var(--fio-mobile);
	}
	li:first-child .corpo {
		box-shadow: none;
	}
	.nome {
		flex: 1;
		min-width: 0;
		font-size: 17px;
		line-height: 20px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.qtd {
		flex: none;
		font-size: 17px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.seta {
		flex: none;
		width: 7px;
		height: 12px;
		color: var(--ds-color-neutral-400);
	}
</style>
