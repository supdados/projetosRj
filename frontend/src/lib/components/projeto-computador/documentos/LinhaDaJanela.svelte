<script lang="ts">
	/** Um documento na lista da janela. */
	import type { DocumentoNaTela } from '$lib/documentos/tipos';
	import type { Acoes } from './acoes';
	import { icone } from './icones';
	import { cortarNome, dataDoEnvio, medidor } from './nomes';
	import Papel from './Papel.svelte';

	interface Props {
		documento: DocumentoNaTela;
		aberto: boolean;
		acoes: Acoes;
		/** Clique do mouse: o foco vai para o documento, não fica na lista. */
		onClicada: () => void;
	}

	let { documento, aberto, acoes, onClicada }: Props = $props();

	const nome = $derived(cortarNome(documento.nome, documento.falha ? 124 : 192, medidor('500 13px')));

	function abrir(evento: MouseEvent): void {
		acoes.abrir(documento.id);
		if (evento.detail) onClicada();
	}
</script>

{#snippet mini()}
	<span class="apoio"><Papel {documento} larg={42} alt={42} /></span>
{/snippet}

{#if documento.falha}
	<div class="abre erro" title={documento.falha.detalhe}>
		{@render mini()}
		<span class="tx">
			<span class="nome">{nome}</span>
			<span class="falha" role="alert">{documento.falha.texto}</span>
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
			{@html icone('fechar', 14)}
		</button>
	</div>
{:else if documento.enviando}
	<div class="abre enviando" title={documento.nome}>
		{@render mini()}
		<span class="tx">
			<span class="nome">{nome}</span>
			<span
				class="trilho"
				role="progressbar"
				aria-label="Enviando {documento.nome}"
				aria-valuenow={Math.round((documento.progresso ?? 0) * 100)}
			>
				<i style:transform="scaleX({Math.max(0.04, documento.progresso ?? 0)})"></i>
			</span>
		</span>
	</div>
{:else}
	<button
		type="button"
		class="abre"
		title={documento.nome}
		aria-current={aberto ? 'true' : undefined}
		onclick={abrir}
	>
		{@render mini()}
		<span class="tx">
			<span class="nome">{nome}</span>
			<span class="data">{dataDoEnvio(documento)}</span>
		</span>
	</button>
{/if}

<style>
	.abre {
		--selo: 15px;
		--selo-so: 18px;
		--selo-pe: -3px;
		display: flex;
		align-items: center;
		gap: 12px;
		width: 100%;
		height: 58px;
		padding: 0 8px;
		border-radius: 8px;
		text-align: left;
	}
	button.abre {
		outline-offset: -2px !important;
	}
	button.abre:hover {
		background: var(--passa);
	}
	.abre[aria-current] {
		background: #dcebf6 !important;
	}
	.apoio {
		display: flex;
		flex: none;
		align-items: center;
		justify-content: center;
		width: 42px;
		height: 42px;
	}
	.tx {
		display: flex;
		flex: 1;
		flex-direction: column;
		min-width: 0;
	}
	.nome {
		font-size: 13px;
		font-weight: 500;
		line-height: 19px;
		white-space: nowrap;
	}
	.trilho {
		width: 120px;
		margin-top: 7px;
	}
	.erro {
		gap: 0;
	}
	.erro .apoio {
		margin-right: 12px;
	}
	.enviando :global(.selo) {
		opacity: 0.55;
	}
	.erro :global(.selo) {
		filter: grayscale(1);
		opacity: 0.5;
	}
</style>
