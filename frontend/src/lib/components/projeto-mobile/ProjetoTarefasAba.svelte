<script lang="ts">
	/**
	 * Aba "Tarefas" do detalhe do projeto no app mobile (desenhos 6B e 3C de
	 * 05/12/2026):
	 *
	 * - Topo: botão de ajustes com selo + pílulas rápidas "Minhas", "Alta
	 *   prioridade" e "Criadas por mim"; com filtro, "4 de 26 tarefas · Limpar".
	 *   As pílulas e a folha "Filtros" são o MESMO estado (`FiltrosDeTarefas`),
	 *   guardado em memória por projeto (recarregar a página zera).
	 * - Lista: cartão das abertas terminando em "Nova tarefa +" e o grupo
	 *   recolhido "Concluídas N ›" (`TarefasDoProjetoLista`), cujo título leva
	 *   "Arquivar concluídas" quando há finalizadas não arquivadas: arquiva em
	 *   lote as que a tela mostra (`ArquivarConcluidasMobile`, o fluxo do ícone
	 *   do cabeçalho do projeto na lista de Tarefas do desktop).
	 * - Vazios: projeto sem nenhuma tarefa = sem a fileira de filtros e o
	 *   `CartaoVazio` cheio ("Nenhuma tarefa neste projeto." + "Nova tarefa +");
	 *   filtro sem resultado = `CartaoVazio` leve com "Limpar filtros".
	 *
	 * Dados: `GET /api/tarefas?project=<id>` (o hub em modo lista: não
	 * arquivadas, já com as finalizadas, respeitando o acesso do usuário); o
	 * filtro roda no aparelho. "Mostrar arquivadas" busca `?modo=arquivadas` uma
	 * vez. Reabre com o último payload (SWR) e revalida; `versao` mudou → recarrega.
	 *
	 * Sem margem externa: o container dá a margem lateral (20) e o espaço abaixo
	 * do controle segmentado.
	 *
	 * Exemplo:
	 *   <ProjetoTarefasAba projetoId={114} versao={versaoTarefas} podeCriar={podeEditar}
	 *     onAbrirTarefa={(id) => (tarefaAberta = id)} onNovaTarefa={() => (nova = true)}
	 *     onContagem={(abertas, total) => (totalTarefas = total)} />
	 */
	import { untrack } from 'svelte';
	import CartaoVazio from '$lib/components/mobile/CartaoVazio.svelte';
	import TarefasDoProjetoLista from './TarefasDoProjetoLista.svelte';
	import TarefasFiltrosLinha from './TarefasFiltrosLinha.svelte';
	import TarefasFolhaFiltros from './TarefasFolhaFiltros.svelte';
	import ArquivarConcluidasMobile from '$lib/components/tarefas-mobile/ArquivarConcluidasMobile.svelte';
	import { fetchTarefas, peekTarefas } from '$lib/api/tasks';
	import { auth } from '$lib/stores/auth';
	import { accessErrorMessage, MSG_PROJETO_INACESSIVEL } from '$lib/utils/accessErrorMessages';
	import { separarPorConclusao, tarefasDoProjeto } from '$lib/utils/tarefaMobile';
	import {
		filtrarTarefas,
		filtrosLembrados,
		filtrosVazios,
		juntarComArquivadas,
		lembrarFiltros,
		temFiltro,
		vazioDoFiltro,
		type FiltrosDeTarefas
	} from '$lib/utils/filtrosTarefasMobile';
	import { escopoDoProjeto, idsParaArquivar } from '$lib/utils/arquivarConcluidasMobile';
	import type { TaskCard } from '$lib/types/tasks';

	interface Props {
		projetoId: number;
		onAbrirTarefa: (id: number) => void;
		onNovaTarefa: () => void;
		/** Muda → recarrega a lista. */
		versao?: number;
		/** Sem permissão de criar, as linhas "Nova tarefa +" somem. */
		podeCriar?: boolean;
		onContagem?: (abertas: number, total: number) => void;
		/** Código de cada etapa ("114.3"), para o filtro de etapa bater com o desktop. */
		codigos?: ReadonlyMap<number, string>;
	}

	let {
		projetoId,
		onAbrirTarefa,
		onNovaTarefa,
		versao = 0,
		podeCriar = true,
		onContagem,
		codigos
	}: Props = $props();

	let tarefas = $state<TaskCard[] | null>(null);
	let arquivadas = $state<TaskCard[] | null>(null);
	let erro = $state<string | null>(null);
	let filtros = $state<FiltrosDeTarefas>(filtrosVazios());
	let folhaAberta = $state(false);
	let pedidoDeArquivadas: AbortController | null = null;
	let arquivamento = $state<ReturnType<typeof ArquivarConcluidasMobile>>();
	let consultandoArquivamento = $state(false);

	const meuId = $derived($auth.user?.id ?? null);
	const universo = $derived(
		filtros.arquivadas ? juntarComArquivadas(tarefas ?? [], arquivadas) : (tarefas ?? [])
	);
	const filtradas = $derived(filtrarTarefas(universo, filtros, meuId));
	const grupos = $derived(separarPorConclusao(filtradas));
	const semNenhuma = $derived(tarefas !== null && tarefas.length === 0 && !temFiltro(filtros));
	const vazio = $derived(vazioDoFiltro(filtros, meuId));
	/** Finalizadas não arquivadas que as Concluídas mostram (filtros valendo). */
	const arquivaveis = $derived(idsParaArquivar(grupos.concluidas));

	$effect(() => {
		const id = projetoId;
		void versao;
		const controle = new AbortController();
		untrack(() => {
			filtros = filtrosLembrados(id);
			reiniciarArquivadas();
			void carregar(id, controle.signal);
		});
		return () => controle.abort();
	});

	async function carregar(id: number, sinal: AbortSignal): Promise<void> {
		const consulta = { project: String(id) };
		const emCache = peekTarefas(consulta);
		if (emCache && tarefas === null) aplicar(tarefasDoProjeto(emCache, id));
		try {
			const dados = await fetchTarefas(consulta, sinal);
			if (!sinal.aborted) aplicar(tarefasDoProjeto(dados, id));
		} catch (falha) {
			if (sinal.aborted || tarefas !== null) return;
			erro = accessErrorMessage(falha, MSG_PROJETO_INACESSIVEL, 'Não foi possível carregar as tarefas.');
		}
	}

	function aplicar(lista: TaskCard[]): void {
		tarefas = lista;
		erro = null;
		const { abertas } = separarPorConclusao(lista);
		onContagem?.(abertas.length, lista.length);
	}

	/** Projeto ou versão mudou: as arquivadas antigas não valem; rebusca se o filtro pede. */
	function reiniciarArquivadas(): void {
		pedidoDeArquivadas?.abort();
		pedidoDeArquivadas = null;
		arquivadas = null;
		if (filtros.arquivadas) carregarArquivadas();
	}

	/** Busca as arquivadas do projeto uma vez (sem lista = falha tratada como nenhuma). */
	function carregarArquivadas(): void {
		if (pedidoDeArquivadas || arquivadas !== null) return;
		const id = projetoId;
		const controle = new AbortController();
		pedidoDeArquivadas = controle;
		fetchTarefas({ project: String(id), modo: 'arquivadas' }, controle.signal)
			.then((dados) => {
				if (!controle.signal.aborted) arquivadas = tarefasDoProjeto(dados, id);
			})
			.catch(() => {
				if (!controle.signal.aborted) arquivadas = [];
			})
			.finally(() => {
				if (pedidoDeArquivadas === controle) pedidoDeArquivadas = null;
			});
	}

	function mudarFiltros(novos: FiltrosDeTarefas): void {
		filtros = novos;
		lembrarFiltros(projetoId, novos);
		if (novos.arquivadas) carregarArquivadas();
	}

	function aplicarDaFolha(novos: FiltrosDeTarefas): void {
		mudarFiltros(novos);
		folhaAberta = false;
	}

	function limpar(): void {
		mudarFiltros(filtrosVazios());
	}

	function arquivarConcluidas(): void {
		void arquivamento?.abrir(escopoDoProjeto(projetoId, arquivaveis));
	}

	/** Lote feito: a lista e as arquivadas (se o filtro as mostra) vêm de novo. */
	function recarregarDepoisDeArquivar(): void {
		reiniciarArquivadas();
		void carregar(projetoId, new AbortController().signal);
	}

	function tentarDeNovo(): void {
		erro = null;
		void carregar(projetoId, new AbortController().signal);
	}
</script>

<section class="aba" aria-busy={tarefas === null && !erro}>
	{#if erro}
		<div class="aviso" role="alert">
			<p>{erro}</p>
			<button type="button" class="tentar" onclick={tentarDeNovo}>Tentar de novo</button>
		</div>
	{:else if semNenhuma}
		<CartaoVazio
			icone="documento"
			texto="Nenhuma tarefa neste projeto."
			acao={podeCriar ? { rotulo: 'Nova tarefa', aoTocar: onNovaTarefa, abreDialogo: true } : undefined}
		/>
	{:else if tarefas}
		<TarefasFiltrosLinha
			{filtros}
			{meuId}
			mostradas={filtradas.length}
			total={universo.length}
			onAjustes={() => (folhaAberta = true)}
			onMudar={mudarFiltros}
			onLimpar={limpar}
		/>
		<div class="lista">
			{#if filtradas.length === 0}
				<CartaoVazio
					leve
					icone={vazio.icone}
					texto={vazio.texto}
					acao={{ rotulo: 'Limpar filtros', aoTocar: limpar }}
				/>
			{:else}
				<TarefasDoProjetoLista
					abertas={grupos.abertas}
					concluidas={grupos.concluidas}
					{podeCriar}
					{onAbrirTarefa}
					{onNovaTarefa}
					arquivar={arquivaveis.length > 0
						? { consultando: consultandoArquivamento, onAcionar: arquivarConcluidas }
						: undefined}
				/>
			{/if}
		</div>
	{/if}
</section>

<ArquivarConcluidasMobile
	bind:this={arquivamento}
	bind:consultando={consultandoArquivamento}
	origem="projeto"
	onArquivadas={recarregarDepoisDeArquivar}
/>

<TarefasFolhaFiltros
	open={folhaAberta}
	aplicados={filtros}
	tarefas={tarefas ?? []}
	{arquivadas}
	{codigos}
	{meuId}
	meuNome={$auth.user?.name ?? ''}
	onPedirArquivadas={carregarArquivadas}
	onAplicar={aplicarDaFolha}
	onFechar={() => (folhaAberta = false)}
/>

<style>
	.aba {
		display: flex;
		flex-direction: column;
	}
	.lista {
		margin-top: 12px;
	}
	.aviso {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 4px;
	}
	.aviso p {
		margin: 8px 0 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.tentar {
		min-height: 44px;
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--ds-color-primary-600);
		font: inherit;
		font-size: 17px;
		font-weight: 600;
	}
	.tentar:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
		border-radius: 8px;
	}
</style>
