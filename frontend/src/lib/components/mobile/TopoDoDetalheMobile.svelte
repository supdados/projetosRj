<script lang="ts">
	/**
	 * Cabeçalho em cartão do detalhe da TAREFA e da ETAPA no celular (proposta
	 * "5 + 7 + 6", aprovada em 07/12/2026): tarefa e etapa ficam com o mesmo topo.
	 *
	 * - 1ª linha (28, a altura da pílula): o código em 13 maiúsculas, sem ícone
	 *   (ajuste de 07/12/2026), alinhado ao nome ("Tarefa #561", "Etapa 3.19")
	 *   e, à direita, a situação (snippet `pilula`, em geral uma `PilulaSituacao`).
	 * - ETAPA (`comNome`, padrão): o nome tirado do próprio texto
	 *   (`mancheteDoTexto`: chapéu do " | " em 13 maiúsculas, nome 17 semibold
	 *   SEMPRE inteiro) e o resto do texto em 17 regular neutral-700, que
	 *   esmaece depois de 3 linhas. TAREFA (`comNome={false}`, pedido do usuário
	 *   de 07/12/2026): o texto como foi gravado, todo em 17 regular
	 *   neutral-900, sem nome nem chapéu, esmaecendo depois de 4 linhas
	 *   (`textoDoTopo`). Só quando o texto passa do corte aparece "Ler mais":
	 *   ele abre o texto INTEIRO no próprio cartão
	 *   (quebras de linha de quem escreveu) e vira "Ler menos", o mesmo par do
	 *   Resumo do projeto (`ProjetoResumo`). O topo do cartão fica onde estava
	 *   (`rolagemAoAlternarTexto`); recolher com o topo acima da tela traz o
	 *   topo de volta. O estado aberto é deste componente: quem troca de item
	 *   remonta com `{#key}` e o texto volta recolhido.
	 * - Pé com fio: pasta + projeto, e o código da etapa (`codigoNoPe`, chip
	 *   "3.19") ou a posição (`posicaoNoPe`, "10 de 14"). Com `onPe` o pé vira
	 *   botão com chevron; com `setas`, as setas ‹ › da etapa vizinha (nas
	 *   pontas, a seta fica apagada).
	 *
	 * É só exibição: o texto gravado não muda. Sem nome (tarefa, ou etapa sem
	 * corte natural), o texto inteiro é o corpo e o título acessível é o código.
	 *
	 * Exemplo:
	 *   <TopoDoDetalheMobile codigo="Tarefa #561" texto={detalhe.descricao} comNome={false}
	 *     projeto="Painel DEGASE" codigoNoPe="3.19" onPe={abrirEtapa}>
	 *     {#snippet pilula()}<PilulaSituacao tipo="tarefa" … />{/snippet}
	 *   </TopoDoDetalheMobile>
	 */
	import { tick, type Snippet } from 'svelte';
	import AppIcon from '$lib/components/AppIcon.svelte';
	import { rolagemAoAlternarTexto, textoDoTopo, type SetaDoTopo } from '$lib/utils/topoDoDetalheMobile';

	interface Props {
		codigo: string;
		texto: string | null;
		/** `false` = texto como foi gravado, num estilo só, sem nome derivado (tarefa). */
		comNome?: boolean;
		/** Id do título (nome ou, sem nome, o código), para `aria-labelledby`. */
		tituloId?: string;
		projeto: string;
		codigoNoPe?: string | null;
		posicaoNoPe?: string | null;
		onPe?: () => void;
		setas?: { anterior: SetaDoTopo | null; proxima: SetaDoTopo | null } | null;
		/** A situação à direita do código (`PilulaSituacao`). */
		pilula: Snippet;
	}

	let {
		codigo,
		texto,
		comNome = true,
		tituloId,
		projeto,
		codigoNoPe = null,
		posicaoNoPe = null,
		onPe,
		setas = null,
		pilula
	}: Props = $props();

	const manchete = $derived(textoDoTopo(texto, comNome));
	let cartaoEl = $state<HTMLElement | null>(null);
	let corpoEl = $state<HTMLParagraphElement | null>(null);
	let cortado = $state(false);
	let expandido = $state(false);

	// "Ler mais" só quando o resto passa das 3 linhas (medido: a largura muda o corte).
	// Aberto, a medida fica a de antes de abrir; ao recolher, mede de novo.
	$effect(() => {
		const el = corpoEl;
		if (!el) {
			cortado = false;
			return;
		}
		void manchete.corpo;
		const medir = (): void => {
			if (expandido) return;
			cortado = el.scrollHeight > el.clientHeight + 1;
		};
		medir();
		const observador = new ResizeObserver(medir);
		observador.observe(el);
		return () => observador.disconnect();
	});

	/** Abre ou recolhe o texto no cartão sem o topo do cartão sair do lugar. */
	async function alternarTexto(): Promise<void> {
		const cartao = cartaoEl;
		if (!cartao) return;
		const topoAntes = cartao.getBoundingClientRect().top;
		expandido = !expandido;
		await tick();
		const ajuste = rolagemAoAlternarTexto({
			topoAntes,
			topoDepois: cartao.getBoundingClientRect().top,
			recolheu: !expandido,
			margem: parseFloat(getComputedStyle(cartao).scrollMarginTop) || 0
		});
		if (ajuste !== 0) window.scrollBy(0, ajuste);
	}
</script>

{#snippet seta(alvo: SetaDoTopo | null, direcao: 'anterior' | 'proxima')}
	<button
		type="button"
		class="seta"
		aria-label={alvo?.rotulo}
		aria-hidden={alvo ? undefined : 'true'}
		disabled={!alvo}
		onclick={() => alvo?.aoTocar()}
	>
		<svg viewBox="0 0 7 12" width="7" height="12" aria-hidden="true">
			<path
				d={direcao === 'anterior' ? 'M6 1 1 6l5 5' : 'M1 1l5 5-5 5'}
				fill="none"
				stroke="currentColor"
				stroke-width="1.8"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
		</svg>
	</button>
{/snippet}

{#snippet conteudoDoPe()}
	<span class="pasta"><AppIcon id="projetos" size={18} /></span>
	<span class="projeto">{projeto}</span>
	{#if codigoNoPe}
		<span class="ponto" aria-hidden="true">·</span>
		<span class="chip">{codigoNoPe}</span>
	{/if}
	{#if posicaoNoPe}<span class="posicao">· {posicaoNoPe}</span>{/if}
{/snippet}

<section class="topo-do-detalhe" bind:this={cartaoEl}>
	<div class="linha-do-codigo">
		<p class="codigo">{codigo}</p>
		<span class="situacao">{@render pilula()}</span>
	</div>

	{#if manchete.chapeu}<p class="chapeu">{manchete.chapeu}</p>{/if}
	{#if manchete.nome}
		<h1 class="nome" id={tituloId}>{manchete.nome}</h1>
	{:else}
		<h1 class="sr-only" id={tituloId}>{codigo}</h1>
	{/if}
	{#if manchete.corpo}
		<!-- Texto colado nas tags: com `pre-line`, quebra solta viraria linha em branco. -->
		<p class="corpo" class:sem-nome={!manchete.nome} class:cru={!comNome} class:cortado={cortado && !expandido} class:expandido bind:this={corpoEl}>{manchete.corpo}</p>
	{/if}
	{#if cortado || expandido}
		<button type="button" class="ler-mais" aria-expanded={expandido} onclick={alternarTexto}>
			{expandido ? 'Ler menos' : 'Ler mais'}
		</button>
	{/if}

	{#if onPe}
		<button type="button" class="pe interativo" onclick={onPe}>
			{@render conteudoDoPe()}
			<svg class="chevron" viewBox="0 0 7 12" width="7" height="12" aria-hidden="true">
				<path d="M1 1l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
			</svg>
		</button>
	{:else}
		<div class="pe">
			{@render conteudoDoPe()}
			{#if setas}
				<span class="setas">
					{@render seta(setas.anterior, 'anterior')}
					{@render seta(setas.proxima, 'proxima')}
				</span>
			{/if}
		</div>
	{/if}
</section>

<style>
	.topo-do-detalhe {
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		padding: 14px 16px 0;
		overflow: hidden;
		/* Recolher com o topo acima da tela traz o topo até aqui (abaixo da barra de status). */
		scroll-margin-top: calc(env(safe-area-inset-top) + 12px);
	}
	.linha-do-codigo {
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 28px;
	}
	.codigo {
		flex: 0 1 auto;
		min-width: 0;
		margin: 0;
		font-size: 13px;
		line-height: 16px;
		font-weight: 700;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--ds-color-neutral-600);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.situacao {
		flex: 0 1 auto;
		min-width: 0;
		display: flex;
		margin-left: auto;
	}
	.chapeu {
		margin: 10px 0 0;
		font-size: 13px;
		line-height: 18px;
		font-weight: 700;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--ds-color-neutral-600);
		overflow-wrap: anywhere;
	}
	.nome {
		margin: 10px 0 0;
		font-size: 17px;
		line-height: 24px;
		font-weight: 600;
		letter-spacing: 0;
		color: var(--ds-color-neutral-900);
		overflow-wrap: anywhere;
	}
	.chapeu + .nome {
		margin-top: 2px;
	}
	.corpo {
		max-height: 72px;
		margin: 4px 0 0;
		overflow: hidden;
		font-size: 17px;
		line-height: 24px;
		color: var(--ds-color-neutral-700);
		white-space: pre-line;
		overflow-wrap: anywhere;
	}
	.corpo.sem-nome {
		margin-top: 10px;
	}
	/* Tarefa: o texto todo é o conteúdo principal (cor de texto) e corta em 4
	   linhas, para o texto curto não parecer rodapé. */
	.corpo.cru {
		max-height: 96px;
		color: var(--ds-color-neutral-900);
	}
	.corpo.expandido {
		max-height: none;
	}
	/* Esmaece só quando corta: a última linha sumindo (42px de degradê). */
	.corpo.cortado {
		-webkit-mask-image: linear-gradient(to bottom, #000 30px, transparent 72px);
		mask-image: linear-gradient(to bottom, #000 30px, transparent 72px);
	}
	.corpo.cru.cortado {
		-webkit-mask-image: linear-gradient(to bottom, #000 54px, transparent 96px);
		mask-image: linear-gradient(to bottom, #000 54px, transparent 96px);
	}
	.ler-mais {
		position: relative;
		display: flex;
		align-items: center;
		min-height: 36px;
		margin-top: -6px;
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--ds-color-primary-600);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
	}
	.ler-mais::before {
		content: '';
		position: absolute;
		inset: -4px -8px;
	}
	.ler-mais:active {
		opacity: 0.6;
	}
	.pe {
		position: relative;
		width: calc(100% + 32px);
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 48px;
		margin: 10px -16px 0;
		padding: 0 16px;
		border: 0;
		background: transparent;
		color: var(--ds-color-neutral-600);
		font: inherit;
		font-size: 15px;
		line-height: 20px;
		text-align: left;
		white-space: nowrap;
	}
	.pe::before {
		content: '';
		position: absolute;
		top: 0;
		left: 16px;
		right: 0;
		height: 1px;
		background: var(--fio-mobile);
		transform: scaleY(var(--fio-escala));
		transform-origin: top;
	}
	.pe.interativo:active {
		background: var(--ds-color-neutral-50);
	}
	.pasta {
		flex: none;
		display: flex;
		color: var(--ds-color-neutral-500);
	}
	.projeto {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.ponto,
	.posicao {
		flex: none;
	}
	.chip {
		flex: none;
		display: inline-flex;
		align-items: center;
		height: 22px;
		padding: 0 7px;
		border-radius: 6px;
		background: var(--campo-mobile);
		color: var(--ds-color-neutral-700);
		font-size: 13px;
		line-height: 18px;
		font-weight: 600;
	}
	.chevron {
		flex: none;
		margin-left: auto;
		color: var(--ds-color-neutral-400);
	}
	.setas {
		flex: none;
		display: inline-flex;
		gap: 8px;
		margin-left: auto;
	}
	.seta {
		position: relative;
		width: 32px;
		height: 32px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 0;
		border: 1px solid var(--ds-color-neutral-200);
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		color: var(--ds-color-neutral-900);
	}
	/* Alvo de 44 sem mudar o círculo de 32. */
	.seta::before {
		content: '';
		position: absolute;
		inset: -6px -4px;
	}
	.seta:disabled {
		color: var(--ds-color-neutral-300);
	}
	.seta:not(:disabled):active {
		background: var(--ds-color-neutral-50);
	}
	.ler-mais:focus-visible,
	.seta:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
		border-radius: 16px;
	}
	.pe.interativo:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 0 0 16px 16px;
	}
</style>
