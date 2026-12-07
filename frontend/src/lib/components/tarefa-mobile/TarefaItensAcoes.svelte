<script lang="ts">
	/**
	 * O que o toque num comentário ou num anexo do detalhe da tarefa abre no
	 * celular, em sequência e nunca uma folha sobre outra: a folha de ações
	 * (`AcoesDoDetalheFolha`, com o comentário ou o nome do arquivo no título),
	 * a folha de comentário em modo edição (`TarefaComentarioFolha` com
	 * `valorInicial`) e as confirmações de excluir.
	 *
	 * Mesmas funções, permissões e textos do drawer do desktop
	 * (`acoesComentarioAnexoMobile`): editar/excluir comentário pelo
	 * `can_edit`/`can_delete` de cada comentário (`store.editComment` /
	 * `store.deleteComment`); excluir anexo para quem edita a tarefa
	 * (`store.deleteAttachment`). A store devolve a lista atualizada; a falha
	 * da edição fica na folha e a da exclusão sai no aviso do app.
	 *
	 * "Abrir em nova aba" abre o arquivo no próprio toque: depois de a folha
	 * sumir, o navegador já não consideraria a abertura pedida pela pessoa.
	 *
	 * Exemplo:
	 *   <TarefaItensAcoes bind:this={acoesDosItens} {store} {detalhe} />
	 *   acoesDosItens.escolherComentario(comentario)
	 */
	import ConfirmacaoMobile from '$lib/components/mobile/ConfirmacaoMobile.svelte';
	import AcoesDoDetalheFolha from '$lib/components/projeto-mobile/AcoesDoDetalheFolha.svelte';
	import TarefaComentarioFolha from './TarefaComentarioFolha.svelte';
	import { attachmentDownloadUrl } from '$lib/api/taskDrawer';
	import { flash } from '$lib/stores/flash';
	import { itensDaFolha, type ItemDaFolhaDeAcoes } from '$lib/utils/acoesDoDetalheMobile';
	import {
		CONFIRMACAO_DE_EXCLUIR_COMENTARIO,
		ROTULOS_DAS_ACOES_DO_ANEXO,
		ROTULOS_DAS_ACOES_DO_COMENTARIO,
		acoesDoAnexo,
		acoesDoComentario,
		confirmacaoDeExcluirAnexo,
		type AcaoDoAnexo
	} from '$lib/utils/acoesComentarioAnexoMobile';
	import type { TaskDrawerStore } from '$lib/stores/taskDrawer';
	import type { TaskAttachment, TaskComment, TaskDetail } from '$lib/types/taskDrawer';

	type AcaoDoItem = 'editar' | AcaoDoAnexo;
	type Alvo = { tipo: 'comentario'; comentario: TaskComment } | { tipo: 'anexo'; anexo: TaskAttachment };

	interface Props {
		store: TaskDrawerStore;
		detalhe: TaskDetail;
	}

	let { store, detalhe }: Props = $props();

	let alvo = $state.raw<Alvo | null>(null);
	let folhaAberta = $state(false);
	/** Ação escolhida na folha; abre quando a folha terminar de sair. */
	let pedida: AcaoDoItem | null = null;
	let vista = $state<'editar' | 'excluir' | null>(null);
	let salvando = $state(false);
	let erroDaEdicao = $state<string | null>(null);

	const titulo = $derived(
		alvo === null ? '' : alvo.tipo === 'comentario' ? alvo.comentario.content : alvo.anexo.filename
	);
	const itens = $derived.by<ItemDaFolhaDeAcoes<AcaoDoItem>[]>(() => {
		if (alvo === null) return [];
		if (alvo.tipo === 'anexo') return itensDaFolha(acoesDoAnexo(detalhe.permissions), ROTULOS_DAS_ACOES_DO_ANEXO);
		return itensDaFolha(acoesDoComentario(alvo.comentario), ROTULOS_DAS_ACOES_DO_COMENTARIO);
	});
	const confirmacao = $derived(
		alvo?.tipo === 'anexo' ? confirmacaoDeExcluirAnexo(alvo.anexo.filename) : CONFIRMACAO_DE_EXCLUIR_COMENTARIO
	);

	export function escolherComentario(comentario: TaskComment): void {
		alvo = { tipo: 'comentario', comentario };
		folhaAberta = true;
	}

	export function escolherAnexo(anexo: TaskAttachment): void {
		alvo = { tipo: 'anexo', anexo };
		folhaAberta = true;
	}

	function escolher(acao: AcaoDoItem): void {
		folhaAberta = false;
		if (acao === 'abrir' && alvo?.tipo === 'anexo') {
			window.open(alvo.anexo.url ?? attachmentDownloadUrl(alvo.anexo.id), '_blank', 'noopener');
			return;
		}
		pedida = acao;
	}

	function abrirPedida(): void {
		const acao = pedida;
		pedida = null;
		if (acao === 'editar') erroDaEdicao = null;
		if (acao === 'editar' || acao === 'excluir') vista = acao;
	}

	function fecharEdicao(): void {
		if (!salvando) vista = null;
	}

	/** A recusa fica na folha; com sucesso a store já trouxe a lista nova. */
	async function salvarComentario(texto: string): Promise<boolean> {
		if (salvando || alvo?.tipo !== 'comentario') return false;
		salvando = true;
		erroDaEdicao = null;
		const ok = await store.editComment(alvo.comentario.id, texto);
		salvando = false;
		if (!ok) {
			erroDaEdicao = $store.error ?? 'Não foi possível editar o comentário.';
			return false;
		}
		vista = null;
		return true;
	}

	async function excluir(): Promise<void> {
		vista = null;
		const atual = alvo;
		if (atual === null) return;
		const ok =
			atual.tipo === 'comentario'
				? await store.deleteComment(atual.comentario.id)
				: await store.deleteAttachment(atual.anexo.id);
		if (ok) return;
		const padrao =
			atual.tipo === 'comentario' ? 'Não foi possível excluir o comentário.' : 'Não foi possível excluir o anexo.';
		flash.danger($store.error ?? padrao);
	}
</script>

<AcoesDoDetalheFolha
	open={folhaAberta}
	{titulo}
	{itens}
	onEscolher={escolher}
	onFechar={() => (folhaAberta = false)}
	aoSumir={abrirPedida}
/>

<TarefaComentarioFolha
	open={vista === 'editar'}
	contexto={detalhe.descricao}
	valorInicial={alvo?.tipo === 'comentario' ? alvo.comentario.content : ''}
	enviando={salvando}
	erro={erroDaEdicao}
	onEnviar={salvarComentario}
	onCancelar={fecharEdicao}
/>

<ConfirmacaoMobile
	open={vista === 'excluir'}
	titulo={confirmacao.titulo}
	mensagem={confirmacao.mensagem}
	rotuloConfirmar={confirmacao.rotuloConfirmar}
	rotuloCancelar={confirmacao.rotuloCancelar}
	perigo
	onConfirmar={excluir}
	onCancelar={() => (vista = null)}
/>
