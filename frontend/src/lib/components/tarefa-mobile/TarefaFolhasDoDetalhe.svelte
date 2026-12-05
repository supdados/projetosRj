<script lang="ts">
	/**
	 * As folhas que o detalhe da tarefa abre no app mobile, e as gravações de
	 * cada uma: Situação (`/status`), Prioridade e Tipo (`/campos`),
	 * Responsáveis (`/responsaveis`) e Etapa (`/mover-etapa`, só para tarefa
	 * ainda sem etapa). Recusa do servidor fica na própria folha; sucesso fecha
	 * a folha e chama `onMudou`.
	 *
	 * Exemplo:
	 *   <TarefaFolhasDoDetalhe {store} {detalhe} projetoId={114} bind:folha onMudou={recarregarLista} />
	 */
	import { untrack } from 'svelte';
	import TarefaFolhaSituacao from './TarefaFolhaSituacao.svelte';
	import TarefaFolhaOpcoes from './TarefaFolhaOpcoes.svelte';
	import TarefaFolhaResponsaveis from './TarefaFolhaResponsaveis.svelte';
	import {
		candidatosDaTarefa,
		etapasQueRecebemTarefa,
		gravarCampos,
		gravarResponsaveis,
		gravarSituacao
	} from './tarefaAcoes';
	import type { TaskDrawerStore } from '$lib/stores/taskDrawer';
	import type { TaskDetail } from '$lib/types/taskDrawer';
	import type { TaskAssignee } from '$lib/types/tasks';
	import type { TaskStatus } from '$lib/utils/taskStatus';
	import {
		PRIORIDADES_DA_TAREFA,
		TIPOS_DA_TAREFA,
		type CampoDaTarefa,
		type OpcaoDaFolha
	} from '$lib/utils/tarefaMobile';

	interface Props {
		store: TaskDrawerStore;
		detalhe: TaskDetail;
		projetoId: number;
		folha: 'situacao' | CampoDaTarefa | null;
		onMudou: () => void;
	}

	let { store, detalhe, projetoId, folha = $bindable(), onMudou }: Props = $props();

	let salvando = $state(false);
	let erro = $state<string | null>(null);
	let etapas = $state<OpcaoDaFolha[] | null>(null);
	let etapaAberta = $state(false);

	const opcoesDeEtapa = $derived<OpcaoDaFolha[]>([
		{ valor: null, rotulo: 'Nenhuma' },
		...(etapas ?? [])
	]);

	// Trocar de folha limpa o erro da anterior; a de etapa carrega a lista antes de subir.
	$effect(() => {
		const atual = folha;
		untrack(() => {
			erro = null;
			if (atual === 'etapa') void carregarEtapas();
			else etapaAberta = false;
		});
	});

	async function carregarEtapas(): Promise<void> {
		try {
			etapas ??= await etapasQueRecebemTarefa(projetoId);
		} catch {
			erro = 'Não foi possível carregar as etapas.';
		}
		etapaAberta = folha === 'etapa';
	}

	function fechar(): void {
		if (!salvando) folha = null;
	}

	/** Roda a gravação; sucesso fecha e avisa, recusa fica na folha. */
	async function gravar(acao: () => Promise<string | null>): Promise<void> {
		salvando = true;
		erro = await acao();
		salvando = false;
		if (erro) return;
		folha = null;
		onMudou();
	}

	function escolherSituacao(status: TaskStatus): void {
		void gravar(() => gravarSituacao(store, detalhe.id, status));
	}

	function escolherResponsaveis(lista: TaskAssignee[]): void {
		const ids = lista.map((p) => p.id);
		const atuais = detalhe.assignees.map((p) => p.id);
		if (ids.length === atuais.length && ids.every((id) => atuais.includes(id))) return fechar();
		void gravar(() => gravarResponsaveis(store, detalhe.id, ids));
	}

	async function escolherEtapa(valor: string | null): Promise<void> {
		if (valor === null) return fechar();
		await gravar(async () => {
			const resultado = await store.moveEtapa(Number(valor));
			return resultado.ok ? null : ($store.error ?? 'Não foi possível ligar a tarefa à etapa.');
		});
	}
</script>

<TarefaFolhaSituacao
	open={folha === 'situacao'}
	statusAtual={detalhe.status}
	podeFinalizar={detalhe.permissions.can_finalize}
	{salvando}
	{erro}
	onEscolher={escolherSituacao}
	onFechar={fechar}
/>
<TarefaFolhaOpcoes
	open={folha === 'prioridade'}
	titulo="Prioridade"
	opcoes={PRIORIDADES_DA_TAREFA}
	valor={detalhe.prioridade}
	{salvando}
	{erro}
	onEscolher={(valor) => void gravar(() => gravarCampos(store, detalhe.id, { prioridade: valor }))}
	onFechar={fechar}
/>
<TarefaFolhaOpcoes
	open={folha === 'tipo'}
	titulo="Tipo"
	opcoes={TIPOS_DA_TAREFA}
	valor={detalhe.tipo_pedido}
	{salvando}
	{erro}
	onEscolher={(valor) => void gravar(() => gravarCampos(store, detalhe.id, { tipo_pedido: valor }))}
	onFechar={fechar}
/>
<TarefaFolhaOpcoes
	open={folha === 'etapa' && etapaAberta}
	titulo="Etapa"
	opcoes={opcoesDeEtapa}
	valor={detalhe.etapa ? String(detalhe.etapa.id) : null}
	{salvando}
	{erro}
	onEscolher={(valor) => void escolherEtapa(valor)}
	onFechar={fechar}
/>
<TarefaFolhaResponsaveis
	open={folha === 'responsaveis'}
	selecionados={detalhe.assignees}
	carregar={() => candidatosDaTarefa(detalhe.id)}
	{salvando}
	{erro}
	onConfirmar={escolherResponsaveis}
	onFechar={fechar}
/>
