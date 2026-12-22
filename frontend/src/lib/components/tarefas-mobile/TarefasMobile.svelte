<script lang="ts">
	/**
	 * Página Tarefas no celular (até 767px), desenho 10A aprovado em 05/12/2026:
	 * título grande, busca "Buscar tarefa ou projeto", fileira de filtros (ajustes
	 * com selo + "Minhas", "Para eu validar", "Alta prioridade") e a lista
	 * agrupada POR SITUAÇÃO (padrão) ou POR PROJETO (seção "Agrupar por" da folha
	 * Filtros), com as finalizadas recolhidas em "Concluídas N ›" no fim nos dois
	 * modos. Sem linha de contagem entre a fileira e a lista (saiu em 07/12/2026:
	 * a tela tinha texto demais); o "Limpar filtros" fica no cartão de vazio.
	 *
	 * Estados:
	 * - carregando: cartões cinza;
	 * - erro sem nada na tela: aviso + "Tentar de novo";
	 * - nenhuma tarefa no escopo (sem área escolhida): cartão 3C "Nenhuma tarefa
	 *   com você ainda." + "Nova tarefa +", sem a fileira de filtros (10B-2);
	 * - filtro/busca sem resultado: cartão leve + "Limpar filtros" (10A-3).
	 *
	 * Dados: `GET /api/tarefas?todas=1` (o hub inteiro numa chamada, com o
	 * `?orgao=` do escopo de área do app); filtros e busca rodam no aparelho
	 * (`utils/tarefasPaginaMobile.ts` + `utils/filtrosTarefasMobile.ts`).
	 * "Mostrar arquivadas" busca `?modo=arquivadas` uma vez por área. Reabre com
	 * o último payload (SWR) e revalida. Os filtros e o agrupamento ficam em
	 * memória até recarregar; abre em "Minhas", por situação. A folha Filtros
	 * aplica os dois juntos no "Mostrar N tarefas". `?responsavel=`/`?status=` de um link
	 * (o "Minhas tarefas N ›" do Início) valem na chegada e saem da URL.
	 *
	 * "Arquivar concluídas", no título das Concluídas, arquiva em lote as
	 * finalizadas que a tela mostra (`ArquivarConcluidasMobile`, o fluxo do
	 * "Arquivar finalizados" do desktop) e busca a lista de novo.
	 *
	 * Tocar numa tarefa abre o detalhe mobile dela dentro do projeto
	 * (`/projetos/<id>?aba=tarefas&tarefa=<id>`); o "voltar" de lá volta aqui.
	 * O "+" abre a Nova tarefa com escolha de projeto (`NovaTarefaDaPagina`).
	 *
	 * Exemplo: `{#if $telaMobile}<TarefasMobile />{:else}…desktop…{/if}`
	 */
	import { onDestroy, untrack } from 'svelte';
	import { get } from 'svelte/store';
	import { base } from '$app/paths';
	import { goto, replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import TopoMobile from '$lib/components/mobile/TopoMobile.svelte';
	import BarraAbasMobile from '$lib/components/mobile/BarraAbasMobile.svelte';
	import CampoBuscaMobile from '$lib/components/mobile/CampoBuscaMobile.svelte';
	import CartaoVazio from '$lib/components/mobile/CartaoVazio.svelte';
	import NovaTarefaDaPagina from './NovaTarefaDaPagina.svelte';
	import TarefasPaginaFiltros from './TarefasPaginaFiltros.svelte';
	import TarefasPaginaFolhaFiltros from './TarefasPaginaFolhaFiltros.svelte';
	import TarefasPaginaLista from './TarefasPaginaLista.svelte';
	import ArquivarConcluidasMobile from './ArquivarConcluidasMobile.svelte';
	import { fetchTarefas, peekTarefas } from '$lib/api/tasks';
	import { getTaskDetail } from '$lib/api/taskDrawer';
	import { auth } from '$lib/stores/auth';
	import { orgaoScope, selectOrgaoScope } from '$lib/stores/orgaoScope';
	import { semSessao } from '$lib/utils/erroMobile';
	import { filtrarTarefas, filtrosVazios, juntarComArquivadas, type FiltrosDeTarefas } from '$lib/utils/filtrosTarefasMobile';
	import { agruparTarefasDaPagina, type AgrupamentoDaPagina } from '$lib/utils/agrupamentoTarefasPagina';
	import {
		agrupamentoDaPaginaLembrado,
		buscarTarefas,
		filtrosDaPaginaLembrados,
		filtrosDoLink,
		hrefDaTarefa,
		lembrarAgrupamentoDaPagina,
		lembrarFiltrosDaPagina,
		seloDaPagina,
		tarefaEmFocoDoLink,
		tarefasDoHub,
		vazioDaPagina,
		type TarefaDaPagina
	} from '$lib/utils/tarefasPaginaMobile';
	import { escopoDaPagina, idsParaArquivar } from '$lib/utils/arquivarConcluidasMobile';
	import type { TaskHubData, TaskHubQuery } from '$lib/types/tasks';

	type Folha = 'filtros' | 'nova' | null;

	// Já com o último payload (SWR): na volta do detalhe a lista existe no 1º
	// render, e o navegador consegue devolver a rolagem.
	let hub = $state.raw<TaskHubData | null>(
		peekTarefas({ todas: true, orgao: get(orgaoScope).selectedId ?? undefined })
	);
	let arquivadas = $state.raw<TarefaDaPagina[] | null>(null);
	let erro = $state<string | null>(null);
	let filtros = $state<FiltrosDeTarefas | null>(null);
	let busca = $state('');
	let agrupamento = $state<AgrupamentoDaPagina>(agrupamentoDaPaginaLembrado());
	let folha = $state<Folha>(null);
	let abrindoNova = $state(false);
	let recarga = $state(0);
	let pedidoDeArquivadas: AbortController | null = null;
	/** `?focus_task=` da chegada: abre o detalhe assim que der. */
	let emFoco = $state<number | null>(null);
	let arquivamento = $state<ReturnType<typeof ArquivarConcluidasMobile>>();
	let consultandoArquivamento = $state(false);

	const meuId = $derived($auth.user?.id ?? null);
	const authPronto = $derived($auth.status === 'authenticated' || $auth.status === 'unauthenticated');
	const area = $derived($orgaoScope.selectedId);
	const consulta = $derived<TaskHubQuery>({ todas: true, orgao: area ?? undefined });

	const ativas = $derived(tarefasDoHub(hub));
	const aplicados = $derived(filtros ?? filtrosVazios());
	const universo = $derived(aplicados.arquivadas ? juntarComArquivadas(ativas, arquivadas) : ativas);
	const buscadas = $derived(buscarTarefas(universo, busca));
	const filtradas = $derived(filtrarTarefas(buscadas, aplicados, meuId));
	const agrupadas = $derived(agruparTarefasDaPagina(filtradas, agrupamento));
	const selo = $derived(seloDaPagina(aplicados, area));
	const carregando = $derived(!erro && (hub === null || filtros === null));
	const semNenhuma = $derived(hub !== null && ativas.length === 0 && area === null && !aplicados.arquivadas);
	const vazio = $derived(vazioDaPagina(aplicados, meuId, busca));
	// A folha conta sobre o que a busca deixou (o número bate com a lista).
	const ativasDaBusca = $derived(buscarTarefas(ativas, busca));
	const arquivadasDaBusca = $derived(arquivadas === null ? null : buscarTarefas(arquivadas, busca));
	/** Finalizadas não arquivadas que as Concluídas mostram (filtros e busca valendo). */
	const arquivaveis = $derived(idsParaArquivar(agrupadas.concluidas));

	// Filtros: só depois de saber quem é o usuário ("Minhas" precisa do id) —
	// já no 1º render quando a sessão está carregada.
	untrack(() => {
		if (authPronto) iniciarFiltros();
	});
	$effect(() => {
		if (filtros !== null || !authPronto) return;
		untrack(iniciarFiltros);
	});

	function iniciarFiltros(): void {
		const doLink = filtrosDoLink(page.url.searchParams, meuId);
		emFoco = tarefaEmFocoDoLink(page.url.searchParams);
		filtros = doLink ?? filtrosDaPaginaLembrados(meuId);
		if (doLink) lembrarFiltrosDaPagina(doLink);
		if (filtros.arquivadas) carregarArquivadas();
		if (doLink || emFoco !== null) limparUrl();
	}

	function limparUrl(): void {
		try {
			// O link vale na chegada; o "voltar" para cá não deve reaplicá-lo.
			replaceState(`${base}/tarefas`, page.state);
		} catch {
			// replaceState exige o roteador pronto; sem ele a URL só fica para trás.
		}
	}

	// A lista segue a área do escopo (e as recargas pedidas).
	$effect(() => {
		const atual = consulta;
		void recarga;
		const controle = new AbortController();
		untrack(() => {
			reiniciarArquivadas();
			void carregar(atual, controle.signal);
		});
		return () => controle.abort();
	});

	async function carregar(alvo: TaskHubQuery, sinal: AbortSignal): Promise<void> {
		const emCache = peekTarefas(alvo);
		if (emCache) hub = emCache;
		try {
			const dados = await fetchTarefas(alvo, sinal);
			if (sinal.aborted) return;
			hub = dados;
			erro = null;
		} catch (falha) {
			// Com lista na tela (cache), fica a lista; sem sessão, o cliente já leva ao login.
			if (sinal.aborted || emCache || semSessao(falha)) return;
			hub = null;
			erro = 'Não foi possível carregar as tarefas.';
		}
	}

	function reiniciarArquivadas(): void {
		pedidoDeArquivadas?.abort();
		pedidoDeArquivadas = null;
		arquivadas = null;
		if (filtros?.arquivadas) carregarArquivadas();
	}

	/** Busca as arquivadas da área uma vez (falha = nenhuma). */
	function carregarArquivadas(): void {
		if (pedidoDeArquivadas || arquivadas !== null) return;
		const controle = new AbortController();
		pedidoDeArquivadas = controle;
		fetchTarefas({ ...consulta, modo: 'arquivadas' }, controle.signal)
			.then((dados) => {
				if (!controle.signal.aborted) arquivadas = tarefasDoHub(dados);
			})
			.catch(() => {
				if (!controle.signal.aborted) arquivadas = [];
			})
			.finally(() => {
				if (pedidoDeArquivadas === controle) pedidoDeArquivadas = null;
			});
	}

	onDestroy(() => pedidoDeArquivadas?.abort());

	function mudarFiltros(novos: FiltrosDeTarefas): void {
		filtros = novos;
		lembrarFiltrosDaPagina(novos);
		if (novos.arquivadas) carregarArquivadas();
	}

	/** A área é o escopo do app (o mesmo do Início e de Projetos). */
	function trocarArea(novaArea: number | null, sigla: string | null): void {
		if (novaArea !== area) selectOrgaoScope(novaArea, sigla);
	}

	function aplicarDaFolha(
		novos: FiltrosDeTarefas,
		novaArea: number | null,
		sigla: string | null,
		novoAgrupamento: AgrupamentoDaPagina
	): void {
		folha = null;
		mudarFiltros(novos);
		trocarArea(novaArea, sigla);
		agrupamento = novoAgrupamento;
		lembrarAgrupamentoDaPagina(novoAgrupamento);
	}

	function limpar(): void {
		busca = '';
		mudarFiltros(filtrosVazios());
		trocarArea(null, null);
	}

	function abrirTarefa(tarefa: TarefaDaPagina): void {
		// `interno`: o "voltar" do detalhe usa o histórico e cai de novo aqui.
		void goto(hrefDaTarefa(base, tarefa.project_id, tarefa.id), {
			state: { interno: true } as App.PageState
		});
	}

	// Link de notificação/busca: abre a tarefa (da lista; fora dela, pelo detalhe).
	$effect(() => {
		const id = emFoco;
		if (id === null || hub === null) return;
		emFoco = null;
		untrack(() => void abrirTarefaEmFoco(id));
	});

	async function abrirTarefaEmFoco(id: number): Promise<void> {
		const daLista = ativas.find((tarefa) => tarefa.id === id);
		if (daLista) {
			abrirTarefa(daLista);
			return;
		}
		try {
			const { detail } = await getTaskDetail(id);
			const projetoId = detail.project?.id ?? detail.project_id;
			if (projetoId !== null && projetoId !== undefined) {
				void goto(hrefDaTarefa(base, projetoId, id), { state: { interno: true } as App.PageState });
			}
		} catch {
			// Tarefa sumiu ou sem acesso: fica a lista.
		}
	}

	function arquivarConcluidas(): void {
		void arquivamento?.abrir(escopoDaPagina(area, arquivaveis));
	}

	function tentarDeNovo(): void {
		erro = null;
		recarga += 1;
	}
</script>

<div class="tarefas">
	<header class="topo">
		<TopoMobile titulo="Tarefas" voltar={{ rotulo: 'Voltar para o Início', href: `${base}/dashboard` }} />
		<CampoBuscaMobile bind:valor={busca} placeholder="Buscar tarefa ou projeto" />
		{#if filtros && hub && !semNenhuma}
			<div class="filtros">
				<TarefasPaginaFiltros
					filtros={aplicados}
					{meuId}
					{selo}
					onAjustes={() => (folha = 'filtros')}
					onMudar={mudarFiltros}
					onLimpar={limpar}
				/>
			</div>
		{/if}
	</header>

	<main class="conteudo" aria-busy={carregando}>
		{#if erro && !hub}
			<div class="aviso" role="alert">
				<span>{erro}</span>
				<button type="button" class="tentar" onclick={tentarDeNovo}>Tentar de novo</button>
			</div>
		{:else if carregando}
			<ul class="esqueletos" aria-hidden="true">
				{#each [0, 1, 2, 3, 4] as indice (indice)}
					<li><span class="cinza larga"></span><span class="cinza curta"></span></li>
				{/each}
			</ul>
			<p class="sr-only" role="status">Carregando tarefas…</p>
		{:else if semNenhuma}
			<CartaoVazio
				icone="documento"
				texto="Nenhuma tarefa com você ainda."
				acao={{ rotulo: 'Nova tarefa', aoTocar: () => (folha = 'nova'), abreDialogo: true }}
			/>
		{:else if filtradas.length === 0}
			<CartaoVazio leve icone={vazio.icone} texto={vazio.texto} acao={{ rotulo: 'Limpar filtros', aoTocar: limpar }} />
		{:else}
			<TarefasPaginaLista
				lista={agrupadas}
				onAbrirTarefa={abrirTarefa}
				arquivar={arquivaveis.length > 0
					? { consultando: consultandoArquivamento, onAcionar: arquivarConcluidas }
					: undefined}
			/>
		{/if}
	</main>

	<BarraAbasMobile
		ativa="tarefas"
		rotuloMais="Nova tarefa"
		maisOcupado={abrindoNova}
		onMais={() => (folha = 'nova')}
	/>
</div>

<TarefasPaginaFolhaFiltros
	open={folha === 'filtros'}
	{aplicados}
	areaAplicada={area}
	siglaAplicada={$orgaoScope.selectedSigla}
	agrupamentoAplicado={agrupamento}
	tarefas={ativasDaBusca}
	arquivadas={arquivadasDaBusca}
	{meuId}
	meuNome={$auth.user?.name ?? ''}
	ehAdmin={$auth.user?.is_admin ?? false}
	onPedirArquivadas={carregarArquivadas}
	onAplicar={aplicarDaFolha}
	onFechar={() => (folha = null)}
/>

<ArquivarConcluidasMobile
	bind:this={arquivamento}
	bind:consultando={consultandoArquivamento}
	origem="pagina"
	onArquivadas={() => (recarga += 1)}
/>

<NovaTarefaDaPagina
	open={folha === 'nova'}
	projetoDoFiltro={aplicados.projeto}
	opcoes={hub?.project_options ?? []}
	onFechar={() => (folha = null)}
	onCriada={() => (recarga += 1)}
	onOcupado={(ocupado) => (abrindoNova = ocupado)}
/>

<style>
	.tarefas {
		max-width: 480px;
		margin: 0 auto;
		color: var(--ds-color-neutral-900);
	}
	/* Mesmo topo de Projetos (a troca de aba não pula o título): abaixo do
	   desfoque da barra de status (`--topo-titulo-mobile`, kit). */
	.topo {
		padding: var(--topo-titulo-mobile) 20px 0;
	}
	/* A fileira sobe 6 por conta própria (feita para ficar sob o segmentado). */
	.filtros {
		padding-top: 6px;
	}
	/* Fundo reserva a barra de abas solta (62) + 20 de folga. */
	.conteudo {
		padding: 16px 20px calc(var(--menu-base, 12px) + 82px);
	}
	.esqueletos {
		margin: 0;
		padding: 0;
		list-style: none;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
	}
	.esqueletos li {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 14px 16px;
	}
	.cinza {
		display: block;
		height: 14px;
		border-radius: 4px;
		background: var(--ds-color-neutral-100);
	}
	.cinza.larga {
		width: 78%;
		height: 17px;
	}
	.cinza.curta {
		width: 42%;
	}
	.aviso {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		min-height: 76px;
		padding: 0 12px 0 16px;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.tentar {
		flex: none;
		min-height: 44px;
		padding: 0 18px;
		border: 1px solid var(--ds-color-neutral-200);
		border-radius: 22px;
		background: var(--ds-color-neutral-0);
		color: var(--ds-color-primary-600);
		font: inherit;
		font-size: 15px;
		font-weight: 600;
	}
	.tentar:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}
</style>
