<script lang="ts">
	/**
	 * Topo de toda tela do celular que não é o Início: a seta de voltar e o
	 * título SEMPRE na mesma linha (a seta nunca fica sozinha) e, à direita, as
	 * ações da tela (estrela, "⋯").
	 *
	 * Título fixo de página ("Projetos") em 28; com `nome`, o que a pessoa
	 * escreveu (projeto, coleção, usuário) em 22, até 3 linhas; `codigo` põe o
	 * ID dele antes, em cinza ("3 - Painel DEGASE", como em Pendentes). `detalhe`
	 * é a linha cinza de baixo; `icone` entra entre a seta e o título. `titulo`
	 * nulo = carregando (faixa cinza no lugar).
	 *
	 * A tela começa em `--topo-titulo-mobile` (abaixo do desfoque da barra de
	 * status, kit).
	 *
	 * Exemplo:
	 *   <TopoMobile titulo="Projetos" voltar={{ rotulo: 'Voltar para o Início', href: `${base}/dashboard` }} />
	 */
	import type { Snippet } from 'svelte';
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
		detalhe?: Snippet;
		acoes?: Snippet;
	}

	let { titulo, tituloId, voltar, nome = false, codigo, icone, detalhe, acoes }: Props = $props();

	// O ID vai preso à 1ª palavra: solto, uma palavra comprida desceria e o deixaria
	// sozinho na 1ª linha. A que não cabe ao lado dele quebra com hífen (`.inicio`).
	const nomeLimpo = $derived((titulo ?? '').trim());
	const fimDaPrimeira = $derived(nomeLimpo.search(/\s|$/));
</script>

<div class="topo-mobile" class:alto={Boolean(icone || detalhe)}>
	<BotaoIconeMobile icone="voltar" rotulo={voltar.rotulo} href={voltar.href} onToque={voltar.onToque} />
	{#if icone}<span class="icone">{@render icone()}</span>{/if}
	<div class="textos">
		{#if titulo === null}
			<span class="cinza" aria-hidden="true"></span>
		{:else}
			<h1 class="titulo" class:nome id={tituloId}>
				{#if codigo === undefined}{titulo}{:else}<span class="inicio"
						><span class="codigo">{codigo}</span>{'\u00a0-\u00a0'}{nomeLimpo.slice(0, fimDaPrimeira)}</span
					>{nomeLimpo.slice(fimDaPrimeira)}{/if}
			</h1>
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
	.titulo.nome {
		font-size: 22px;
		line-height: 27px;
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.inicio {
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
			font-size: 18px;
			line-height: 23px;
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
	/* 12 entre os círculos de 36: os alvos de toque não se sobrepõem. */
	.acoes {
		flex: none;
		display: flex;
		align-items: center;
		gap: 12px;
	}
</style>
