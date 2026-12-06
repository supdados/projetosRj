<script lang="ts">
	/**
	 * Folha de página do comentário da etapa no celular. A etapa tem UM campo
	 * de comentário (`comentarios`): escrever, trocar ou apagar o texto grava
	 * pelo mesmo endpoint do desktop (`POST /api/etapas/<id>/comentario`). Erro
	 * do backend (etapa concluída, projeto finalizado) aparece no topo.
	 */
	import { untrack } from 'svelte';
	import FolhaPagina from '$lib/components/mobile/FolhaPagina.svelte';

	interface Props {
		open: boolean;
		etapaNome: string;
		valorInicial: string;
		enviando: boolean;
		erro: string | null;
		onSalvar: (texto: string) => void;
		onCancelar: () => void;
	}

	let { open, etapaNome, valorInicial, enviando, erro, onSalvar, onCancelar }: Props = $props();

	let texto = $state('');
	let campoEl = $state<HTMLTextAreaElement | null>(null);

	// Só `open` dispara: a etapa re-buscada com a folha aberta não apaga o rascunho.
	$effect(() => {
		if (!open) return;
		texto = untrack(() => valorInicial);
	});

	$effect(() => {
		if (open && campoEl) campoEl.focus();
	});

	const mudou = $derived(texto.trim() !== valorInicial.trim());
</script>

<FolhaPagina
	focoAoAbrir
	{open}
	titulo="Comentário"
	contexto={etapaNome}
	rotuloConfirmar="Salvar"
	podeConfirmar={mudou}
	{enviando}
	{onCancelar}
	onConfirmar={() => onSalvar(texto.trim())}
>
	{#if erro}<p class="erro" role="alert">{erro}</p>{/if}
	<div class="cartao">
		<label class="sr-only" for="comentario-etapa">Comentário da etapa</label>
		<textarea
			id="comentario-etapa"
			bind:this={campoEl}
			bind:value={texto}
			placeholder="Escrever comentário"
			rows="6"
		></textarea>
	</div>
</FolhaPagina>

<style>
	.erro {
		margin: 8px 0 0;
		padding: 12px 16px;
		border-radius: 12px;
		background: var(--ds-color-danger-50);
		color: var(--ds-color-danger-700);
		font-size: 15px;
		line-height: 20px;
	}
	.cartao {
		margin-top: 8px;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
	}
	textarea {
		display: block;
		width: 100%;
		min-height: 160px;
		padding: 14px 16px;
		border: 0;
		border-radius: 16px;
		background: transparent;
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
		resize: none;
	}
	textarea::placeholder {
		color: var(--ds-color-neutral-400);
	}
	/* Campo de texto em folha iOS: o cursor é o sinal de foco (sem anel). */
	textarea:focus {
		outline: none;
	}
</style>
