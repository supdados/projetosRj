<script lang="ts">
	/**
	 * O que o "⋯" do detalhe da tarefa abre no celular, em sequência e nunca
	 * uma folha sobre outra: a folha de ações (`AcoesDoDetalheFolha`), a folha
	 * "Descrição" (`TarefaDescricaoFolha`) e a confirmação de excluir, com o
	 * texto do drawer do desktop.
	 *
	 * Mesmas permissões e endpoints do desktop: Editar descrição com
	 * `can_edit` (`POST /api/tarefas/<id>/campos`) e Excluir tarefa com
	 * `can_delete` (`POST /api/tarefas/<id>/excluir`), ver `acoesDaTarefa`.
	 * Excluída, a tela volta para a de origem (`onExcluida`) e a lista é
	 * avisada (`onMudou`); a falha sai no aviso do app, como no quadro do
	 * desktop. A exclusão vai direto à API (não pela store): a store fecharia
	 * o detalhe e a tela piscaria "Carregando tarefa…" antes de sair.
	 *
	 * `abrirEdicao()` (via `bind:this`) abre a mesma folha "Descrição" sem
	 * passar pela folha de ações: é o "Editar" do leitor do texto.
	 *
	 * Exemplo:
	 *   <TarefaAcoesMobile bind:aberta {store} {detalhe} {projetoTitulo} acoes={['editar', 'excluir']}
	 *     onMudou={avisarLista} onExcluida={onVoltar} />
	 */
	import ConfirmacaoMobile from '$lib/components/mobile/ConfirmacaoMobile.svelte';
	import AcoesDoDetalheFolha from '$lib/components/projeto-mobile/AcoesDoDetalheFolha.svelte';
	import TarefaDescricaoFolha from './TarefaDescricaoFolha.svelte';
	import { gravarCampos } from './tarefaAcoes';
	import { deleteTarefa } from '$lib/api/tasks';
	import { flash } from '$lib/stores/flash';
	import {
		CONFIRMACAO_DE_EXCLUIR_TAREFA,
		ROTULOS_DAS_ACOES_DA_TAREFA,
		itensDaFolha,
		type AcaoDoDetalhe
	} from '$lib/utils/acoesDoDetalheMobile';
	import { mensagemDoErro, semSessao } from '$lib/utils/erroMobile';
	import type { TaskDrawerStore } from '$lib/stores/taskDrawer';
	import type { TaskDetail } from '$lib/types/taskDrawer';

	interface Props {
		/** Folha de ações aberta (o "⋯" liga). */
		aberta: boolean;
		store: TaskDrawerStore;
		detalhe: TaskDetail;
		projetoTitulo: string;
		acoes: readonly AcaoDoDetalhe[];
		onMudou: () => void;
		onExcluida: () => void;
	}

	let {
		aberta = $bindable(),
		store,
		detalhe,
		projetoTitulo,
		acoes,
		onMudou,
		onExcluida
	}: Props = $props();

	/** Ação escolhida na folha; abre quando a folha terminar de sair. */
	let pedida: AcaoDoDetalhe | null = null;
	let vista = $state<AcaoDoDetalhe | null>(null);
	let salvando = $state(false);
	let erro = $state<string | null>(null);
	let excluindo = false;

	function escolher(acao: AcaoDoDetalhe): void {
		pedida = acao;
		aberta = false;
	}

	function abrirPedida(): void {
		const acao = pedida;
		pedida = null;
		if (acao === null || excluindo) return;
		erro = null;
		vista = acao;
	}

	/**
	 * Abre a folha "Descrição" direto, sem a folha de ações: o "Editar" do
	 * leitor em tela cheia (`LeitorDoTexto`), chamado quando ele já saiu.
	 */
	export function abrirEdicao(): void {
		if (!acoes.includes('editar') || excluindo) return;
		erro = null;
		vista = 'editar';
	}

	function fecharDescricao(): void {
		if (!salvando) vista = null;
	}

	/** A store recebe a tarefa gravada; a recusa fica na folha. */
	async function salvarDescricao(texto: string): Promise<void> {
		if (salvando) return;
		salvando = true;
		erro = await gravarCampos(store, detalhe.id, { descricao: texto });
		salvando = false;
		if (erro) return;
		vista = null;
		onMudou();
	}

	async function excluir(): Promise<void> {
		vista = null;
		if (excluindo) return;
		excluindo = true;
		try {
			await deleteTarefa(detalhe.id);
		} catch (falha) {
			excluindo = false;
			if (!semSessao(falha)) flash.danger(mensagemDoErro(falha, 'Não foi possível excluir a tarefa.'));
			return;
		}
		onMudou();
		onExcluida();
	}
</script>

<AcoesDoDetalheFolha
	open={aberta}
	titulo={detalhe.descricao}
	itens={itensDaFolha(acoes, ROTULOS_DAS_ACOES_DA_TAREFA)}
	onEscolher={escolher}
	onFechar={() => (aberta = false)}
	aoSumir={abrirPedida}
/>

<TarefaDescricaoFolha
	open={vista === 'editar'}
	contexto={projetoTitulo}
	valorInicial={detalhe.descricao}
	enviando={salvando}
	{erro}
	onSalvar={salvarDescricao}
	onCancelar={fecharDescricao}
/>

<ConfirmacaoMobile
	open={vista === 'excluir'}
	titulo={CONFIRMACAO_DE_EXCLUIR_TAREFA.titulo}
	mensagem={CONFIRMACAO_DE_EXCLUIR_TAREFA.mensagem}
	rotuloConfirmar={CONFIRMACAO_DE_EXCLUIR_TAREFA.rotuloConfirmar}
	rotuloCancelar={CONFIRMACAO_DE_EXCLUIR_TAREFA.rotuloCancelar}
	perigo
	onConfirmar={excluir}
	onCancelar={() => (vista = null)}
/>
