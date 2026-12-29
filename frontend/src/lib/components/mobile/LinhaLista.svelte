<script lang="ts">
	/**
	 * Linha de lista do app mobile (cartões de detalhes, atalhos, opções numa
	 * folha): ícone opcional, rótulo 17, valor 17 neutral-600 à direita e
	 * chevron 7×12 neutral-400; altura mínima 50; fio de 1 pixel físico (`--fio-mobile`)
	 * recuado na esquerda, que some na última linha do contêiner.
	 *
	 * Vira link com `href`, botão com `onEscolher`, ou texto parado sem os dois.
	 * Com `marcada` definido é uma opção de escolha única (`role="radio"`, o
	 * contêiner deve ter `role="radiogroup"`) e mostra o check quando marcada.
	 * Com `multipla`, a mesma linha é uma opção de escolha MÚLTIPLA
	 * (`role="checkbox"`, contêiner `role="group"`), com o mesmo check.
	 * Lado do ícone: `--linha-icone` (22). Recuo lateral: `--linha-x` (16 nos cartões; a `FolhaInferior` já usa 20).
	 * Com `rotuloInteiro`, o rótulo curto nunca corta e quem encolhe é o
	 * conteúdo da direita ("Responsáveis" + "Gustavo Pereir… +1").
	 *
	 * Exemplo:
	 *   <div class="cartao">
	 *     <LinhaLista rotulo="Prioridade" valor="Alta" tomValor="perigo" />
	 *     <LinhaLista rotulo="Etapa" valor="Nenhuma" onEscolher={abrirEtapas} />
	 *   </div>
	 */
	import type { Snippet } from 'svelte';

	interface Props {
		rotulo: string;
		valor?: string | number | null;
		/** `perigo` = vermelho (atraso, prioridade alta); `apagado` = `--texto-suave-mobile` ("Escolher"). */
		tomValor?: 'padrao' | 'perigo' | 'apagado';
		href?: string;
		onEscolher?: () => void;
		/** Escolha única: `true`/`false` liga o papel de rádio e o check. */
		marcada?: boolean;
		/** Com `marcada`: escolha múltipla (`role="checkbox"`) em vez de rádio. */
		multipla?: boolean;
		/** Chevron à direita; padrão: só em link/botão que não é rádio. */
		chevron?: boolean;
		desativada?: boolean;
		semFio?: boolean;
		/** Rótulo sempre inteiro: o `valor`/`fim` encolhe no lugar dele. */
		rotuloInteiro?: boolean;
		/** Rótulo em `--texto-suave-mobile`: o item ainda não tem nome ("Nome da etapa"). */
		rotuloApagado?: boolean;
		/**
		 * Código à esquerda (etapa "114.3", como na tabela do desktop), em
		 * `--texto-suave-mobile`; a lista alinha os nomes com `--numero-largura` (ex.: `6ch`).
		 */
		numero?: string | null;
		/**
		 * Código na mesma linha do rótulo, "3.19 - Nome da etapa", como na tabela do
		 * desktop: em `--texto-suave-mobile` e sem se partir. O rótulo passa a ter até 3 linhas.
		 */
		codigo?: string | null;
		/** Ícone de 22 à esquerda. */
		icone?: Snippet;
		/** Segunda linha (15, neutral-600) sob o rótulo. */
		detalhe?: Snippet;
		/** Conteúdo próprio à direita (avatar, cadeado…), antes do chevron. */
		fim?: Snippet;
	}

	let {
		rotulo,
		valor = null,
		tomValor = 'padrao',
		href,
		onEscolher,
		marcada,
		multipla = false,
		chevron,
		desativada = false,
		semFio = false,
		rotuloInteiro = false,
		rotuloApagado = false,
		numero = null,
		codigo = null,
		icone,
		detalhe,
		fim
	}: Props = $props();

	const ehRadio = $derived(marcada !== undefined);
	const interativa = $derived(Boolean(href || onEscolher));
	const mostrarChevron = $derived(chevron ?? (interativa && !ehRadio));
</script>

{#snippet miolo()}
	{#if numero}<span class="numero">{numero}</span>{/if}
	{#if icone}<span class="icone">{@render icone()}</span>{/if}
	<span class="textos" class:inteiro={rotuloInteiro}>
		<span class="rotulo" class:apagado={rotuloApagado} class:com-codigo={codigo}
			>{#if codigo}<span class="codigo">{codigo}</span>{'\u00a0- '}{/if}{rotulo}</span
		>
		{#if detalhe}<span class="detalhe">{@render detalhe()}</span>{/if}
	</span>
	{#if valor !== null && valor !== ''}
		<span class="valor tom-{tomValor}">{valor}</span>
	{/if}
	{#if fim}{@render fim()}{/if}
	{#if marcada}
		<svg class="check" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
			<path
				d="M5 12.5 9.8 17 19 7.5"
				fill="none"
				stroke="currentColor"
				stroke-width="2.4"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
		</svg>
	{/if}
	{#if mostrarChevron}
		<svg class="chevron" viewBox="0 0 7 12" width="7" height="12" aria-hidden="true">
			<path
				d="M1 1l5 5-5 5"
				fill="none"
				stroke="currentColor"
				stroke-width="1.8"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
		</svg>
	{/if}
{/snippet}

{#if href && !desativada}
	<a class="linha interativa" class:sem-fio={semFio} {href}>{@render miolo()}</a>
{:else if onEscolher}
	<button
		type="button"
		class="linha interativa"
		class:sem-fio={semFio}
		role={ehRadio ? (multipla ? 'checkbox' : 'radio') : undefined}
		aria-checked={ehRadio ? marcada : undefined}
		disabled={desativada}
		onclick={onEscolher}
	>
		{@render miolo()}
	</button>
{:else}
	<div class="linha" class:sem-fio={semFio} class:desativada>{@render miolo()}</div>
{/if}

<style>
	.linha {
		position: relative;
		width: 100%;
		min-height: 50px;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px var(--linha-x, 16px);
		border: 0;
		background: transparent;
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
		text-align: left;
		text-decoration: none;
	}
	.linha::after {
		content: '';
		position: absolute;
		left: var(--linha-x, 16px);
		right: 0;
		bottom: 0;
		height: 1px;
		background: var(--fio-mobile);
		transform: scaleY(var(--fio-escala));
		transform-origin: bottom;
	}
	.linha:last-child::after,
	.linha.sem-fio::after {
		display: none;
	}
	.interativa:active {
		background: var(--ds-color-neutral-50);
	}
	.linha:disabled,
	.linha.desativada {
		color: var(--ds-color-neutral-400);
	}
	.numero {
		flex: none;
		min-width: var(--numero-largura, auto);
		font-size: 15px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--texto-suave-mobile);
	}
	.icone {
		flex: none;
		width: var(--linha-icone, 22px);
		height: var(--linha-icone, 22px);
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.textos {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.textos.inteiro {
		flex: none;
	}
	.rotulo {
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	/* O código ocupa parte da 1ª linha: a 3ª devolve o espaço ao nome. */
	.rotulo.com-codigo {
		-webkit-line-clamp: 3;
		line-clamp: 3;
		overflow-wrap: anywhere;
	}
	.codigo {
		white-space: nowrap;
		font-weight: 500;
		font-variant-numeric: tabular-nums;
		color: var(--texto-suave-mobile);
	}
	.rotulo.apagado {
		color: var(--texto-suave-mobile);
	}
	.detalhe {
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.valor {
		flex: 0 1 auto;
		min-width: 0;
		max-width: 60%;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		color: var(--ds-color-neutral-600);
	}
	.tom-perigo {
		color: var(--ds-color-danger-600);
	}
	.tom-apagado {
		color: var(--texto-suave-mobile);
	}
	/* Linha desativada não precisa de contraste: segue nos cinzas claros. */
	.linha:is(:disabled, .desativada) :is(.numero, .rotulo.apagado, .tom-apagado) {
		color: var(--ds-color-neutral-400);
	}
	.linha:is(:disabled, .desativada) .codigo {
		color: var(--ds-color-neutral-500);
	}
	.check {
		flex: none;
		color: var(--ds-color-primary-600);
	}
	.chevron {
		flex: none;
		color: var(--ds-color-neutral-400);
	}
	.interativa:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 12px;
	}
</style>
