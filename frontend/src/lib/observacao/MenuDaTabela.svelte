<script lang="ts">
	/**
	 * O que se faz com a tabela em que está o cursor: uma fileira para a linha, outra para a coluna e,
	 * separado, apagar tudo. No computador os botões são só ícone, com o nome numa dica; no celular,
	 * que não tem dica, o nome curto vai embaixo.
	 *
	 * O foco continua no texto até a primeira seta, que entra no menu.
	 *
	 * Exemplo:
	 *   <MenuDaTabela tamanho={estado.tabela} onAcao={(acao) => editor.mudarTabela(acao)} onFechar={fechar} />
	 */
	import { iconeDaTabela } from './comandos';
	import {
		GRUPOS_DA_TABELA,
		podeNaTabela,
		vizinhaNoMenu,
		type AcaoDaTabela,
		type TamanhoDaTabela
	} from './tabela';

	interface Props {
		tamanho: TamanhoDaTabela | null;
		celular?: boolean;
		onAcao: (acao: AcaoDaTabela) => void;
		/** Esc com o foco no menu: fecha, e o cursor volta ao texto. */
		onFechar: () => void;
	}

	let { tamanho, celular = false, onAcao, onFechar }: Props = $props();

	const lado = $derived(celular ? 22 : 16);
	let menu = $state<HTMLElement | null>(null);

	function acionar(acao: AcaoDaTabela): void {
		if (podeNaTabela(tamanho, acao)) onAcao(acao);
	}

	/** O botão do menu com o foco, se algum. */
	function focada(): AcaoDaTabela | null {
		const ativo = document.activeElement;
		if (!(ativo instanceof HTMLElement) || !menu?.contains(ativo)) return null;
		return (ativo.dataset.acao as AcaoDaTabela | undefined) ?? null;
	}

	function teclar(evento: KeyboardEvent): void {
		if (evento.isComposing || evento.ctrlKey || evento.metaKey || evento.altKey || evento.shiftKey) return;
		const de = focada();
		const para = vizinhaNoMenu(de, evento.key);
		if (!para && !(de && evento.key === 'Escape')) return;
		evento.preventDefault();
		evento.stopPropagation();
		if (para) menu?.querySelector<HTMLElement>(`[data-acao="${para}"]`)?.focus();
		else onFechar();
	}
</script>

<svelte:window onkeydowncapture={teclar} />

<div class="menu-da-tabela" class:celular role="group" aria-label="Tabela" bind:this={menu}>
	{#each GRUPOS_DA_TABELA as { titulo, itens }, fileira (titulo)}
		<div class="fileira" role="group" aria-label={titulo}>
			<b aria-hidden="true">{titulo}</b>
			{#each itens as { acao, nome, curto } (acao)}
				<button
					type="button"
					class:apaga={acao.startsWith('apagar')}
					data-acao={acao}
					aria-label={nome}
					aria-disabled={!podeNaTabela(tamanho, acao) || undefined}
					onclick={() => acionar(acao)}
				>
					{@html iconeDaTabela(acao, lado)}
					{#if celular}
						<span aria-hidden="true">{curto}</span>
					{:else}
						<!-- A de baixo abre para baixo: em cima, taparia os ícones da outra fileira. -->
						<span class="dica" class:embaixo={fileira > 0} aria-hidden="true">{nome}</span>
					{/if}
				</button>
			{/each}
		</div>
	{/each}
	<button type="button" class="tudo apaga" data-acao="apagarTabela" onclick={() => acionar('apagarTabela')}>
		{@html iconeDaTabela('apagarTabela', lado)}Apagar tabela
	</button>
</div>

<style>
	.fileira {
		display: grid;
		grid-template-columns: 58px repeat(3, 38px);
		align-items: center;
		gap: 4px;
		margin-bottom: 4px;
	}
	b {
		padding-left: 8px;
		color: var(--ds-color-text-label);
		font-size: 12px;
		font-weight: 600;
	}
	button {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		height: 32px;
		padding: 0;
		border: 0;
		border-radius: 6px;
		background: transparent;
		color: var(--ds-color-text-secondary);
		font: inherit;
		font-size: 13px;
		font-weight: 500;
		white-space: nowrap;
		cursor: pointer;
		touch-action: manipulation;
	}
	button :global(svg) {
		display: block;
		flex: none;
	}
	button:not(.apaga) :global(.muda) {
		color: var(--ds-color-text-brand);
	}
	button:focus-visible {
		outline: 2px solid var(--ds-color-border-brand);
		outline-offset: 1px;
	}
	.tudo {
		gap: 6px;
		width: 100%;
		margin-top: 6px;
		border-top: 1px solid var(--ds-color-border-faint);
		border-radius: 0 0 6px 6px;
	}
	:global([data-theme='dark']) .tudo {
		border-color: var(--ds-color-border-base);
	}
	@media (hover: hover) {
		button:hover {
			background: var(--ds-color-surface-chip);
			color: var(--ds-color-text-primary);
		}
		.apaga:hover {
			background: var(--ds-color-wash-danger);
			color: var(--ds-color-text-danger);
		}
	}
	.apaga:focus-visible {
		color: var(--ds-color-text-danger);
	}
	button[aria-disabled='true'],
	button[aria-disabled='true'] :global(.muda) {
		background: none;
		color: var(--ds-color-text-faint);
		cursor: default;
	}

	/* A mesma dica do cronograma das coleções. */
	.dica {
		position: absolute;
		bottom: calc(100% + 6px);
		left: 50%;
		z-index: 1;
		visibility: hidden;
		width: max-content;
		padding: 4px 8px;
		border: 1px solid var(--ds-color-border-base);
		border-radius: 6px;
		background: var(--ds-color-surface-raised);
		box-shadow: 0 4px 14px rgb(28 30 33 / 0.16);
		color: var(--ds-color-text-primary);
		font-size: 12px;
		line-height: 16px;
		opacity: 0;
		pointer-events: none;
		transform: translateX(-50%);
		transition: opacity 120ms;
	}
	.dica.embaixo {
		top: calc(100% + 6px);
		bottom: auto;
	}
	button:focus-visible > .dica {
		visibility: visible;
		opacity: 1;
	}
	@media (hover: hover) {
		button:hover > .dica {
			visibility: visible;
			opacity: 1;
		}
	}

	.celular .fileira {
		grid-template-columns: 64px repeat(3, 1fr);
		margin-bottom: 6px;
	}
	.celular b {
		padding-left: 4px;
		font-size: 15px;
		font-weight: 400;
	}
	.celular button {
		height: 52px;
		border-radius: 10px;
	}
	.celular .fileira button {
		flex-direction: column;
		gap: 3px;
		font-size: 12px;
		line-height: 15px;
	}
	.celular button:active {
		background: var(--ds-color-surface-chip);
	}
	.celular .tudo {
		height: 44px;
		margin-top: 0;
		border-top: 1px solid var(--ds-color-border-faint);
		border-radius: 0;
		font-size: 15px;
	}
</style>
