<script lang="ts">
	/**
	 * Topo de toda tela do celular que não é o Início: a seta de voltar e o
	 * título SEMPRE na mesma linha (a seta nunca fica sozinha) e, à direita, as
	 * ações da tela (estrela, "⋯").
	 *
	 * Título fixo de página ("Projetos") em 28; com `nome`, o que a pessoa
	 * escreveu (projeto, coleção, usuário) em 22, até 3 linhas; `codigo` põe o
	 * ID dele antes, em cinza ("3 - Painel DEGASE", como em Pendentes), e a letra
	 * diminui um pouco se uma palavra teria de ser partida ou se assim o nome
	 * aparece inteiro (`ajustarTitulo`). `detalhe` é a linha cinza de baixo; `icone`
	 * entra entre a seta e o título. `titulo` nulo = carregando (faixas cinza no
	 * lugar, `linhasCinza` delas, na altura das linhas do nome).
	 *
	 * A tela começa em `--topo-titulo-mobile` (abaixo do desfoque da barra de
	 * status, kit).
	 *
	 * Exemplo:
	 *   <TopoMobile titulo="Projetos" voltar={{ rotulo: 'Voltar para o Início', href: `${base}/dashboard` }} />
	 */
	import type { Snippet } from 'svelte';
	import { ajustarTitulo } from '$lib/actions/ajustarTitulo';
	import { trechosDoNome } from '$lib/utils/tituloDoTopo';
	import BotaoIconeMobile from './BotaoIconeMobile.svelte';

	interface Props {
		titulo: string | null;
		/** Id do título, para `aria-labelledby`. */
		tituloId?: string;
		voltar: { rotulo: string; href?: string; onToque?: () => void };
		nome?: boolean;
		/** ID do que o título nomeia, na mesma linha dele. */
		codigo?: number;
		icone?: Snippet;
		/** Carregando: quantas linhas o nome deve ocupar. */
		linhasCinza?: number;
		detalhe?: Snippet;
		acoes?: Snippet;
	}

	let { titulo, tituloId, voltar, nome = false, codigo, icone, linhasCinza = 1, detalhe, acoes }: Props = $props();

	const trechos = $derived(codigo === undefined || titulo === null ? null : trechosDoNome(titulo));
	let comCodigo = $state<HTMLElement>();

	$effect(() => {
		// `trechos`: nome editado mede de novo.
		if (comCodigo && trechos) return ajustarTitulo(comCodigo);
	});
</script>

<div class="topo-mobile" class:alto={Boolean(icone || detalhe)}>
	<BotaoIconeMobile icone="voltar" rotulo={voltar.rotulo} href={voltar.href} onToque={voltar.onToque} />
	{#if icone}<span class="icone">{@render icone()}</span>{/if}
	<div class="textos">
		{#if titulo === null}
			{#each { length: linhasCinza } as _, linha (linha)}
				<span class="cinza" class:nome class:inteira={linha < linhasCinza - 1} aria-hidden="true"></span>
			{/each}
		{:else if trechos}
			<h1 class="titulo com-codigo" class:nome id={tituloId} bind:this={comCodigo}>
				<span class="inicio"><span class="codigo">{codigo}</span>{'\u00a0-\u00a0'}</span
				>{#each trechos as { texto, hifen, depoisDaBarra }}{#if depoisDaBarra}<wbr />{/if}{#if hifen}<span
							class="comprida">{texto}</span
						>{:else}{texto}{/if}{/each}
			</h1>
		{:else}
			<h1 class="titulo" class:nome id={tituloId}>{titulo}</h1>
		{/if}
		{#if detalhe}<div class="detalhe">{@render detalhe()}</div>{/if}
	</div>
	{#if acoes}<div class="acoes">{@render acoes()}</div>{/if}
</div>

<style>
	/* `flex-start`: com título em mais linhas, seta e ações ficam na altura da 1ª
	   (`--linha` = a altura que centra os círculos de 36). */
	.topo-mobile {
		--linha: 36px;
		display: flex;
		align-items: flex-start;
		gap: 12px;
	}
	.topo-mobile.alto {
		--linha: 56px;
	}
	.topo-mobile > :global(.botao),
	.acoes {
		margin-top: calc((var(--linha) - 36px) / 2);
	}
	/* A imagem tem folga transparente em volta: o vão dos lados encolhe. */
	.icone {
		flex: none;
		display: block;
		margin: 0 -6px;
	}
	.icone :global(img) {
		display: block;
	}
	.textos {
		flex: 1;
		min-width: 0;
		min-height: var(--linha);
		display: flex;
		flex-direction: column;
		justify-content: center;
	}
	.titulo {
		margin: 0;
		font-size: 28px;
		line-height: 34px;
		font-weight: 700;
		letter-spacing: 0;
		overflow-wrap: anywhere;
	}
	/* `--corpo` vem de `ajustarTitulo`, só no título com ID. */
	.titulo.nome {
		font-size: var(--corpo, 22px);
		line-height: calc(var(--corpo, 22px) + 5px);
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	/* Entra 4 no vão das ações: "2406 - Desenvolvimento" passava por 1 px. */
	.com-codigo {
		margin-right: -4px;
	}
	/* O ID vai preso à 1ª palavra: solto, uma comprida desceria e o deixaria sozinho
	   na 1ª linha. O espaço que não quebra não basta: depois do "-" a linha quebra. */
	.inicio {
		white-space: nowrap;
	}
	/* Último recurso: a palavra não cabe nem na letra menor. */
	.titulo:global(.com-hifen) .comprida {
		-webkit-hyphens: auto;
		hyphens: auto;
	}
	/* O tom do ID em Pendentes e nas linhas (`codigo` da LinhaLista). */
	.codigo {
		color: var(--ds-color-neutral-500);
		font-weight: 500;
		font-variant-numeric: tabular-nums;
	}
	/* Tela estreita (iPhone SE antigo): a palavra longa cabe inteira. */
	@media (max-width: 359px) {
		.titulo.nome {
			font-size: var(--corpo, 18px);
			line-height: calc(var(--corpo, 18px) + 5px);
		}
	}
	.detalhe {
		margin-top: 2px;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.cinza {
		width: 60%;
		height: 20px;
		border-radius: 6px;
		background: var(--ds-color-neutral-200);
	}
	/* Faixa de 20 na entrelinha de 27 do nome. */
	.cinza.nome {
		margin: 3.5px 0;
	}
	.cinza.inteira {
		width: 96%;
	}
	/* 12 entre os círculos de 36: os alvos de toque não se sobrepõem. */
	.acoes {
		flex: none;
		display: flex;
		align-items: center;
		gap: 12px;
	}
</style>
