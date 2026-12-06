<script lang="ts">
	/**
	 * Folha de página "Novo comentário" do detalhe da tarefa no app mobile:
	 * "Cancelar | Comentário | Enviar", com o começo da descrição da tarefa na
	 * linha de contexto. Abre pela linha "Adicionar comentário +" da seção de
	 * comentários (`TarefaComentarios`).
	 *
	 * "Enviar" fica apagado até haver texto e não reage de novo enquanto envia.
	 * Grava pelo mesmo endpoint do drawer do desktop
	 * (`POST /api/tarefas/<id>/comentarios`, via `onEnviar`); a recusa do
	 * backend aparece no topo da folha. O texto só é limpo depois de gravado:
	 * cancelar guarda o rascunho para a próxima abertura.
	 *
	 * Exemplo:
	 *   <TarefaComentarioFolha open={folhaComentario} contexto={detalhe.descricao}
	 *     enviando={enviandoComentario} erro={erroDoComentario}
	 *     onEnviar={comentar} onCancelar={() => (folhaComentario = false)} />
	 */
	import FolhaPagina from '$lib/components/mobile/FolhaPagina.svelte';
	import { contextoDaTarefa, podeEnviarComentario } from '$lib/utils/tarefaMobile';

	interface Props {
		open: boolean;
		/** Descrição da tarefa (a folha mostra o começo, numa linha). */
		contexto: string;
		enviando: boolean;
		erro: string | null;
		/** Grava; `true` = gravou (o texto é limpo). */
		onEnviar: (texto: string) => Promise<boolean>;
		onCancelar: () => void;
	}

	let { open, contexto, enviando, erro, onEnviar, onCancelar }: Props = $props();

	const campoId = $props.id();
	let texto = $state('');
	let campoEl = $state<HTMLTextAreaElement | null>(null);

	$effect(() => {
		if (open && campoEl) campoEl.focus();
	});

	const pronto = $derived(podeEnviarComentario(texto, enviando));

	async function enviar(): Promise<void> {
		if (!pronto) return;
		if (await onEnviar(texto.trim())) texto = '';
	}
</script>

<FolhaPagina
	focoAoAbrir
	{open}
	titulo="Comentário"
	contexto={contextoDaTarefa(contexto)}
	rotuloConfirmar="Enviar"
	podeConfirmar={pronto}
	{enviando}
	{onCancelar}
	onConfirmar={enviar}
>
	{#if erro}<p class="erro" role="alert">{erro}</p>{/if}
	<div class="cartao">
		<label class="sr-only" for={campoId}>Comentário da tarefa</label>
		<textarea
			id={campoId}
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
		/* 17px: abaixo de 16px o Safari dá zoom no campo. */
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
