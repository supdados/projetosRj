<script lang="ts">
	/**
	 * Observação no Resumo do projeto (celular): o começo do texto formatado, até 200px, com um
	 * degradê quando há mais. Tocar no cartão, ou no botão ao lado do título, abre a tela cheia
	 * (`ObservacaoTelaCheia`); tocar numa menção leva ao item.
	 *
	 * Exemplo:
	 *   <ObservacaoCartao {viva} {itens} pausada={coberta} onAbrir={abrir} onMencao={irParaMencao} />
	 */
	import TituloDoGrupo from '$lib/components/mobile/TituloDoGrupo.svelte';
	import AvisoDaGravacao from '$lib/observacao/AvisoDaGravacao.svelte';
	import ObservacaoLeitura from '$lib/observacao/ObservacaoLeitura.svelte';
	import { iconeDeTraco, TRACOS } from '$lib/observacao/comandos';
	import { documentoVazio, VAZIO_DA_OBSERVACAO } from '$lib/observacao/documento';
	import { fimDoTexto } from '$lib/observacao/mencoesNaTela';
	import type { ObservacaoViva } from '$lib/observacao/observacaoViva.svelte';
	import type { ItemDeMencao, RefDaMencao } from '$lib/observacao/tipos';

	interface Props {
		viva: ObservacaoViva;
		itens: readonly ItemDeMencao[];
		/** Escondido pela tela cheia: não redesenha o texto a cada tecla nem repete o aviso dela. */
		pausada: boolean;
		onAbrir: () => void;
		onMencao: (ref: RefDaMencao) => void;
	}

	let { viva, itens, pausada, onAbrir, onMencao }: Props = $props();

	const TITULO_ID = 'projeto-resumo-observacao';
	const vazia = $derived(documentoVazio(viva.doc));

	let rolo = $state<HTMLElement | null>(null);
	let temMais = $state(false);

	// O texto, os nomes dos itens e a largura (girar a tela) mudam o corte.
	$effect(() => {
		if (!rolo || pausada) return;
		void viva.doc;
		void itens;
		const caixa = rolo;
		const medir = (): void => {
			temMais = fimDoTexto(caixa) > caixa.getBoundingClientRect().bottom + 2;
		};
		medir();
		const observador = new ResizeObserver(medir);
		observador.observe(caixa);
		return () => observador.disconnect();
	});
</script>

<section class="secao" aria-labelledby={TITULO_ID}>
	<div class="titulo">
		<TituloDoGrupo id={TITULO_ID} rotulo="Observação" />
		<button type="button" class="expandir" aria-label="Expandir observação" aria-haspopup="dialog" onclick={onAbrir}>
			{@html iconeDeTraco(TRACOS.crescer, 20)}
		</button>
	</div>
	{#if !pausada}<div class="aviso"><AvisoDaGravacao {viva} /></div>{/if}
	<!-- O toque no cartão é atalho; teclado e leitor de tela abrem pelo botão do título. -->
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div class="cartao" onclick={onAbrir}>
		{#if vazia}
			<p class="vazio">{VAZIO_DA_OBSERVACAO}</p>
		{:else}
			<div class="rolo" class:tem-mais={temMais} bind:this={rolo}>
				{#if !pausada}
					<ObservacaoLeitura doc={viva.doc} {itens} aoClicarMencao={onMencao} idDoRotulo={TITULO_ID} />
				{/if}
			</div>
		{/if}
	</div>
</section>

<style>
	/* 24 em volta da seção com título, como as outras do Resumo. */
	.secao {
		margin-top: 12px;
	}
	.titulo {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 32px;
		margin-bottom: 8px;
	}
	.titulo :global(.titulo-grupo) {
		margin: 0;
	}
	/* Alvo de 44 sem empurrar o título. */
	.expandir {
		flex: none;
		width: 44px;
		height: 44px;
		display: flex;
		align-items: center;
		justify-content: center;
		margin: -6px -8px -6px 0;
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--ds-color-primary-600);
	}
	.expandir:active {
		opacity: 0.6;
	}
	.expandir:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 12px;
	}
	.aviso {
		--aviso-letra: 15px;
		--aviso-botao: 44px;
	}
	/* A frase na largura toda e os botões lado a lado embaixo. */
	.aviso > :global(div > p) {
		flex-basis: 100%;
	}
	.aviso > :global(*) {
		margin-bottom: 8px;
	}
	.cartao {
		padding: 14px 16px;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
		cursor: pointer;
	}
	.cartao:active {
		background: var(--ds-color-neutral-50);
	}
	.vazio {
		margin: 0;
		font-size: 17px;
		line-height: 22px;
		color: var(--texto-suave-mobile);
	}
	.rolo {
		--obs-fonte: 17px;
		--obs-linha: 24px;
		--obs-titulo: 19px;
		--obs-titulo-linha: 26px;
		--obs-recuo: 20px;
		--obs-recuo-num: 26px;
		--obs-caixinha: 20px;
		--obs-vao: 10px;
		--obs-icone: 16px;
		--obs-arte: 18px;
		--obs-feito: var(--texto-suave-mobile);
		max-height: 200px;
		overflow: hidden;
	}
	.rolo.tem-mais {
		--corte: linear-gradient(#000 calc(100% - 72px), rgb(0 0 0 / 0.55) calc(100% - 36px), transparent);
		-webkit-mask-image: var(--corte);
		mask-image: var(--corte);
	}
</style>
