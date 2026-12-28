<script lang="ts">
	/**
	 * Vazio dentro do cartão da lista no app mobile (desenho 3C de 05/12/2026).
	 *
	 * - Cheio (padrão): o cartão branco aparece mesmo sem itens, com ícone 40
	 *   neutral-400 e a frase 15 neutral-600 centralizados (mínimo 164 de
	 *   altura); embaixo, separada por fio, a linha de ação ("Nova tarefa +").
	 *   Ex.: projeto sem nenhuma tarefa / sem nenhuma etapa.
	 * - Leve (`leve`): uma linha só, ícone 22 + frase, e a ação sem "+"
	 *   ("Limpar filtros"). Ex.: o filtro não achou nada.
	 *
	 * Sem `acao` (ex.: quem não pode criar), fica só o ícone e a frase.
	 * `outraAcao` acrescenta uma 2ª linha, sem "+", abaixo da primeira (ex.: o
	 * "Limpar filtros" dos Modelos de Etapas).
	 * `acaoPrincipal` (só no cheio) põe um botão largo azul embaixo da frase, para
	 * o vazio com um começo recomendado; a `acao` fica de 2ª opção, na linha (o
	 * vazio de Etapas: "Importar modelo" e "Nova etapa").
	 * `titulo` (só no cheio) põe uma frase 17 semibold acima do texto, para
	 * vazios de duas linhas como os da tela Busca.
	 *
	 * Exemplo:
	 *   <CartaoVazio icone="documento" texto="Nenhuma tarefa neste projeto."
	 *     acao={{ rotulo: 'Nova tarefa', aoTocar: onNovaTarefa, abreDialogo: true }} />
	 *   <CartaoVazio leve icone="check" texto="Nenhuma tarefa finalizada."
	 *     acao={{ rotulo: 'Limpar filtros', aoTocar: limpar }} />
	 *   <CartaoVazio icone="busca" titulo="Nenhuma referência encontrada" texto="Nada corresponde a …" />
	 */
	import type { Snippet } from 'svelte';
	import BotaoMostrarFolha from './BotaoMostrarFolha.svelte';
	import LinhaAcaoMobile from './LinhaAcaoMobile.svelte';
	import type { AcaoDoVazio, IconeDoVazio } from './tipos';

	interface Props {
		texto: string;
		/** Ícone do kit; dispensado quando a tela traz o seu em `iconeProprio`. */
		icone?: IconeDoVazio;
		/** Ícone da própria tela no lugar dos do kit (ex.: o de Órgãos do menu), 40 no cheio. */
		iconeProprio?: Snippet;
		leve?: boolean;
		acao?: AcaoDoVazio;
		/** Frase de destaque acima do texto (só no cheio). */
		titulo?: string;
		/** Botão largo azul embaixo da frase, só no cheio (ex.: "Importar modelo"). */
		acaoPrincipal?: AcaoDoVazio;
		/** 2ª ação, em texto, abaixo da primeira (ex.: "Limpar filtros"). */
		outraAcao?: AcaoDoVazio;
	}

	let {
		texto,
		icone = 'documento',
		iconeProprio,
		leve = false,
		acao,
		titulo,
		acaoPrincipal,
		outraAcao
	}: Props = $props();

	const tamanho = $derived(leve ? 22 : 40);
</script>

{#snippet desenho()}
	<svg class="icone" viewBox="0 0 24 24" width={tamanho} height={tamanho} aria-hidden="true">
		{#if icone === 'documento'}
			<path d="M6.5 3h7.2L18.5 8v11a2 2 0 0 1-2 2h-10a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM13.5 3v5h5M8.5 13h7M8.5 16.5h4.5" />
		{:else if icone === 'etapas'}
			<circle cx="6" cy="6.5" r="1.8" />
			<circle cx="6" cy="12" r="1.8" />
			<circle cx="6" cy="17.5" r="1.8" />
			<path d="M10.5 6.5H20M10.5 12H20M10.5 17.5H20" />
		{:else if icone === 'check'}
			<path class="grosso" d="M5 12.5 9.8 17 19 7.5" />
		{:else if icone === 'busca'}
			<circle cx="10.5" cy="10.5" r="6.5" />
			<path d="m15.5 15.5 5 5" />
		{:else if icone === 'sino'}
			<!-- O mesmo sino de traço do topo do Início. -->
			<path
				d="M12 3.2a6 6 0 0 1 6 6v4.6l1.7 2.6c.3.5 0 1.1-.6 1.1H4.9c-.6 0-.9-.6-.6-1.1L6 13.8V9.2a6 6 0 0 1 6-6zM9.8 20.2a2.4 2.4 0 0 0 4.4 0"
			/>
		{:else}
			<path d="M3.5 8h8.5M17 8h3.5M3.5 16h3M12 16h8.5" />
			<circle cx="14.5" cy="8" r="2.5" />
			<circle cx="9.5" cy="16" r="2.5" />
		{/if}
	</svg>
{/snippet}

<div class="cartao">
	{#if leve}
		<div class="linha-leve">{@render desenho()}<p>{texto}</p></div>
	{:else}
		<div class="corpo">
			{#if iconeProprio}{@render iconeProprio()}{:else}{@render desenho()}{/if}
			{#if titulo}<p class="titulo">{titulo}</p>{/if}
			<p>{texto}</p>
			{#if acaoPrincipal}
				<div class="principal">
					<BotaoMostrarFolha
						rotulo={acaoPrincipal.rotulo}
						abreDialogo={acaoPrincipal.abreDialogo ?? false}
						onAcionar={acaoPrincipal.aoTocar}
					/>
				</div>
			{/if}
		</div>
	{/if}
	{#if acao}
		<LinhaAcaoMobile
			rotulo={acao.rotulo}
			mais={!leve}
			fioAcima
			abreDialogo={acao.abreDialogo ?? false}
			onAcionar={acao.aoTocar}
		/>
	{/if}
	{#if outraAcao}
		<LinhaAcaoMobile
			rotulo={outraAcao.rotulo}
			mais={false}
			fioAcima
			abreDialogo={outraAcao.abreDialogo ?? false}
			onAcionar={outraAcao.aoTocar}
		/>
	{/if}
</div>

<style>
	.cartao {
		display: flex;
		flex-direction: column;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	.corpo {
		min-height: 164px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 10px;
		padding: 24px 16px;
		text-align: center;
	}
	.linha-leve {
		min-height: 50px;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 16px;
	}
	p {
		margin: 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	/* O texto encosta no título (4) e o par fica a 10 do ícone, como a frase sozinha. */
	p.titulo {
		margin-bottom: -6px;
		font-size: 17px;
		line-height: 22px;
		font-weight: 600;
		color: var(--ds-color-neutral-900);
	}
	/* 20 da frase ao botão (10 do `gap` + 10); embaixo sobra o respiro do corpo. */
	.principal {
		width: 100%;
		margin-top: 10px;
	}
	.icone {
		flex: none;
		color: var(--ds-color-neutral-400);
		fill: none;
		stroke: currentColor;
		stroke-width: 1.4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.linha-leve .icone {
		stroke-width: 1.8;
	}
	.icone .grosso {
		stroke-width: 2.4;
	}
</style>
