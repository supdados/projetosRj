<script lang="ts">
	/** O documento na janela: o palco que rola e a barra com páginas ou abas e a aproximação. */
	import { onMount } from 'svelte';
	import { urlDeBaixar } from '$lib/api/projetoConteudo';
	import { artePequena } from '$lib/documentos/artes';
	import { extensaoDe, tipoDe } from '$lib/documentos/arquivos';
	import type { Leitor } from '$lib/documentos/leitor/leitor.svelte';
	import type { Motivo } from '$lib/documentos/leitor/recusa';
	import { icone } from './icones';
	import type { NomeDoIcone } from './icones';

	interface Props {
		leitor: Leitor;
	}

	let { leitor }: Props = $props();

	let palco = $state<HTMLElement | null>(null);
	let mesa = $state<HTMLElement | null>(null);
	let bancada = $state<HTMLElement | null>(null);

	onMount(() => (palco && mesa && bancada ? leitor.ligar({ palco, mesa, bancada }) : undefined));

	export const elementos = (): { palco: HTMLElement | null; mesa: HTMLElement | null } => ({
		palco,
		mesa
	});
	export function focar(): void {
		palco?.focus({ preventScroll: true });
	}

	const doc = $derived(leitor.doc);
	const ajustado = $derived(leitor.emPe ? leitor.ajuste === 'pagina' : leitor.ajuste !== null);

	const TEXTOS: Record<Exclude<Motivo, 'formato'>, string> = {
		senha: 'Este PDF tem senha',
		grande: 'Arquivo grande demais para a prévia',
		corrompido: 'Não foi possível abrir este arquivo',
		indisponivel: 'Este documento não está mais disponível',
		sessao: 'Sua sessão expirou',
		rede: 'Sem conexão'
	};
	const textoSemPrevia = $derived(
		leitor.motivo === 'formato'
			? `Prévia indisponível para arquivos .${extensaoDe(doc?.nome ?? '')}`
			: TEXTOS[leitor.motivo]
	);

	function trocarPeloTeclado(evento: KeyboardEvent): void {
		const passo = { ArrowRight: 1, ArrowLeft: -1 }[evento.key];
		if (!passo) return;
		evento.preventDefault();
		evento.stopPropagation();
		void leitor.trocarAba(leitor.aba + passo);
		const abas = (evento.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role=tab]');
		abas[leitor.aba]?.focus();
	}
</script>

{#snippet bt(rotulo: string, ic: NomeDoIcone, aoClicar: () => void, desligado = false)}
	<button
		type="button"
		class="ico"
		title={rotulo}
		aria-label={rotulo}
		disabled={desligado}
		onclick={aoClicar}
	>
		{@html icone(ic, 16)}
	</button>
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	bind:this={palco}
	class="palco v-{leitor.forma}"
	class:sem-nada={leitor.estado === 'sem'}
	tabindex="-1"
	aria-busy={leitor.estado === 'abrindo'}
	onscroll={() => leitor.aoRolar()}
	onpointerdown={(e) => leitor.arrastar(e)}
	ondblclick={() => leitor.forma === 'imagem' && leitor.alternar()}
>
	{#if leitor.estado === 'abrindo'}
		<div class="andamento" role="status"><span class="sr-only">Abrindo {doc?.nome}</span></div>
	{/if}
	<div bind:this={mesa} class="mesa" hidden={leitor.estado === 'sem'}></div>
	<div bind:this={bancada} class="bancada" aria-hidden="true"></div>
	{#if leitor.estado === 'sem' && doc}
		<div class="sem-previa" role="status">
			<span class="tipo">{@html artePequena({ tipo: tipoDe(doc.nome) })}</span>
			<p>{textoSemPrevia}</p>
			{#if leitor.motivo === 'rede'}
				<button type="button" class="bt" onclick={() => leitor.tentarDeNovo()}>
					{@html icone('repetir', 15)}Tentar de Novo
				</button>
			{:else if !['indisponivel', 'sessao'].includes(leitor.motivo)}
				<a class="bt" href={urlDeBaixar(doc)} download={doc.nome}>{@html icone('baixar', 15)}Baixar</a>
			{/if}
		</div>
	{/if}
</div>

{#if leitor.estado === 'pronto' || leitor.estado === 'abrindo'}
	<div class="barra" inert={leitor.estado === 'abrindo'}>
		<div class="esq">
			{#if leitor.paginas > 1}
				{@render bt('Página Anterior', 'cima', () => leitor.folhear(-1), leitor.pagina === 0)}
				{@render bt(
					'Próxima Página',
					'baixo',
					() => leitor.folhear(1),
					leitor.pagina === leitor.paginas - 1
				)}
				<span class="pag">{leitor.pagina + 1} de {leitor.paginas}</span>
			{:else if leitor.abas.length > 0}
				<!-- svelte-ignore a11y_interactive_supports_focus -->
				<div class="abas" role="tablist" onkeydown={trocarPeloTeclado}>
					{#each leitor.abas as nome, i (i)}
						<button
							type="button"
							role="tab"
							class="aba"
							aria-selected={i === leitor.aba}
							tabindex={i === leitor.aba ? 0 : -1}
							onclick={() => void leitor.trocarAba(i)}
						>
							{nome}
						</button>
					{/each}
				</div>
			{/if}
		</div>
		<div class="dir">
			{@render bt('Afastar', 'menos', () => leitor.passo(-1))}
			<button type="button" class="pct" title="Tamanho Real" onclick={() => leitor.zoom(1)}>
				{Math.round(leitor.z * 100)}%
			</button>
			{@render bt('Aproximar', 'mais', () => leitor.passo(1))}
			{#if leitor.forma !== 'planilha'}
				<i></i>
				<button
					type="button"
					class="leve"
					title="Ajustar à Janela"
					aria-pressed={ajustado}
					onclick={() => leitor.alternar()}
				>
					Ajustar
				</button>
			{/if}
		</div>
	</div>
{/if}

<style>
	.palco {
		position: relative;
		background: #eceef1;
		outline: none;
		overflow: auto;
		overscroll-behavior: contain;
		scrollbar-color: #b4bbc1 transparent;
		scrollbar-width: thin;
	}
	.mesa {
		display: grid;
		place-content: safe center;
		width: max-content;
		min-width: 100%;
		min-height: 100%;
		padding: 32px;
	}
	.mesa[hidden] {
		display: none;
	}
	.v-planilha .mesa {
		display: block;
		padding: 0;
		background: #fff;
	}
	/* Onde o Word é medido antes de aparecer: na página, mas sem ocupar nada. */
	.bancada {
		position: fixed;
		left: 0;
		top: 0;
		width: 0;
		height: 0;
		overflow: hidden;
		visibility: hidden;
	}
	.mesa :global(.foto) {
		display: block;
		max-width: none;
		box-shadow:
			0 0 0 1px rgb(28 30 33 / 0.07),
			0 6px 18px rgb(28 30 33 / 0.12);
		user-select: none;
	}
	.mesa :global(.espera) {
		background: #fff;
		box-shadow:
			0 0 0 1px rgb(28 30 33 / 0.07),
			0 1px 2px rgb(28 30 33 / 0.07),
			0 6px 18px rgb(28 30 33 / 0.09);
		overflow: hidden;
	}
	/* A miniatura da planilha começa na primeira célula, depois das réguas. */
	.v-planilha .mesa :global(.espera) {
		margin: 24px 0 0 44px;
		box-shadow: none;
	}
	.mesa :global(.espera img) {
		display: block;
		width: 100%;
		height: 100%;
		max-width: none;
	}
	.palco:global(.pega) {
		cursor: grab;
	}
	.palco:global(.pegando) {
		cursor: grabbing;
	}
	.palco.sem-nada {
		display: grid;
		place-content: center;
	}
	.sem-previa {
		padding: 24px;
		text-align: center;
	}
	.sem-previa .tipo {
		display: block;
		width: 36px;
		height: 36px;
		margin: 0 auto 12px;
	}
	.sem-previa .tipo :global(.arte),
	.sem-previa .tipo :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}
	.sem-previa p {
		margin: 0;
		color: var(--texto);
		font-size: 15px;
	}
	.sem-previa .bt {
		margin-top: 16px;
	}

	/* Só aparece quando a abertura demora. */
	.andamento {
		position: sticky;
		left: 0;
		top: 0;
		z-index: 5;
		width: 100%;
		height: 0;
	}
	.andamento::before {
		content: '';
		display: block;
		width: 30%;
		height: 3px;
		border-radius: 2px;
		background: var(--marca);
		opacity: 0;
		animation: anda 1.1s 0.5s ease-in-out infinite;
	}
	@keyframes anda {
		from {
			margin-left: -30%;
			opacity: 1;
		}
		to {
			margin-left: 100%;
			opacity: 1;
		}
	}

	.barra {
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: 44px;
		padding: 0 10px 0 12px;
		border-top: 1px solid var(--fio);
		background: var(--papel);
	}
	.barra > div {
		display: flex;
		align-items: center;
		gap: 2px;
	}
	.barra .esq {
		align-self: stretch;
		flex: 1;
		min-width: 0;
	}
	.barra .dir {
		flex: none;
	}
	.barra .dir i {
		width: 1px;
		height: 18px;
		margin: 0 6px;
		background: var(--borda);
	}
	.pag {
		margin-left: 6px;
		color: var(--texto);
		font-size: 13px;
		font-variant-numeric: tabular-nums;
	}
	.pct {
		width: 50px;
		height: 28px;
		border-radius: 6px;
		color: var(--texto);
		font-size: 13px;
		font-variant-numeric: tabular-nums;
	}
	.pct:hover {
		background: var(--ds-color-neutral-100);
	}
	.barra .leve {
		height: 28px;
		padding: 0 9px;
		border-radius: 6px;
		font-size: 13px;
	}
	.barra .leve[aria-pressed='true'] {
		background: #e4eef6;
		color: var(--marca);
	}
	.abas {
		display: flex;
		align-self: stretch;
		gap: 2px;
		overflow-x: auto;
		scrollbar-width: none;
	}
	.aba {
		position: relative;
		flex: none;
		padding: 0 14px;
		color: var(--suave);
		font-size: 13px;
		font-weight: 500;
		white-space: nowrap;
	}
	.aba:hover {
		color: var(--tinta);
	}
	.aba:focus-visible {
		outline-offset: -3px !important;
	}
	.aba[aria-selected='true'] {
		color: var(--marca);
		font-weight: 600;
	}
	.aba[aria-selected='true']::before {
		content: '';
		position: absolute;
		left: 8px;
		right: 8px;
		top: 0;
		height: 2px;
		background: var(--marca);
	}
</style>
