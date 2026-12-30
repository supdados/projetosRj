<script lang="ts">
	/**
	 * DRAWER "Tarefas da etapa" — usado no Detalhe do Projeto e em Projetos
	 * Pendentes. As tarefas usam o MESMO template da página /tarefas (modo
	 * lista): grade `.task-hub-grid` com as colunas Descrição | Prioridade |
	 * Tipo | Status | Responsável | Ações, linhas `TaskHubTaskRow` (edição
	 * inline de descrição, chips-select, AssigneePicker, comentários inline,
	 * anexos, exclusão com confirm) e o form "+ Adicionar nova tarefa" idêntico
	 * ao do hub (descrição + prioridade + tipo + status + responsáveis).
	 *
	 * Diferenças deliberadas em relação ao hub (são a identidade deste drawer):
	 *  - o form de adição abre JÁ ABERTO e permanece aberto após salvar
	 *    (Enter salva e abre nova linha — espírito quick-add preservado);
	 *  - header fixo com número, datas e contagem da etapa; a pílula da etapa na
	 *    página hospedeira sincroniza via `onProgressChange`;
	 *  - setas trocam de etapa sem fechar (só onde a página dá as `vizinhas`);
	 *  - uma conversa aberta por vez (contexto `conversaUnica`);
	 *  - com `guardadas`, abre já com as tarefas que a página buscou antes do clique;
	 *  - fechar com rascunho digitado pede confirmação inline no rodapé;
	 *  - etapa concluída bloqueia criação (aviso no lugar do form);
	 *  - "Arquivar concluídas" abre um card modal (ArchiveFinalizadasDialog) por cima
	 *    do drawer: o usuário desmarca o que deve ficar antes de confirmar.
	 *
	 * Toda mutação re-busca a lista (server-autoritativo, paridade com o hub).
	 * O clique na descrição das linhas NÃO abre o TaskDrawer por cima
	 * (`nestedInDrawer={true}` — edita inline); a store `drawer` segue
	 * compartilhada e injetada por prop (NÃO recriar aqui). O confete de
	 * finalização é fornecido às linhas via contexto `celebrateFinalize`
	 * (mesmo motor da página de tarefas).
	 */
	import { onDestroy, onMount, setContext, tick, untrack } from 'svelte';
	import { fly, fade } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { ApiClientError } from '$lib/api/client';
	import { fetchStageTasks } from '$lib/api/pendentesMutations';
	import { createTarefa, deleteTarefa } from '$lib/api/tasks';
	import { focusTrap } from '$lib/actions/focusTrap';
	import { flash } from '$lib/stores/flash';
	import type { StageTaskCard, StageTasksResult } from '$lib/types/pendentes';
	import type { TarefasGuardadas } from '$lib/utils/tarefasGuardadas';
	import {
		contagemDeTarefas,
		numerosDasTarefas,
		type EtapasVizinhas
	} from '$lib/utils/gavetaDaEtapa';
	import type { ArchiveFinalizadasResult, TaskAssignee, TaskCard } from '$lib/types/tasks';
	import type { TaskDrawerStore } from '$lib/stores/taskDrawer';
	import { normalizeStatus } from '$lib/utils/taskStatus';
	import {
		chipClass,
		opcoesDePrioridadeDoMenu,
		prioridadeChipClass,
		priorityIconId,
		statusIconId,
		statusLabel,
		statusTone,
		tipoChipClass
	} from '$lib/utils/taskLabels';
	import TaskHubTaskRow from '$lib/components/TaskHubTaskRow.svelte';
	import ArchiveFinalizadasDialog from '$lib/components/ArchiveFinalizadasDialog.svelte';
	import FeedbackIcon from '$lib/components/FeedbackIcon.svelte';
	import {
		archivedMessage,
		finalizadaIds,
		startArchiveReview,
		type ArchiveReview
	} from '$lib/utils/taskArchive';
	import InlineConfirm from '$lib/components/InlineConfirm.svelte';
	import AssigneePicker from '$lib/components/AssigneePicker.svelte';
	import SelectMenu from '$lib/components/SelectMenu.svelte';
	import StateIcon from '$lib/components/StateIcon.svelte';
	import TaskTipoIcon from '$lib/components/TaskTipoIcon.svelte';
	import type { SelectMenuOption } from '$lib/types/selectMenu';
	import {
		triggerTaskFinalizeConfetti,
		type CelebrationOriginLike
	} from '$lib/celebration/confettiEpic';
	import '$lib/celebration/confetti.css';

	interface Props {
		projectId: number;
		projectTitulo: string;
		etapaId: number;
		etapaDescricao: string;
		/** Número da etapa na tabela ("1200.2"), prefixo do ID das tarefas. */
		numeroDaEtapa: string;
		/** Período por extenso (`periodoDaEtapa`). */
		etapaDatas?: string;
		/** Etapa concluída? Bloqueia criação (aviso no rodapé), igual ao legado. */
		stageDone: boolean;
		/** Contagem conhecida da etapa: dá a altura final antes de as tarefas chegarem. */
		contagem?: { done: number; total: number };
		/** Tarefas que a página busca antes do clique e guarda entre aberturas. */
		guardadas?: TarefasGuardadas<StageTasksResult>;
		/** Etapas para onde as setas levam; ausente = sem setas. */
		vizinhas?: EtapasVizinhas;
		onTrocarEtapa?: (etapaId: number) => void;
		/** Store do drawer (reusada da página; NÃO recriar aqui). */
		drawer: TaskDrawerStore;
		onClose: () => void;
		/** Notifica a página do novo done/total para sincronizar a pílula. */
		onProgressChange: (etapaId: number, done: number, total: number) => void;
		/** Põe `data-ref` na etapa, nas tarefas e nos campos delas, para o assistente achar. */
		comReferencias?: boolean;
	}

	let {
		projectId,
		projectTitulo,
		etapaId,
		etapaDescricao,
		numeroDaEtapa,
		etapaDatas = '',
		stageDone,
		contagem,
		guardadas,
		vizinhas,
		onTrocarEtapa,
		drawer,
		onProgressChange,
		onClose,
		comReferencias = false
	}: Props = $props();

	/** `refDa('nova-tarefa')` → "e12.nova-tarefa"; sem campo, a própria etapa. */
	const refDa = (campo?: string): string | undefined =>
		comReferencias ? `e${etapaId}${campo ? `.${campo}` : ''}` : undefined;

	// Confete ao finalizar via chip de status — MESMO motor e contexto da página
	// de tarefas (TaskHubTaskRow lê `celebrateFinalize` do contexto).
	setContext('celebrateFinalize', (origin?: unknown) =>
		triggerTaskFinalizeConfetti(origin as CelebrationOriginLike)
	);

	const conversaUnica = $state<{ aberta: number | null }>({ aberta: null });
	setContext('conversaUnica', conversaUnica);

	type LoadState = 'loading' | 'ready' | 'error';

	const jaGuardadas = untrack(() => guardadas?.ler(etapaId));

	let loadState = $state<LoadState>(jaGuardadas ? 'ready' : 'loading');
	let loadError = $state<string>('');
	let tarefas = $state<StageTaskCard[]>(jaGuardadas?.tarefas ?? []);

	let panelEl = $state<HTMLDivElement | null>(null);
	let corpoEl = $state<HTMLDivElement | null>(null);
	let closeEl = $state<HTMLButtonElement | null>(null);

	// Até as tarefas chegarem vale a contagem que a página já tem.
	const total = $derived(loadState === 'ready' ? tarefas.length : (contagem?.total ?? 0));
	const done = $derived(
		loadState === 'ready'
			? tarefas.filter((t) => normalizeStatus(t.status) === 'finalizada').length
			: (contagem?.done ?? 0)
	);
	const resumo = $derived(
		[etapaDatas, contagemDeTarefas(done, total)].filter(Boolean).join(' · ')
	);

	/** Linha com responsável e descrição de uma linha, com a borda (o caso comum). */
	const ALTURA_DA_LINHA = 49;
	const LARGURAS_EM_ESPERA = [70, 52, 80, 60];

	/** Card da etapa -> card do hub (a linha não usa os extras de agrupamento). */
	function toHubCard(task: StageTaskCard): TaskCard {
		return {
			...task,
			etapa_titulo: etapaDescricao,
			etapa_display_id: null,
			is_first_of_stage: false
		};
	}
	const hubTasks = $derived(tarefas.map(toHubCard));
	const numeros = $derived(numerosDasTarefas(numeroDaEtapa, tarefas));

	/** Montar as linhas durante a entrada a faria engasgar: elas esperam o fim. */
	let aoEntrar: () => void;
	const entrou = new Promise<void>((resolver) => (aoEntrar = resolver));

	let ultimoPedido = 0;

	/** Resposta que outro pedido (ou outra etapa) já substituiu não entra na tela. */
	async function pedirTarefas(primeira: boolean): Promise<void> {
		const pedido = ++ultimoPedido;
		const daEtapa = etapaId;
		try {
			const result = await buscarTarefas(primeira);
			if (primeira) await entrou;
			if (pedido !== ultimoPedido) return;
			tarefas = result.tarefas;
			loadState = 'ready';
			onProgressChange(daEtapa, result.done, result.total);
		} catch (err) {
			if (err instanceof ApiClientError && err.code === 'unauthenticated') return;
			if (pedido !== ultimoPedido) return;
			loadError = err instanceof Error ? err.message : 'Falha ao carregar as tarefas.';
			loadState = 'error';
		}
	}

	function buscarTarefas(primeira: boolean): Promise<StageTasksResult> {
		if (!guardadas) return fetchStageTasks(projectId, etapaId);
		return primeira ? guardadas.obter(etapaId) : guardadas.buscar(etapaId);
	}

	/** Etapa que já não está na tela: só a pílula e o que ficou guardado. */
	function atualizarGuardadas(daEtapa: number): void {
		guardadas
			?.buscar(daEtapa)
			.then((result) => onProgressChange(daEtapa, result.done, result.total))
			.catch(() => undefined);
	}

	/** Mudança feita por fora da gaveta (o assistente): relê a lista, sem fechar nada. */
	export function recarregar(): Promise<void> {
		return loadTasks();
	}

	/** Resolve com as tarefas desta etapa na tela, ou com o erro no lugar delas. */
	export async function listada(): Promise<void> {
		while (loadState === 'loading') await new Promise((ok) => setTimeout(ok, 30));
		await tick();
	}

	async function loadTasks(): Promise<void> {
		loadState = tarefas.length ? loadState : 'loading';
		loadError = '';
		await pedirTarefas(false);
	}

	onMount(() => {
		// O foco inicial fica em "Fechar", com ou sem tarefas já carregadas.
		closeEl?.focus({ preventScroll: true });
		void pedirTarefas(true);
		// O form de adição nasce FECHADO: o painel abre mostrando "+ Adicionar
		// nova tarefa" e só expande o form ao clicar (paridade com o hub).
	});

	onDestroy(() => {
		ultimoPedido += 1;
	});

	// Troca de etapa pelas setas: mesmo painel, outro conteúdo.
	let etapaNaTela = untrack(() => etapaId);
	$effect.pre(() => {
		if (etapaId === etapaNaTela) return;
		etapaNaTela = etapaId;
		untrack(mostrarOutraEtapa);
	});

	function mostrarOutraEtapa(): void {
		const prontas = guardadas?.ler(etapaId);
		tarefas = prontas?.tarefas ?? [];
		loadState = prontas ? 'ready' : 'loading';
		loadError = '';
		discardTarget = null;
		conversaUnica.aberta = null;
		cancelAddForm();
		void pedirTarefas(true);
	}

	// Re-lista ao FECHAR o TaskDrawer — defensivo: o clique na linha não o abre
	// mais (nestedInDrawer), mas a store compartilhada pode abrir por outro caminho.
	let drawerWasOpen = false;
	$effect(() => {
		const open = $drawer.status !== 'closed';
		if (drawerWasOpen && !open) void loadTasks();
		drawerWasOpen = open;
	});

	/** Exclui via linha do hub (mesmo contrato `onDelete` da página de tarefas). */
	async function deleteCard(taskId: number): Promise<boolean> {
		try {
			await deleteTarefa(taskId);
		} catch (err) {
			// A linha só sabe dizer "falhou"; o motivo do servidor (403 etc.) só
			// chega ao usuário por aqui.
			flash.danger(
				err instanceof ApiClientError ? err.message : 'Não foi possível excluir a tarefa.'
			);
			return false;
		}
		await loadTasks();
		return true;
	}

	function openDrawer(taskId: number): void {
		void drawer.open(taskId, { mode: 'etapa' });
	}

	// --- Arquivar concluídas (card de revisão antes do lote) ------------------

	let archiveReview = $state<ArchiveReview | null>(null);
	let archivePreviewing = $state(false);

	/** Pergunta ao servidor o que dá para arquivar e abre o card com tudo marcado. */
	async function openArchiveReview(): Promise<void> {
		const ids = finalizadaIds(tarefas);
		if (archivePreviewing || ids.length === 0) return;
		archivePreviewing = true;
		try {
			// A etapa não é filtro do lote: os IDs da lista fazem esse papel.
			const review = await startArchiveReview({ project: String(projectId), task_ids: ids });
			if (review.candidatas.length === 0) {
				flash.info('Nenhuma tarefa concluída que você possa arquivar.', {
					description: 'Só o autor da tarefa ou um administrador pode arquivá-la.'
				});
				return;
			}
			archiveReview = review;
		} catch (err) {
			flash.danger(err instanceof ApiClientError ? err.message : 'Erro ao consultar as tarefas.');
		} finally {
			archivePreviewing = false;
		}
	}

	function onArchived(result: ArchiveFinalizadasResult): void {
		archiveReview = null;
		if (result.archived_count === 0) flash.info(result.message);
		else
			flash.success(archivedMessage(result.archived_count), {
				description: 'Elas ficam no histórico de arquivadas.'
			});
		void loadTasks();
	}

	// --- Form "+ Adicionar nova tarefa" (template idêntico ao hub) -------------

	type AddDraft = {
		descricao: string;
		prioridade: string;
		tipo: string;
		status: string;
		assignees: TaskAssignee[];
		saving: boolean;
		error: string | null;
	};

	const ADD_STATUS_OPTIONS: { value: string; label: string }[] = [
		{ value: 'nao_iniciada', label: 'Não iniciada' },
		{ value: 'em_andamento', label: 'Em andamento' },
		{ value: 'para_validacao', label: 'Para validação' },
		{ value: 'para_ajustes', label: 'Para ajustes' },
		{ value: 'finalizada', label: 'Finalizada' }
	];
	// Sem "implementacao": é tipo LEGADO (`LEGACY_TIPOS`) — a criação via
	// /api/tarefas só aceita VALID_TIPOS e descartaria o valor silenciosamente.
	const ADD_TIPO_OPTIONS: { value: string; label: string }[] = [
		{ value: '', label: 'Tipo' },
		{ value: 'bug', label: 'Bug' },
		{ value: 'melhoria', label: 'Melhoria' },
		{ value: 'duvida', label: 'Dúvida' },
		{ value: 'outros', label: 'Outros' }
	];

	// Dots: prioridade via opcoesDePrioridadeDoMenu (taskLabels.ts); status com os tons
	// já usados no hub (STATUS_TONE/STATUS_BAR_CLASS), não inventados aqui.
	const STATUS_DOT: Record<string, string> = {
		nao_iniciada: 'var(--ds-color-text-muted)',
		em_andamento: 'var(--ds-color-status-andamento)',
		para_validacao: 'var(--ds-color-status-validacao)',
		para_ajustes: 'var(--ds-color-fill-warning)',
		finalizada: 'var(--ds-color-fill-success)'
	};

	// Placeholder "" vira `SelectMenu` sem opção (value null = mostra o placeholder).
	const PRIORIDADE_MENU_OPTIONS: SelectMenuOption[] = opcoesDePrioridadeDoMenu();
	const TIPO_MENU_OPTIONS: SelectMenuOption[] = ADD_TIPO_OPTIONS.filter((opt) => opt.value).map(
		(opt) => ({ value: opt.value, label: opt.label })
	);
	const STATUS_MENU_OPTIONS: SelectMenuOption[] = ADD_STATUS_OPTIONS.map((opt) => ({
		value: opt.value,
		label: opt.label,
		dot: STATUS_DOT[opt.value],
		icon: statusIconId(opt.value)
	}));

	let addOpen = $state(false);
	let addDraft = $state<AddDraft>(emptyAddDraft());
	let addTextareaEl = $state<HTMLTextAreaElement | null>(null);

	function emptyAddDraft(): AddDraft {
		return {
			descricao: '',
			prioridade: '',
			tipo: '',
			status: 'nao_iniciada',
			assignees: [],
			saving: false,
			error: null
		};
	}

	/** O botão clicado sai da tela: sem levar o foco ao campo, ele cairia no painel. */
	async function openAddForm(): Promise<void> {
		addOpen = true;
		addDraft = emptyAddDraft();
		await tick();
		addTextareaEl?.focus();
	}

	function cancelAddForm(): void {
		addOpen = false;
		addDraft = emptyAddDraft();
	}

	/**
	 * Action (paridade com o hub): fecha o form ao clicar FORA dele — só se nada
	 * foi digitado (não descarta texto em andamento). Captura no `pointerdown`.
	 */
	function closeOnClickOutside(node: HTMLElement) {
		function handle(event: PointerEvent): void {
			if (node.contains(event.target as Node)) return;
			if (!addDraft.descricao.trim()) cancelAddForm();
		}
		document.addEventListener('pointerdown', handle, true);
		return {
			destroy() {
				document.removeEventListener('pointerdown', handle, true);
			}
		};
	}

	/** Auto-resize da textarea de descrição (piso 34px; teto via max-h CSS). */
	function autoResizeAdd(event: Event): void {
		const el = event.currentTarget as HTMLTextAreaElement;
		el.style.height = 'auto';
		// +2 = bordas (box-sizing: border-box): sem isso a caixa fica mais alta que o
		// conteudo e a linha unica encosta no topo em vez de ficar centrada.
		el.style.height = `${Math.max(32, el.scrollHeight + 2)}px`;
	}

	function onAddTextareaKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape') {
			// stopPropagation: o Esc aqui só fecha o FORM (não o drawer inteiro).
			event.preventDefault();
			event.stopPropagation();
			attemptCancelAddForm();
			return;
		}
		if (event.key === 'Enter' && !event.shiftKey) {
			event.preventDefault();
			void submitAddForm();
		}
	}

	async function submitAddForm(): Promise<void> {
		if (addDraft.saving || stageDone) return;
		addDraft.error = null;
		// Descrição vazia: paridade com o hub — apenas não submete.
		if (!addDraft.descricao.trim()) return;

		addDraft.saving = true;
		const daEtapa = etapaId;
		try {
			await createTarefa({
				project_id: projectId,
				etapa_id: etapaId,
				descricao: addDraft.descricao.trim(),
				status: addDraft.status,
				assignee_ids: addDraft.assignees.map((a) => a.id),
				prioridade: addDraft.prioridade || null,
				tipo_pedido: addDraft.tipo || null
			});
			// Form permanece aberto e focado (Enter salva e abre nova linha); a
			// lista re-busca e a tarefa entra JÁ ordenada (prioridade) —
			// regra do hub aplicada pelo endpoint, por isso sem scroll automático.
			// Trocou de etapa enquanto salvava: a linha de criar já é a da outra.
			if (etapaId !== daEtapa) {
				atualizarGuardadas(daEtapa);
				return;
			}
			addDraft = emptyAddDraft();
			await loadTasks();
			await tick();
			addTextareaEl?.focus();
		} catch (err) {
			if (etapaId !== daEtapa) return;
			addDraft.error =
				err instanceof ApiClientError ? err.message : 'Erro ao adicionar tarefa.';
			addDraft.saving = false;
		}
	}

	// --- Fechamento do drawer ---------------------------------------------------

	// Descarte de rascunho (confirm inline no rodapé, sem window.confirm). O alvo
	// diz o que será descartado: o drawer inteiro, só o form de adição ou a etapa,
	// ao ir para outra pelas setas (o id dela).
	type DiscardTarget = 'drawer' | 'form' | { irPara: number };
	let discardTarget = $state<DiscardTarget | null>(null);

	/** Fecha o drawer; com rascunho não salvo no form, pede confirmação inline. */
	function attemptClose(): void {
		if (addDraft.descricao.trim() && discardTarget === null) {
			discardTarget = 'drawer';
			return;
		}
		onClose();
	}

	/** Setas: valem as regras de descarte de fechar o drawer. */
	async function attemptTrocarEtapa(destino: number | null | undefined): Promise<void> {
		if (destino == null) return;
		if (addDraft.descricao.trim() && discardTarget === null) {
			// A confirmação devolve o foco a quem o tinha: que seja o texto, e não a seta.
			addTextareaEl?.focus();
			discardTarget = { irPara: destino };
			return;
		}
		await irParaEtapa(destino);
	}

	async function irParaEtapa(destino: number): Promise<void> {
		guardadas?.antecipar(etapaId);
		onTrocarEtapa?.(destino);
		await tick();
		corpoEl?.scrollTo({ top: 0 });
		// Na última etapa a seta se desativa e o foco cairia fora do painel.
		const focado = document.activeElement;
		if (!panelEl?.contains(focado) || focado?.matches(':disabled')) closeEl?.focus();
	}

	/** Fecha o form de adição; com rascunho digitado, pede confirmação inline. */
	function attemptCancelAddForm(): void {
		if (addDraft.descricao.trim() && discardTarget === null) {
			discardTarget = 'form';
			return;
		}
		cancelAddForm();
	}

	function keepEditing(): void {
		discardTarget = null;
		addTextareaEl?.focus();
	}

	function confirmDiscard(): void {
		const target = discardTarget;
		discardTarget = null;
		if (target === 'form') {
			cancelAddForm();
			return;
		}
		if (target !== null && typeof target === 'object') {
			void irParaEtapa(target.irPara);
			return;
		}
		onClose();
	}

	/**
	 * Escape global do drawer — só fecha quando nenhum filho tratou a tecla:
	 *  - TaskDrawer na mesma store trata o Esc dele (defensivo: o clique na
	 *    linha não o abre mais, mas outro caminho futuro pode);
	 *  - `defaultPrevented`: edição inline de descrição, popover do
	 *    AssigneePicker e o form de adição cancelam com preventDefault;
	 *  - painel de comentários da linha fecha a si mesmo (região identificável);
	 *  - lightbox de anexos (aria-modal aninhado) fecha a si mesmo;
	 *  - card do arquivamento: ele trata o próprio Esc; o drawer não fecha.
	 */
	function onWindowKeydown(event: KeyboardEvent): void {
		if (event.key !== 'Escape') return;
		if ($drawer.status !== 'closed') return;
		if (event.defaultPrevented) return;
		const target = event.target instanceof HTMLElement ? event.target : null;
		if (target?.closest('[id$="-comments-region"]')) return;
		if (panelEl?.querySelector('[aria-modal="true"]')) return;
		if (archiveReview !== null) return;
		if (discardTarget !== null) {
			keepEditing();
			return;
		}
		attemptClose();
	}

	// Rótulos de coluna: discretos, para as tarefas virem primeiro.
	const TITULO = 'text-xs font-medium text-text-muted';
	const COL_LABEL = `self-center text-center ${TITULO}`;
</script>

<svelte:window onkeydown={onWindowKeydown} />

<!-- Backdrop: mesma tinta/blur do TaskDrawer, fade 200ms. -->
<div
	class="fixed inset-0 z-modal bg-overlay backdrop-blur-[1.2px]"
	role="presentation"
	transition:fade={{ duration: 200 }}
	onclick={attemptClose}
></div>

<!-- Painel lateral: 1040px fixo (fullscreen abaixo disso via min()) — largura
     escolhida para a grade interna (.stq-compact, 680px de colunas fixas) caber
     inteira com a descrição folgada, sem scroll-x. -->
<div
	bind:this={panelEl}
	role="dialog"
	aria-modal="true"
	aria-labelledby="stage-quick-add-title"
	tabindex="-1"
	use:focusTrap
	transition:fly={{ x: 1040, duration: 240, easing: cubicOut, opacity: 1 }}
	onintroend={() => aoEntrar()}
	class="stq-panel fixed right-0 top-0 z-modal flex h-full w-[min(1040px,100vw)] flex-col border-l border-border-subtle bg-surface shadow-[-18px_0_44px_rgba(12,44,74,0.18)]"
>
	<header
		class="shrink-0 border-b border-border-subtle bg-surface-elevated px-5 pb-[15px] pt-4"
	>
		<div class="flex items-start justify-between gap-4">
			<div class="min-w-0 flex-1">
				<p class="m-0 truncate text-xs font-medium text-text-muted">{projectTitulo}</p>
				<h2
					id="stage-quick-add-title"
					data-ref={refDa()}
					class="mb-[9px] mt-[3px] line-clamp-2 break-words font-heading text-lg font-bold leading-snug text-text-primary"
				>
					<span class="mr-2.5 font-mono text-[15px] font-medium text-text-muted">{numeroDaEtapa}</span>{etapaDescricao}
				</h2>
				<p class="m-0 text-sm text-text-muted" aria-live="polite" data-ref={refDa('datas')}>{resumo}</p>
			</div>
			<div class="flex shrink-0 items-center gap-0.5">
				{#if loadState !== 'error' && done > 0}
					<button
						type="button"
						onclick={() => void openArchiveReview()}
						data-ref={refDa('arquivar')}
						disabled={archivePreviewing || loadState === 'loading'}
						title="Revisar e arquivar as tarefas finalizadas desta etapa"
						class="mr-2.5 inline-flex h-8 items-center gap-1.5 rounded-md border border-border-subtle bg-surface px-2.5 text-sm font-medium text-text-primary transition-colors duration-fast hover:bg-surface-muted hover:text-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand {archivePreviewing
							? 'opacity-50'
							: ''}"
					>
						<FeedbackIcon id="archive" size={16} />
						Arquivar concluídas
					</button>
				{/if}
				{#if vizinhas && onTrocarEtapa}
					{@render seta('Etapa anterior', vizinhas.anterior, 'm6 15 6-6 6 6')}
					{@render seta('Próxima etapa', vizinhas.proxima, 'm6 9 6 6 6-6')}
					<span class="mx-2 h-[18px] w-px bg-border-subtle" aria-hidden="true"></span>
				{/if}
				<button
					bind:this={closeEl}
					type="button"
					onclick={attemptClose}
					aria-label="Fechar"
					class="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-secondary transition-colors duration-fast hover:bg-surface-muted hover:text-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
				>
					<svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
						<path d="M18 6 6 18M6 6l12 12" />
					</svg>
				</button>
			</div>
		</div>
	</header>

	<!-- Corpo rolável: bloco de tarefas no MESMO template do hub. -->
	<div bind:this={corpoEl} class="thin-scroll flex-1 overflow-y-auto px-4 py-4">
		{#if loadState === 'error'}
			<div role="alert" class="flex flex-col items-start gap-2 rounded-lg border border-danger bg-surface px-4 py-3 text-sm text-text-primary">
				<p class="m-0">{loadError}</p>
				<button
					type="button"
					onclick={() => void loadTasks()}
					class="rounded-md border border-border-subtle bg-surface px-3 py-1.5 text-sm font-medium text-text-primary transition-colors duration-fast hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
				>
					Tentar novamente
				</button>
			</div>
		{:else}
			<div class="stq-compact overflow-hidden rounded-lg border border-border-subtle">
				<!-- Scroller horizontal ÚNICO (header de colunas + linhas + form),
				     como no hub — colunas sempre alinhadas. -->
				<div class="overflow-x-auto overflow-y-hidden">
					<div class="task-hub-grid px-3 pb-[7px] pt-[9px]">
						<span class={TITULO}>ID</span>
						<span class={TITULO}>Tarefa</span>
						<span class={COL_LABEL}>Prioridade</span>
						<span class={COL_LABEL}>Tipo</span>
						<span class={COL_LABEL}>Status</span>
						<span class={COL_LABEL}>Responsável</span>
						<span class={COL_LABEL}>Ações</span>
					</div>

					<div class="border-t border-border-subtle">
						{#if loadState === 'loading' && total > 0}
							<span role="status" class="sr-only">Carregando tarefas…</span>
							<!-- Mesma altura e mesmas colunas das tarefas, que entram no lugar. -->
							{#each { length: total } as _, i (i)}
								<div
									class="task-hub-grid border-b border-border-subtle px-3"
									style:height="{ALTURA_DA_LINHA}px"
									aria-hidden="true"
								>
									<span class="em-espera h-2.5 w-12 rounded"></span>
									<span class="em-espera h-2.5 rounded" style:width="{LARGURAS_EM_ESPERA[i % 4]}%"></span>
									<span class="em-espera mx-auto h-5 w-20 rounded-md"></span>
									<span class="em-espera mx-auto h-5 w-20 rounded-md"></span>
									<span class="em-espera mx-auto h-5 w-28 rounded-md"></span>
									<span class="em-espera mx-auto h-7 w-7 rounded-full"></span>
									<span></span>
								</div>
							{/each}
						{:else if tarefas.length === 0}
							<p class="m-0 px-3 py-6 text-center text-sm text-text-muted">
								Nenhuma tarefa nesta etapa ainda.
							</p>
						{:else}
							{#each hubTasks as task (task.id)}
								<TaskHubTaskRow
									{task}
									numero={numeros.get(task.id)}
									referencia={comReferencias ? `t${task.id}` : undefined}
									onOpen={openDrawer}
									nestedInDrawer={true}
									onDelete={deleteCard}
									onChanged={() => void loadTasks()}
								/>
							{/each}
						{/if}

						{#if stageDone}
							<p
								role="status"
								class="m-0 border-t border-border-subtle bg-surface-muted px-3 py-2.5 text-sm text-text-secondary"
							>
								Etapa concluída — desfaça a conclusão para criar tarefas.
							</p>
						{:else if addOpen}
							<!-- Form de adição: MESMO template do hub (grade + campos). -->
							<form
								use:closeOnClickOutside
								data-ref={refDa('nova-tarefa')}
								class="bg-surface {addDraft.saving ? 'pointer-events-none opacity-[0.72]' : ''}"
								aria-label="Nova tarefa em {etapaDescricao}"
								onsubmit={(e) => {
									e.preventDefault();
									void submitAddForm();
								}}
							>
								<!-- A borda mora na MESMA caixa do min-h (box-sizing: border-box) — no
								     <form> ela ficaria fora dos 44px e a linha nasceria 1px mais alta
								     que o botão "+ Adicionar nova tarefa" que ela substitui. -->
								<div
									class="task-hub-grid min-h-[44px] items-center border-t border-border-subtle px-3"
								>
									<textarea
										bind:this={addTextareaEl}
										bind:value={addDraft.descricao}
										onkeydown={onAddTextareaKeydown}
										oninput={autoResizeAdd}
										disabled={addDraft.saving}
										rows="1"
										placeholder="Descreva a tarefa…"
										aria-label="Descrição da tarefa"
										class="col-span-2 max-h-[120px] min-h-[32px] w-full min-w-0 resize-y rounded-md border border-border-subtle bg-surface px-2 py-1.5 text-sm leading-normal text-text-primary transition-colors duration-fast focus:border-brand focus:outline-none disabled:opacity-60"
									></textarea>
									<!-- Os mesmos selos da tarefa pronta: ao salvar, nada muda de forma. -->
									<div class="text-center">
										<SelectMenu
											options={PRIORIDADE_MENU_OPTIONS}
											value={addDraft.prioridade || null}
											onSelect={(v) => (addDraft.prioridade = v ?? '')}
											disabled={addDraft.saving}
											id="nova-tarefa-prioridade"
											ariaLabel="Prioridade"
											size="sm"
											unstyled
											trigger={seloDaPrioridade}
										/>
									</div>
									<div class="text-center">
										<SelectMenu
											options={TIPO_MENU_OPTIONS}
											value={addDraft.tipo || null}
											onSelect={(v) => (addDraft.tipo = v ?? '')}
											disabled={addDraft.saving}
											id="nova-tarefa-tipo"
											ariaLabel="Tipo de pedido"
											size="sm"
											unstyled
											trigger={seloDoTipo}
											optionIcon={tipoOptionIcon}
										/>
									</div>
									<div class="text-center">
										<SelectMenu
											options={STATUS_MENU_OPTIONS}
											value={addDraft.status}
											onSelect={(v) => (addDraft.status = v ?? 'nao_iniciada')}
											disabled={addDraft.saving}
											id="nova-tarefa-status"
											ariaLabel="Status"
											size="sm"
											unstyled
											trigger={seloDoStatus}
										/>
									</div>
									<AssigneePicker
										projectValue={String(projectId)}
										bind:assignees={addDraft.assignees}
										disabled={addDraft.saving}
									/>
									<div class="flex items-center justify-center gap-1">
										<button
											type="submit"
											disabled={addDraft.saving}
											title="Salvar"
											aria-label="Salvar tarefa"
											class="grid h-7 w-7 flex-none place-items-center rounded-md text-text-muted transition-colors duration-fast hover:bg-surface-muted hover:text-brand active:scale-95 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
										>
											<i class="fas fa-check text-xs" aria-hidden="true"></i>
										</button>
										<button
											type="button"
											onclick={cancelAddForm}
											disabled={addDraft.saving}
											title="Cancelar"
											aria-label="Cancelar"
											class="grid h-7 w-7 flex-none place-items-center rounded-md text-text-muted transition-colors duration-fast hover:bg-surface-muted hover:text-danger active:scale-95 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
										>
											<i class="fas fa-xmark text-xs" aria-hidden="true"></i>
										</button>
									</div>
								</div>
								{#if addDraft.error}
									<p role="alert" class="px-3 pb-2 text-xs text-danger">{addDraft.error}</p>
								{/if}
							</form>
						{:else}
							<button
								type="button"
								onclick={() => void openAddForm()}
								data-ref={refDa('nova-tarefa')}
								class="flex min-h-[44px] w-full items-center gap-2 border-t border-border-subtle px-3 text-left text-sm font-medium text-text-secondary transition-colors duration-fast hover:bg-wash-neutral hover:text-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
							>
								<i class="fas fa-plus text-2xs text-brand" aria-hidden="true"></i>
								Adicionar nova tarefa
							</button>
						{/if}
					</div>
				</div>
			</div>
		{/if}
	</div>

	{#if discardTarget !== null}
		<!-- Rodapé transiente: confirma o descarte do rascunho antes de fechar. -->
		<footer
			class="shrink-0 border-t border-border-subtle bg-surface-elevated px-5 py-3.5"
			transition:fade={{ duration: 100 }}
		>
			<InlineConfirm
				question="Descartar o que foi digitado?"
				tone="warning"
				icon="draft"
				confirmLabel="Descartar"
				cancelLabel="Continuar editando"
				onConfirm={confirmDiscard}
				onCancel={keepEditing}
			/>
		</footer>
	{/if}
</div>

<!-- Card do arquivamento: IRMÃO do painel (não filho) para ficar acima dele
     no mesmo z-modal e fora do focusTrap do drawer. -->
{#if archiveReview !== null}
	<ArchiveFinalizadasDialog
		review={archiveReview}
		onCancel={() => (archiveReview = null)}
		{onArchived}
	/>
{/if}

{#snippet seta(rotulo: string, destino: number | null, desenho: string)}
	<button
		type="button"
		title={rotulo}
		aria-label={rotulo}
		disabled={destino === null}
		onpointerenter={() => destino !== null && guardadas?.antecipar(destino)}
		onfocus={() => destino !== null && guardadas?.antecipar(destino)}
		onclick={() => void attemptTrocarEtapa(destino)}
		class="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-secondary transition-colors duration-fast hover:bg-surface-muted hover:text-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:pointer-events-none disabled:opacity-35"
	>
		<svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
			<path d={desenho} />
		</svg>
	</button>
{/snippet}

<!-- Tipo não tem `icon` na régua de ícones (o desenho é o bloco chanfrado do
	 TaskTipoIcon), então vai por snippet; o gatilho padrão do SelectMenu já
	 renderiza o `optionIcon` da opção selecionada. -->
{#snippet tipoOptionIcon(opt: SelectMenuOption)}
	<span class="flex shrink-0"><TaskTipoIcon tipo={opt.value} size={14} /></span>
{/snippet}

{#snippet seloDaPrioridade({ open }: { open: boolean })}
	<span class="{prioridadeChipClass(addDraft.prioridade || null)} w-full cursor-pointer justify-center gap-1">
		{#if addDraft.prioridade}<StateIcon id={priorityIconId(addDraft.prioridade)} size={13} />{/if}
		{PRIORIDADE_MENU_OPTIONS.find((opt) => opt.value === addDraft.prioridade)?.label ?? 'Prioridade'}
		{@render chipCaret(open)}
	</span>
{/snippet}

{#snippet seloDoTipo({ open }: { open: boolean })}
	<span class="{tipoChipClass(addDraft.tipo || null)} w-full cursor-pointer justify-center gap-1">
		{#if addDraft.tipo}<TaskTipoIcon tipo={addDraft.tipo} size={14} />{/if}
		{TIPO_MENU_OPTIONS.find((opt) => opt.value === addDraft.tipo)?.label ?? 'Tipo'}
		{@render chipCaret(open)}
	</span>
{/snippet}

{#snippet seloDoStatus({ open }: { open: boolean })}
	<span class="{chipClass(statusTone(addDraft.status))} w-full cursor-pointer justify-center gap-1">
		<StateIcon id={statusIconId(addDraft.status)} size={13} />
		{statusLabel(addDraft.status)}
		{@render chipCaret(open)}
	</span>
{/snippet}

{#snippet chipCaret(open: boolean)}
	<svg
		width="8"
		height="5"
		viewBox="0 0 10 6"
		class="shrink-0 opacity-60 transition-transform duration-fast"
		style:transform={open ? 'rotate(180deg)' : 'none'}
		aria-hidden="true"
	>
		<path
			d="M1 1 L5 5 L9 1"
			fill="none"
			stroke="currentColor"
			stroke-width="1.8"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
	</svg>
{/snippet}

<style>
	/* VARIANTE da grade do hub, só neste drawer — a página /tarefas segue com os
	 * defaults de `.task-hub-grid` (fallbacks `var(--th-col-*, ...)` do app.css).
	 * Larguras dimensionadas pelo PIOR rótulo de cada SelectMenu (dot + label +
	 * chevron sem truncar): "Urgente"/"Prioridade" 120px, "Melhoria" + ícone de
	 * tipo 124px, "Para validação" 160px. Responsável no pior caso são 5 círculos
	 * de 28px sobrepostos em 6px (3 avatares + "+N" + "+") = 120px; Ações medem
	 * pela LINHA (comentário + anexo com contador + excluir), não pelo form de
	 * criação, que só tem dois botões. */
	.stq-compact {
		--th-col-prio: 120px;
		--th-col-tipo: 124px;
		--th-col-status: 160px;
		--th-col-owner: 120px;
		--th-col-actions: 96px;
	}
	.stq-compact :global(.task-hub-grid) {
		/* Coluna ID na frente das do hub: "1200.12.24" ocupa cerca de 70px. */
		grid-template-columns:
			74px minmax(0, 1fr) var(--th-col-prio) var(--th-col-tipo) var(--th-col-status)
			var(--th-col-owner) var(--th-col-actions);
		/* 694px de colunas fixas + 43px de gaps + 24px de padding = 761px; +200px de
		   descrição legível. O painel de 1040px comporta — o scroll-x do card só entra
		   em viewport estreita. */
		min-width: 961px;
		column-gap: 0.45rem;
	}

	.em-espera {
		background: var(--ds-color-surface-skeleton);
	}

	/* Tintas em degraus nomeados do DS (wash/soft deslocam sozinhos no dark). */
	:global([data-theme='dark']) .stq-panel {
		box-shadow: -18px 0 44px rgba(0, 0, 0, 0.5);
	}
</style>
