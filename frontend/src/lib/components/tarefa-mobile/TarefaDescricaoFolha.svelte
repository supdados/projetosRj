<script lang="ts">
	/**
	 * Folha de página "Descrição" do detalhe da tarefa no celular (o "Editar
	 * descrição" do "⋯"): o campo Descrição do drawer do desktop, preenchido,
	 * e "Salvar" (o botão do drawer), aceso quando o texto mudou e não ficou
	 * vazio (o backend recusa descrição vazia). Quem abriu grava
	 * (`POST /api/tarefas/<id>/campos`) e devolve `enviando`/`erro`; a recusa
	 * aparece no topo da folha.
	 *
	 * Exemplo:
	 *   <TarefaDescricaoFolha open={editando} contexto={projetoTitulo} valorInicial={detalhe.descricao}
	 *     enviando={salvando} erro={erro} onSalvar={salvar} onCancelar={() => (editando = false)} />
	 */
	import { untrack } from 'svelte';
	import FolhaPagina from '$lib/components/mobile/FolhaPagina.svelte';

	interface Props {
		open: boolean;
		/** Linha sob o título (o projeto da tarefa). */
		contexto: string;
		valorInicial: string;
		enviando: boolean;
		erro: string | null;
		onSalvar: (texto: string) => void;
		onCancelar: () => void;
	}

	let { open, contexto, valorInicial, enviando, erro, onSalvar, onCancelar }: Props = $props();

	const campoId = $props.id();
	let texto = $state('');

	// Só `open` dispara: o detalhe re-buscado com a folha aberta não apaga o rascunho.
	$effect(() => {
		if (!open) return;
		texto = untrack(() => valorInicial);
	});

	const podeSalvar = $derived(texto.trim() !== '' && texto.trim() !== valorInicial.trim());
</script>

<FolhaPagina
	{open}
	titulo="Descrição"
	{contexto}
	rotuloConfirmar="Salvar"
	podeConfirmar={podeSalvar}
	{enviando}
	{onCancelar}
	onConfirmar={() => onSalvar(texto.trim())}
>
	{#if erro}<p class="erro" role="alert">{erro}</p>{/if}
	<div class="cartao">
		<label class="sr-only" for={campoId}>Descrição da tarefa</label>
		<textarea id={campoId} bind:value={texto} placeholder="Descreva a tarefa" rows="6"></textarea>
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
	/* Corpo 17 regular: o mesmo texto que o detalhe mostra (desenho 7A). */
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
