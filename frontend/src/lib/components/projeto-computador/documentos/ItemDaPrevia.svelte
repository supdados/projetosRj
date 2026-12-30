<script lang="ts">
	/** Um documento na prévia: miniatura, nome, data, Baixar e Excluir; ou o andamento do envio. */
	import { urlDeBaixar } from '$lib/api/projetoConteudo';
	import type { DocumentoNaTela } from '$lib/documentos/tipos';
	import type { Acoes } from './acoes';
	import { icone } from './icones';
	import { dataDoEnvio, duasLinhas, medidor } from './nomes';
	import Papel from './Papel.svelte';

	interface Props {
		documento: DocumentoNaTela;
		acoes: Acoes;
		/** Largura do item e altura da área da miniatura, em px. */
		cel: number;
		alto: number;
		/** A miniatura está a caminho da janela: aqui fica o lugar vazio. */
		fora: boolean;
		perguntando: boolean;
	}

	let { documento, acoes, cel, alto, fora, perguntando }: Props = $props();

	const pendente = $derived(!!documento.enviando || !!documento.falha);
	const linhas = $derived(duasLinhas(documento.nome, cel - 4, medidor('500 12.5px')));
</script>

{#snippet corpo()}
	<span class="apoio" style:height="{alto}px" class:fora>
		<Papel {documento} larg={Math.min(126, cel - 18)} alt={alto} />
	</span>
	<span class="nome" class:um={cel > 200}>
		{#each linhas as linha}<span>{linha}</span>{/each}
	</span>
{/snippet}

<div
	class="tile"
	class:pendente
	class:enviando={documento.enviando}
	class:erro={documento.falha}
	class:perguntado={perguntando}
>
	{#if pendente}
		<div class="abre" title={documento.falha?.detalhe ?? documento.nome}>{@render corpo()}</div>
	{:else}
		<button
			type="button"
			class="abre"
			title={documento.nome}
			aria-label="Abrir {documento.nome}"
			onclick={() => acoes.abrir(documento.id)}
		>
			{@render corpo()}
		</button>
	{/if}
	<div class="pe">
		{#if documento.falha}
			<span class="falha" role="alert" title={documento.falha.detalhe}>
				{documento.falha.texto}<span class="sr-only">: {documento.nome}</span>
			</span>
			{#if documento.falha.podeRepetir}
				<button
					type="button"
					class="ico"
					title="Tentar de Novo"
					aria-label="Tentar de novo {documento.nome}"
					onclick={() => acoes.tentar(documento.id)}
				>
					{@html icone('repetir', 15)}
				</button>
			{/if}
			<button
				type="button"
				class="ico"
				title="Descartar"
				aria-label="Descartar {documento.nome}"
				onclick={() => acoes.descartar(documento.id)}
			>
				{@html icone('fechar', 15)}
			</button>
		{:else if documento.enviando}
			<span
				class="trilho"
				role="progressbar"
				aria-label="Enviando {documento.nome}"
				aria-valuenow={Math.round((documento.progresso ?? 0) * 100)}
			>
				<i style:transform="scaleX({Math.max(0.04, documento.progresso ?? 0)})"></i>
			</span>
		{:else}
			<span class="data">{dataDoEnvio(documento)}</span>
			<span class="acoes">
				<a
					class="ico"
					href={urlDeBaixar(documento)}
					download={documento.nome}
					title="Baixar"
					aria-label="Baixar {documento.nome}"
				>
					{@html icone('baixar', 15)}
				</a>
				{#if documento.pode_excluir}
					<button
						type="button"
						class="ico excluir"
						class:perguntando
						title="Excluir"
						aria-label="Excluir {documento.nome}"
						onclick={() => acoes.excluir(documento.id)}
					>
						{@html icone('lixo', 15)}
					</button>
				{/if}
			</span>
		{/if}
	</div>
</div>

<style>
	.tile {
		position: relative;
		padding: 12px 6px 8px;
		border-radius: 9px;
		transition: background 0.12s;
	}
	.tile:not(.pendente):hover,
	.tile.perguntado,
	.tile:focus-within:has(:focus-visible) {
		background: var(--passa);
	}
	.abre {
		display: block;
		width: 100%;
		text-align: center;
		outline: none !important;
	}
	.apoio {
		display: flex;
		align-items: flex-end;
		justify-content: center;
	}
	.apoio.fora {
		visibility: hidden;
	}
	.apoio :global(.papel) {
		transition:
			box-shadow 0.16s,
			transform 0.16s;
	}
	.enviando :global(.selo) {
		opacity: 0.55;
	}
	.erro :global(.selo) {
		filter: grayscale(1);
		opacity: 0.5;
	}
	button.abre:hover :global(.papel) {
		box-shadow:
			0 0 0 1px rgb(28 30 33 / 0.12),
			0 5px 14px rgb(28 30 33 / 0.18);
		transform: translateY(-2px);
	}
	button.abre:active :global(.papel) {
		transform: none;
		transition-duration: 0.05s;
	}
	.abre:focus-visible :global(.papel) {
		box-shadow:
			0 0 0 2px #fff,
			0 0 0 4px var(--foco);
	}
	.nome {
		display: flex;
		flex-direction: column;
		height: 34px;
		margin: 10px -4px 0;
		font-size: 12.5px;
		font-weight: 500;
		line-height: 17px;
		white-space: nowrap;
	}
	.nome.um {
		height: auto;
	}
	.pe {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		height: 26px;
		margin-top: 1px;
	}
	.acoes {
		display: flex;
		margin-left: 5px;
	}
	.pe .ico {
		width: 26px;
		height: 26px;
		color: var(--ds-color-neutral-400);
	}
	.tile:hover .ico,
	.tile:focus-within:has(:focus-visible) .ico {
		color: var(--ds-color-neutral-600);
	}
	.tile .ico:hover {
		background: #dde1e4;
		color: var(--tinta);
	}
	.pe .falha {
		margin-right: 4px;
	}
	.trilho {
		width: 84px;
	}
</style>
