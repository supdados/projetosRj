<script lang="ts">
	/**
	 * Tela "Projetos Pendentes". Consome `GET /api/projetos-pendentes` via
	 * `$lib/api/pendentes` e renderiza a lista com os componentes compartilhados
	 * Card/Badge (reusados, não editados) e o card específico desta tela
	 * (`PendingProjectCard`). Filtros de período, responsável e órgão re-buscam
	 * server-side (o `orgao_scope` é aplicado no backend).
	 *
	 * Mutações: botão de status cíclico por etapa, quick-add de tarefas (drawer
	 * por etapa reusando o TaskDrawer), expandir/recolher "outras etapas" com
	 * persistência em localStorage e botões globais Expandir/Recolher todas.
	 *
	 * Celular (até 767px): a tela é a `PendentesMobile` (mesma API e mesmos
	 * textos, com a área do escopo do app) e o "Novo Projeto" é o fluxo mobile.
	 */
	import { onMount, untrack } from 'svelte';
	import { get as readStore } from 'svelte/store';
	import { base } from '$app/paths';
	import { goto } from '$app/navigation';
	import { fetchPendentes, peekPendentes } from '$lib/api/pendentes';
	import { fetchProjects, type CreateProjectResult } from '$lib/api/projects';
	import { ApiClientError } from '$lib/api/client';
	import type {
		PendingData,
		PendingFilters,
		PendingOrdem,
		PendingPeriodo
	} from '$lib/types/pendentes';
	import type { ProjectsListOptions } from '$lib/types/projects';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import AppIcon from '$lib/components/AppIcon.svelte';
	import Button from '$lib/components/Button.svelte';
	import CountBadge from '$lib/components/CountBadge.svelte';
	import PendingProjectCard from '$lib/components/PendingProjectCard.svelte';
	import PaginationBar from '$lib/components/PaginationBar.svelte';
	import ApenasEstaAreaChip from '$lib/components/ApenasEstaAreaChip.svelte';
	import OrgaoTreeSelect from '$lib/components/OrgaoTreeSelect.svelte';
	import type { OrgaoSelectOption } from '$lib/types/orgaoTreeSelect';
	import { guardarTarefas } from '$lib/utils/tarefasGuardadas';
	import { fetchStageTasks } from '$lib/api/pendentesMutations';
	import StageTaskQuickAdd from '$lib/components/StageTaskQuickAdd.svelte';
	import TaskDrawer from '$lib/components/TaskDrawer.svelte';
	import CriarProjetoModal from '$lib/components/CriarProjetoModal.svelte';
	import NovoProjetoMobile from '$lib/components/novo-projeto-mobile/NovoProjetoMobile.svelte';
	import PendentesMobile from '$lib/components/pendentes-mobile/PendentesMobile.svelte';
	import { telaMobile } from '$lib/stores/telaMobile';
	import LoadErrorState from '$lib/components/LoadErrorState.svelte';
	import { opcoesDePrioridadeDoMenu } from '$lib/utils/taskLabels';
	import {
		ORDEM_PADRAO_DE_PENDENTES,
		ORDENS_DE_PENDENTES,
		ROTULOS_DAS_ORDENS_DE_PENDENTES,
		ordemDePendentesValida
	} from '$lib/utils/pendentesOrdem';
	import PendentesSkeleton from '$lib/components/skeletons/PendentesSkeleton.svelte';
	import SelectMenu from '$lib/components/SelectMenu.svelte';
	import type { SelectMenuOption } from '$lib/types/selectMenu';
	import { createTaskDrawerStore } from '$lib/stores/taskDrawer';
	import { flash } from '$lib/stores/flash';

	/** Chave de persistência do estado expandido (mesma semântica do legado). */
	const EXPANDED_STORAGE_KEY = 'pendingExpandedProjects';

	/**
	 * Rótulos de período conhecidos no cliente (espelham `period_label_map` do
	 * backend, routes/projects/views.py). Servem de fallback síncrono para o
	 * subtítulo do header renderizar JUNTO com o título no primeiro paint, sem
	 * esperar o fetch. Quando `data` chega, o mapa do backend tem precedência.
	 */
	const PERIOD_LABELS: Record<PendingPeriodo, string> = {
		atrasados: 'Atrasados',
		'7dias': 'Próximos 7 Dias',
		'14dias': 'Próximos 14 Dias',
		'21dias': 'Próximos 21 Dias'
	};

	type LoadState = 'loading' | 'ready' | 'error';

	/**
	 * SWR: chave = os mesmos filtros default do estado inicial (nenhum vem de
	 * querystring de rota nesta tela). Com cache mostra os pendentes já e revalida
	 * em silêncio; sem cache, skeleton (ver `load()` abaixo).
	 */
	const initialFilters: PendingFilters = {
		periodo: 'atrasados',
		search: '',
		responsavel: '',
		prioridade: '',
		orgao: null,
		page: 1
	};
	const initialData = peekPendentes(initialFilters);
	let loadState = $state<LoadState>(initialData ? 'ready' : 'loading');
	let data = $state<PendingData | null>(initialData);
	let errorMessage = $state<string>('');

	/** Janela de debounce da busca textual (ms) — paridade com a tela de Projetos. */
	const DEBOUNCE_MS = 300;

	/** Opções de prioridade (lista canônica; o backend filtra por igualdade). */
	const PRIORIDADE_OPTIONS: SelectMenuOption[] = opcoesDePrioridadeDoMenu();

	// Filtros controlados pela UI; a busca acontece server-side.
	let periodo = $state<PendingPeriodo>('atrasados');
	let search = $state<string>('');
	let responsavel = $state<string>('');
	let prioridade = $state<string>('');
	let orgao = $state<number | null>(null);
	// Modo "Apenas esta área": órgão selecionado SEM os descendentes. Reseta em
	// toda troca de órgão.
	let apenasOrgao = $state<boolean>(false);
	let page = $state<number>(1);

	// Ordem da lista: não é filtro (fora do "Limpar filtros" e do selo).
	const ORDEM_OPTIONS: SelectMenuOption[] = ORDENS_DE_PENDENTES.map((value) => ({
		value,
		label: ROTULOS_DAS_ORDENS_DE_PENDENTES[value]
	}));
	let ordenar = $state<PendingOrdem>(ORDEM_PADRAO_DE_PENDENTES);

	// Criar projeto pelo header (mesmo botão/fluxo de Home e Projetos): as opções
	// do formulário vivem no payload de /api/projetos; busca sob demanda na 1ª
	// abertura e reaproveita. Sucesso fecha, avisa e vai ao projeto.
	let createModalOpen = $state(false);
	let createOptions = $state<ProjectsListOptions | null>(null);
	let openingCreate = $state(false);
	// Celular: projeto criado sem sair da tela recarrega a lista da PendentesMobile.
	let recargaMobile = $state(0);

	async function openCreateModal(): Promise<void> {
		if (openingCreate) return;
		if (!createOptions) {
			openingCreate = true;
			try {
				createOptions = (await fetchProjects({})).options;
			} catch (err) {
				flash.danger(
					err instanceof Error ? err.message : 'Falha ao preparar o formulário de novo projeto.'
				);
				return;
			} finally {
				openingCreate = false;
			}
		}
		createModalOpen = true;
	}

	function onProjectCreated(result: CreateProjectResult): void {
		createModalOpen = false;
		flash.success(result.message);
		const target = result.redirect_to.startsWith('/')
			? `${base}${result.redirect_to}`
			: result.redirect_to;
		void goto(target);
	}

	/** Sucesso dispensado sem "Ver o projeto": flash + lista atualizada. */
	function onProjectCreatedDismissed(result: CreateProjectResult): void {
		flash.success(result.message);
		if (readStore(telaMobile)) {
			recargaMobile += 1;
			return;
		}
		void load();
	}

	let inFlight: AbortController | null = null;
	let debounceTimer: ReturnType<typeof setTimeout> | null = null;

	async function load(): Promise<void> {
		const filters: PendingFilters = {
			periodo,
			search,
			responsavel,
			prioridade,
			orgao,
			apenas_orgao: orgao !== null && apenasOrgao ? true : undefined,
			ordenar,
			page
		};
		// SWR: com cache dos filtros correntes mostra o dado antigo já (sem
		// skeleton) e a revalidação abaixo troca em silêncio; sem cache, skeleton.
		const cached = peekPendentes(filters);
		// Sem cache destes filtros, descarta as linhas da consulta anterior.
		data = cached;
		if (cached) {
			loadState = 'ready';
		} else {
			loadState = 'loading';
		}
		errorMessage = '';
		inFlight?.abort();
		const controller = new AbortController();
		inFlight = controller;

		try {
			const next = await fetchPendentes(filters, controller.signal);
			if (controller.signal.aborted) return;
			data = next;
			// Reset do decremento local: o backend já reflete o estado atual.
			focusDelta = 0;
			// Reconcilia os filtros com o que o backend efetivamente aplicou.
			periodo = next.filtro_periodo;
			search = next.search_query;
			responsavel = next.selected_responsavel;
			prioridade = next.selected_priority;
			orgao = next.selected_orgao;
			ordenar = ordemDePendentesValida(next.selected_ordenacao);
			page = next.pagination.page;
			loadState = 'ready';
		} catch (err) {
			if (controller.signal.aborted) return;
			// 401 já redirecionou; aqui tratamos os demais erros.
			if (err instanceof ApiClientError && err.code === 'unauthenticated') return;
			const message =
				err instanceof Error ? err.message : 'Falha ao carregar os projetos pendentes.';
			// Revalidação falhou com dado stale na tela: mantém o dado e avisa via
			// flash, em vez de trocar a lista inteira pelo painel de erro.
			if (data) {
				flash.danger(message);
				return;
			}
			errorMessage = message;
			loadState = 'error';
		}
	}

	function onPeriodoSelect(value: string | null): void {
		periodo = (value ?? 'atrasados') as PendingPeriodo;
		page = 1;
		void load();
	}

	/** Busca textual com debounce: agenda o reload ao parar de digitar. */
	function onSearchInput(): void {
		if (debounceTimer) clearTimeout(debounceTimer);
		debounceTimer = setTimeout(() => {
			page = 1;
			void load();
		}, DEBOUNCE_MS);
	}

	/** Enter na busca: dispara imediatamente (sem esperar o debounce). */
	function onSearchSubmit(event: SubmitEvent): void {
		event.preventDefault();
		if (debounceTimer) clearTimeout(debounceTimer);
		page = 1;
		void load();
	}

	function onOrdemSelect(value: string | null): void {
		ordenar = ordemDePendentesValida(value);
		page = 1;
		void load();
	}

	function onResponsavelSelect(value: string | null): void {
		responsavel = value ?? '';
		page = 1;
		void load();
	}

	function onPrioridadeSelect(value: string | null): void {
		prioridade = value ?? '';
		page = 1;
		void load();
	}

	/** Seleção no OrgaoTreeSelect (null = "Todas as áreas"): mesmo fluxo do onchange. */
	function onOrgaoSelect(selecionado: number | null): void {
		orgao = selecionado;
		apenasOrgao = false;
		page = 1;
		void load();
	}

	function toggleApenasOrgao(): void {
		apenasOrgao = !apenasOrgao;
		page = 1;
		void load();
	}

	function clearFilters(): void {
		if (debounceTimer) clearTimeout(debounceTimer);
		periodo = 'atrasados';
		search = '';
		responsavel = '';
		prioridade = '';
		orgao = null;
		apenasOrgao = false;
		page = 1;
		void load();
	}

	function goToPage(target: number): void {
		const tp = pagination?.total_pages ?? 1;
		if (target < 1 || target > tp || target === page) return;
		page = target;
		void load();
	}

	/** Store do drawer reusada pelo quick-add (NÃO recriar dentro do drawer). */
	const drawer = createTaskDrawerStore();

	/** Set de IDs de projeto expandidos (persistido em localStorage). */
	let expandedProjects = $state<Set<string>>(new Set());

	/** Decremento local do contador global "Projetos no foco". */
	let focusDelta = $state<number>(0);

	/** Referências aos cards montados, para sincronizar progresso pós quick-add. */
	let cardRefs = $state<Record<number, PendingProjectCard | undefined>>({});

	/** Pedido de quick-add ativo (ou `null` quando fechado). */
	interface QuickAddRequest {
		projectId: number;
		projectTitulo: string;
		etapaId: number;
		etapaDescricao: string;
		etapaNumero: string;
		etapaDatas: string;
		stageDone: boolean;
	}
	let quickAdd = $state<QuickAddRequest | null>(null);

	/** Busca as tarefas quando o mouse chega à pílula, para a gaveta abrir com elas. */
	const tarefasGuardadas = guardarTarefas((etapaId) =>
		fetchStageTasks(projetoDaEtapa(etapaId), etapaId)
	);

	function projetoDaEtapa(etapaId: number): number {
		const dona = data?.projetos.find((row) =>
			[...row.etapas_visiveis, ...row.etapas_outras].some((etapa) => etapa.id === etapaId)
		);
		// A lista pode ter mudado com a gaveta aberta: vale o projeto que a abriu.
		return dona?.project.id ?? quickAdd?.projectId ?? 0;
	}

	function readExpandedSet(): Set<string> {
		if (typeof localStorage === 'undefined') return new Set();
		try {
			const raw = localStorage.getItem(EXPANDED_STORAGE_KEY);
			if (!raw) return new Set();
			const parsed = JSON.parse(raw) as unknown;
			return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
		} catch {
			return new Set();
		}
	}

	function saveExpandedSet(set: Set<string>): void {
		if (typeof localStorage === 'undefined') return;
		try {
			localStorage.setItem(EXPANDED_STORAGE_KEY, JSON.stringify([...set]));
		} catch {
			// localStorage indisponível (modo privado): ignora a persistência.
		}
	}

	function setProjectExpanded(projectId: number, expanded: boolean): void {
		const next = new Set(expandedProjects);
		if (expanded) next.add(String(projectId));
		else next.delete(String(projectId));
		expandedProjects = next;
		saveExpandedSet(next);
	}

	function openQuickAdd(request: QuickAddRequest): void {
		quickAdd = request;
	}

	function closeQuickAdd(): void {
		if (quickAdd) tarefasGuardadas.antecipar(quickAdd.etapaId);
		quickAdd = null;
	}

	/** Sincroniza a pílula done/total do card após mutação no quick-add. */
	function syncEtapaProgress(etapaId: number, done: number, total: number): void {
		if (!quickAdd) return;
		// Também no mapa da página: o card se re-semeia dele a cada recarga.
		if (data) data.etapa_task_progress[String(etapaId)] = { done, total };
		cardRefs[quickAdd.projectId]?.syncEtapaProgress(etapaId, done, total);
	}

	/** Um projeto saiu do foco (todas as etapas concluídas): decrementa o total. */
	function onProjectDefocused(): void {
		focusDelta += 1;
	}

	// Celular: a lista é a da PendentesMobile (consulta própria, com a área do
	// escopo do app); o desktop só busca quando a tela vira desktop (giro, janela).
	let desktopPendente = $state(false);
	onMount(() => {
		expandedProjects = readExpandedSet();
		if (readStore(telaMobile)) desktopPendente = true;
		else void load();
		return () => {
			if (debounceTimer) clearTimeout(debounceTimer);
			inFlight?.abort();
		};
	});
	$effect(() => {
		if (!desktopPendente || $telaMobile) return;
		desktopPendente = false;
		untrack(() => void load());
	});

	const summary = $derived(data?.summary_counts ?? null);
	const pagination = $derived(data?.pagination ?? null);
	// Fica durante a recarga (a linha não pula ao trocar a ordem); some na lista vazia.
	const mostrarOrdem = $derived(
		loadState !== 'error' && (data === null || data.projetos.length > 0)
	);
	/** Opções de período rotuladas pelo backend (`period_options`). */
	const periodOptions = $derived(data?.period_options ?? []);
	const periodoMenuOptions = $derived<SelectMenuOption[]>(
		periodOptions.map((option) => ({ value: option.value, label: option.label }))
	);
	const responsavelMenuOptions = $derived<SelectMenuOption[]>(
		(data?.responsaveis_options ?? []).map((nome) => ({ value: nome, label: nome }))
	);
	/**
	 * Rótulo da janela ativa. Deriva do estado local `periodo` (já definido no
	 * primeiro render) via `PERIOD_LABELS`, então o subtítulo aparece JUNTO com o
	 * título — sem o flicker de esperar o `periodo_label` vindo do fetch. O mapa
	 * do backend tem precedência assim que `data` carrega.
	 */
	const periodoLabel = $derived(data?.period_label_map?.[periodo] ?? PERIOD_LABELS[periodo]);
	const hasActiveFilters = $derived(
		periodo !== 'atrasados' ||
			search.trim() !== '' ||
			responsavel !== '' ||
			prioridade !== '' ||
			orgao !== null
	);
	// Opções achatadas p/ o OrgaoTreeSelect (a árvore é montada por `pai_id`).
	const orgaoTreeOptions = $derived(
		(data?.orgaos_options ?? []).map(
			(o): OrgaoSelectOption => ({
				value: Number(o.value),
				label: o.label,
				sigla: o.sigla,
				nome: o.nome,
				pai_id: o.pai_id,
				is_inactive: o.is_inactive
			})
		)
	);
	// O chip "Apenas esta área" só existe quando o órgão filtrado tem filhos.
	const orgaoTemFilhos = $derived(
		orgao !== null &&
			(data?.orgaos_options ?? []).some(
				(o) => o.pai_id != null && Number(o.pai_id) === orgao
			)
	);
	const selectedOrgaoLabel = $derived(
		orgao === null
			? ''
			: (data?.orgaos_options.find((o) => o.value === String(orgao))?.label ?? '')
	);
	/** Subtítulo plano do header (PageHeader recebe texto, não markup). */
	const headerSubtitle = $derived(
		[
			periodoLabel ? `Janela ativa: ${periodoLabel}` : '',
			responsavel ? `Responsável: ${responsavel}` : '',
			selectedOrgaoLabel ? `Área responsável: ${selectedOrgaoLabel}` : ''
		]
			.filter(Boolean)
			.join(' · ')
	);
</script>

<svelte:head>
	<title>ProjetosRJ — Projetos Pendentes</title>
</svelte:head>

<!-- Celular (até 767px): layout próprio (desenho mobile), com a MESMA API e o
	 mesmo "Novo Projeto". O shell (app) já tirou topnav, rodapé e o <main> rolável. -->
{#if $telaMobile}
	<PendentesMobile
		onNovoProjeto={openCreateModal}
		abrindoNovoProjeto={openingCreate}
		recarga={recargaMobile}
	/>
{:else}
<section aria-labelledby="pendentes-title" class="flex flex-col gap-4">
	<!-- CARD ÚNICO header + filtros (padrão da tela de Tarefas): chrome de card
		 no wrapper, PageHeader compacto `embedded` e a linha de filtros embutida
		 abaixo de um divisor fino. -->
	<div class="rounded-xl border border-border-subtle bg-surface shadow-sm">
	<PageHeader compact embedded class="min-h-[3.5rem]" subtitle={headerSubtitle} labelId="pendentes-title">
		{#snippet titleContent()}
			<span>Projetos pendentes</span>
			{#if summary}
				{@const totalFoco = Math.max(0, summary.total_projects - focusDelta)}
				<CountBadge class="ml-2">{totalFoco} {totalFoco === 1 ? 'projeto' : 'projetos'} no foco</CountBadge>
			{/if}
		{/snippet}
		{#snippet actions()}
			<!-- Mesmo botão "Novo Projeto" de Home e Projetos (Button size="sm"). O
				 pré-fetch das opções do formulário mostra progresso no próprio botão:
				 sem isso o clique parece morto até o modal abrir (ou o toast de erro). -->
			<Button size="sm" onclick={openCreateModal} disabled={openingCreate} aria-busy={openingCreate}>
				{#snippet icon()}
					<i
						class="fas {openingCreate ? 'fa-spinner fa-spin' : 'fa-plus'}"
						aria-hidden="true"
					></i>
				{/snippet}
				{openingCreate ? 'Abrindo…' : 'Novo Projeto'}
			</Button>
		{/snippet}
	</PageHeader>

	<!-- Linha de filtros embutida (re-buscam server-side). Ordem: Período · Busca
		 · Órgãos (só quando o usuário acessa mais de um) · Responsáveis · Prioridade.
		 Campos SEM rótulos — os placeholders identificam cada um (aria-label cobre a
		 acessibilidade), no MESMO estilo dos selects da tela de Tarefas/Projetos. -->
	<form
		class="flex flex-wrap items-center gap-2 border-t border-border-subtle px-4 py-2.5"
		role="search"
		aria-label="Filtros de projetos pendentes"
		onsubmit={onSearchSubmit}
	>
		<!-- Largura FIXA e idêntica nas 3 telas (Projetos/Pendentes/Tarefas):
			 flex-1 fazia a busca variar conforme os filtros vizinhos de cada tela. -->
		<div
			class="relative {orgaoTemFilhos
				? 'min-w-[12rem] max-w-[26rem] flex-[1_1_12rem]'
				: 'w-full min-w-[14rem] max-w-[26rem]'}"
		>
			<i
				class="fas fa-search pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-text-muted"
				aria-hidden="true"
			></i>
			<input
				id="pendentesSearch"
				name="search"
				type="search"
				autocomplete="off"
				bind:value={search}
				oninput={onSearchInput}
				aria-label="Busca livre"
				placeholder="Digite título, área responsável ou indicador…"
				class="h-9 w-full rounded-lg border border-border-subtle bg-surface pl-8 pr-2.5 text-md text-text-primary placeholder:text-text-muted transition-colors duration-fast focus:border-brand focus:outline-none"
			/>
		</div>

		<div class="min-w-[11rem] flex-1">
			<SelectMenu
				id="periodoFilter"
				options={periodoMenuOptions}
				value={periodo}
				onSelect={onPeriodoSelect}
				disabled={periodOptions.length === 0}
				ariaLabel="Filtrar por período"
			/>
		</div>

		{#if data && data.orgaos_options.length > 1}
			<div
				class="flex {orgaoTemFilhos
					? 'min-w-[15.5rem] max-w-[26rem] flex-[1_1_7rem]'
					: 'min-w-[11rem] flex-1'}"
			>
				<div class="min-w-0 flex-1">
					<OrgaoTreeSelect
						id="orgaoFilter"
						options={orgaoTreeOptions}
						value={orgao}
						onSelect={onOrgaoSelect}
						allowTodos
						ariaLabel="Filtrar por área responsável"
						placeholder="Todas as áreas"
						attachedRight={orgaoTemFilhos}
					/>
				</div>
				{#if orgaoTemFilhos}
					<ApenasEstaAreaChip ativo={apenasOrgao} onToggle={toggleApenasOrgao} />
				{/if}
			</div>
		{/if}

		<div class="min-w-[11rem] flex-1">
			<SelectMenu
				id="responsavelFilter"
				options={responsavelMenuOptions}
				value={responsavel || null}
				onSelect={onResponsavelSelect}
				disabled={!data || data.responsaveis_options.length === 0}
				searchable
				allowAll
				allLabel="Todos os responsáveis"
				ariaLabel="Filtrar por responsável"
			/>
		</div>

		<div class="min-w-[11.75rem] flex-1">
			<SelectMenu
				id="prioridadeFilter"
				options={PRIORIDADE_OPTIONS}
				value={prioridade || null}
				onSelect={onPrioridadeSelect}
				allowAll
				allLabel="Todas as prioridades"
				ariaLabel="Filtrar por prioridade"
			/>
		</div>

		{#if hasActiveFilters}
			<button
				type="button"
				onclick={clearFilters}
				title="Limpar filtros"
				aria-label="Limpar filtros"
				class="ml-auto inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border-subtle bg-surface text-text-secondary transition-colors duration-fast hover:bg-surface-muted hover:text-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
			>
				<i class="fas fa-filter-circle-xmark" aria-hidden="true"></i>
			</button>
		{/if}
	</form>
	</div>

	{#if mostrarOrdem}
		<!-- Ordem da lista, à direita e fora do card de filtros (a fileira deles já
			 está cheia). As margens negativas aproximam a linha da lista. -->
		<div class="-mb-2.5 -mt-1.5 mr-1 flex justify-end">
			<div class="w-max">
				<SelectMenu
					id="ordemPendentes"
					unstyled
					align="right"
					options={ORDEM_OPTIONS}
					value={ordenar}
					onSelect={onOrdemSelect}
					ariaLabel="Ordenar por"
					trigger={ordemTrigger}
				/>
			</div>
		</div>
	{/if}

	{#if loadState === 'loading' && !data}
		<p role="status" aria-live="polite" class="sr-only">Carregando projetos pendentes…</p>
		<PendentesSkeleton />
	{:else if loadState === 'error'}
		<LoadErrorState message={errorMessage} onRetry={() => load()} />
	{:else if data}
		{#if data.projetos.length === 0}
			<!-- Estado vazio no MESMO padrão da lista de Projetos: quadro suave com
				 ícone emoldurado (primary-100), título heading e texto muted. -->
			<div
				role="status"
				aria-live="polite"
				class="rounded-lg border border-dashed border-border-strong bg-surface-muted px-4 py-8 text-center"
			>
				<div
					class="mx-auto mb-3 inline-flex h-14 w-14 items-center justify-center rounded-xl border border-brand-soft bg-wash-neutral text-xl text-brand"
				>
					<AppIcon id="conclusao" size={28} />
				</div>
				<h2 class="m-0 font-heading text-xl font-bold text-text-primary">
					Nenhum projeto pendente para os filtros selecionados.
				</h2>
				<p class="mb-0 mt-1.5 text-sm text-text-muted">
					Ajuste os filtros para explorar outras frentes de acompanhamento.
				</p>
			</div>
		{:else}
			<!-- Lista + pager num wrapper gap-4 → distância padrão (16px) até o pager. -->
			<div class="flex flex-col gap-4">
				<div class="flex flex-col gap-4" aria-busy={loadState !== 'ready'}>
					{#each data.projetos as row (row.project.id)}
						<PendingProjectCard
							bind:this={cardRefs[row.project.id]}
							{row}
							bucketMap={data.etapa_bucket_map}
							positionMap={data.etapa_position_map}
							dataReferencia={data.data_referencia}
							progressMap={data.etapa_task_progress}
							{drawer}
							{expandedProjects}
							onToggleExpanded={setProjectExpanded}
							onOpenQuickAdd={openQuickAdd}
							onAproximarTarefas={tarefasGuardadas.antecipar}
							{onProjectDefocused}
						/>
					{/each}
				</div>

				{#if pagination}
					<PaginationBar
						page={pagination.page}
						totalPages={pagination.total_pages}
						total={pagination.total}
						perPage={pagination.per_page}
						itemLabel="projetos"
						label="Paginação de projetos"
						disabled={loadState !== 'ready'}
						onChange={goToPage}
					/>
				{/if}
			</div>
		{/if}
	{/if}
</section>
{/if}

{#snippet ordemTrigger({ open, label }: { open: boolean; label: string })}
	<span class="inline-flex h-9 items-center gap-2 whitespace-nowrap px-1 text-sm text-text-secondary">
		<svg
			width="14"
			height="14"
			viewBox="0 0 16 16"
			fill="none"
			stroke="currentColor"
			stroke-width="1.8"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			<path d="M5 13V3M2 6l3-3 3 3M11 3v10M8 10l3 3 3-3" />
		</svg>
		<span class="text-text-muted">Ordenar por:</span>
		<span class="font-semibold text-text-primary">{label}</span>
		<svg
			width="10"
			height="6"
			viewBox="0 0 10 6"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
			stroke-linecap="round"
			stroke-linejoin="round"
			class="transition-transform duration-fast"
			style:transform={open ? 'rotate(180deg)' : 'none'}
			aria-hidden="true"
		>
			<path d="M1 1 L5 5 L9 1" />
		</svg>
	</span>
{/snippet}

<!-- Quick-add de tarefas por etapa (drawer lateral). Reusa o TaskDrawer para editar. -->
{#if quickAdd}
	<StageTaskQuickAdd
		projectId={quickAdd.projectId}
		projectTitulo={quickAdd.projectTitulo}
		etapaId={quickAdd.etapaId}
		etapaDescricao={quickAdd.etapaDescricao}
		numeroDaEtapa={quickAdd.etapaNumero}
		etapaDatas={quickAdd.etapaDatas}
		contagem={data?.etapa_task_progress[String(quickAdd.etapaId)]}
		guardadas={tarefasGuardadas}
		stageDone={quickAdd.stageDone}
		{drawer}
		onClose={closeQuickAdd}
		onProgressChange={syncEtapaProgress}
	/>
{/if}

<!-- Drawer de tarefa (reusado da lane fe:tarefas-drawer; não reescrito). -->
<TaskDrawer store={drawer} />

<!-- Criação de projeto (mesmo fluxo de Home/Projetos): no celular, o fluxo em
	 passos do app mobile; no desktop, o modal. Mesmas props. -->
{#if $telaMobile}
	<NovoProjetoMobile
		open={createModalOpen}
		options={createOptions}
		onClose={() => (createModalOpen = false)}
		onCreated={onProjectCreated}
		onCreatedDismissed={onProjectCreatedDismissed}
	/>
{:else}
	<CriarProjetoModal
		open={createModalOpen}
		options={createOptions}
		onClose={() => (createModalOpen = false)}
		onCreated={onProjectCreated}
		onCreatedDismissed={onProjectCreatedDismissed}
	/>
{/if}
