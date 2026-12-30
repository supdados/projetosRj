<script lang="ts">
	/**
	 * Tela "Detalhe de Projeto". URL: /projetos/<id>.
	 *
	 * Carrega `GET /api/projetos/<id>/detalhe` (modulo `$lib/api/projectDetail`) e
	 * compoe ProjectHeader (sticky/compacto + edicao inline de titulo/status/
	 * prioridade), edicao inline dos demais campos do projeto, StageList (CRUD de
	 * etapas + reordenacao por DnD + comentarios) e ImportModelModal.
	 *
	 * ORQUESTRACAO: esta pagina e a UNICA que chama a API; os componentes sao
	 * controlados por callback. A CASCATA DE DATAS E SERVER-SIDE — ao reordenar
	 * etapas ou editar uma data/campo de etapa, chamamos o endpoint e RE-BUSCAMOS o
	 * estado do servidor (a cascata pode mudar as etapas seguintes). O front NUNCA
	 * recalcula datas nem dias uteis.
	 *
	 * Acessivel: heading de nivel 1 (no ProjectHeader), estados loading/erro/vazio
	 * anunciados via aria-live/role=alert, retry focavel. Erros tratados (S5, §6.3):
	 *   - 404 `not_found` — nao existe OU sem acesso (indistinguiveis por design);
	 *   - 403 `forbidden` — ve o projeto, mas a acao exige papel maior;
	 *   - 401 ja redireciona em `client.ts`.
	 * Links internos sao base-aware (`$app/paths`).
	 */
	import { onDestroy, onMount, setContext, tick, untrack } from 'svelte';
	import { page } from '$app/stores';
	import { base } from '$app/paths';
	import { goto, replaceState } from '$app/navigation';
	import { ApiClientError } from '$lib/api/client';
	import TaskDrawer from '$lib/components/TaskDrawer.svelte';
	import AppIcon from '$lib/components/AppIcon.svelte';
	import ProjectIcon from '$lib/components/ProjectIcon.svelte';
	import { createTaskDrawerStore } from '$lib/stores/taskDrawer';
	import { flash } from '$lib/stores/flash';
	import { confirmAction } from '$lib/stores/confirm';
	import {
		fetchProjectDetail,
		peekProjectDetail,
		updateProjectInline,
		saveProjectGoals,
		addEtapa,
		deleteEtapa,
		updateEtapaField,
		saveEtapaComentario,
		toggleEtapaIniciada,
		toggleEtapaDone,
		reorderEtapas,
		cascadeDates,
		importStageModel,
		fetchStageTemplates,
		concludeProject,
		createStageMeeting,
		updateStageMeeting,
		deleteStageMeeting
	} from '$lib/api/projectDetail';
	import type {
		ProjectDetailData,
		EtapaDetail,
		EtapaInlineField,
		EtapaResponsavelArea,
		StageTemplateOption,
		ProjectInlinePayload,
		ProjectGoalsSelection,
		MeetingPayload
	} from '$lib/types/projectDetail';
	import StageTaskQuickAdd from '$lib/components/StageTaskQuickAdd.svelte';
	import ProjectHistoryDrawer from '$lib/components/ProjectHistoryDrawer.svelte';
	import ProjetosRelacionadosDrawer from '$lib/components/ProjetosRelacionadosDrawer.svelte';
	import CompartilharProjetoModal from '$lib/components/CompartilharProjetoModal.svelte';
	import { invalidateAssigneeCandidates } from '$lib/utils/assigneeCandidates';
	import type { CalendarEvent, CalendarEventInput } from '$lib/types/calendar';
	import ProjectHeader from '$lib/components/ProjectHeader.svelte';
	import InlineEditField from '$lib/components/InlineEditField.svelte';
	import InlineCombobox from '$lib/components/InlineCombobox.svelte';
	import OrgaoTreeSelect from '$lib/components/OrgaoTreeSelect.svelte';
	import type { OrgaoSelectOption } from '$lib/types/orgaoTreeSelect';
	import SeiProcessField from '$lib/components/SeiProcessField.svelte';
	import EeggInlineEditor from '$lib/components/EeggInlineEditor.svelte';
	import StageList from '$lib/components/StageList.svelte';
	import { etapasVizinhas, periodoDaEtapa } from '$lib/utils/gavetaDaEtapa';
	import { guardarTarefas } from '$lib/utils/tarefasGuardadas';
	import { fetchStageTasks } from '$lib/api/pendentesMutations';
	import { resolveFocusEtapaId } from '$lib/utils/focusEtapa';
	import { createProjectRequestScope, type ProjectRequestContext } from '$lib/utils/projectRequestScope';
	import { etapaTemResponsavel, podeConcluirEtapa } from '$lib/utils/etapaPrecondicoes';
	import ImportModelModal from '$lib/components/ImportModelModal.svelte';
	import Card from '$lib/components/Card.svelte';
	import ConcludeCelebrationOverlay from '$lib/components/ConcludeCelebrationOverlay.svelte';
	import ProjetoDetalheSkeleton from '$lib/components/skeletons/ProjetoDetalheSkeleton.svelte';
	import LoadErrorState from '$lib/components/LoadErrorState.svelte';
	import {
		MSG_PROJETO_INACESSIVEL,
		accessErrorKind,
		accessErrorMessage,
		type AccessErrorKind
	} from '$lib/utils/accessErrorMessages';
	import ObservacaoComputador from '$lib/components/projeto-computador/ObservacaoComputador.svelte';
	import DocumentosComputador from '$lib/components/projeto-computador/DocumentosComputador.svelte';
	import { OBSERVACAO_POR_SALVAR } from '$lib/observacao/documento';
	import { ancora, destacarMencao } from '$lib/observacao/mencoesNaTela';
	import type { ObservacaoSalva, RefDaMencao } from '$lib/observacao/tipos';
	import type { DocumentoDoProjeto } from '$lib/documentos/tipos';
	import MeetingDisplay from '$lib/components/MeetingDisplay.svelte';
	import ProjetoMobile from '$lib/components/projeto-mobile/ProjetoMobile.svelte';
	import { telaMobile } from '$lib/stores/telaMobile';
	import CalendarEventModal from '$lib/components/CalendarEventModal.svelte';
	import { CALENDAR_ENABLED } from '$lib/config/features';
	import { configuracaoDoAssistente } from '$lib/assistente/configuracao';
	import type { AcessoDaPagina, PonteLigada } from '$lib/assistente/ponte/tipos';
	import {
		primeConcludeAudioContext,
		playConcludeSuccessChime
	} from '$lib/celebration/concludeChime';
	import '$lib/celebration/confetti.css';

	type LoadState = 'loading' | 'ready' | 'error';
	type HeaderField =
		| 'titulo'
		| 'short_description'
		| 'status'
		| 'prioridade'
		| 'delivery_type'
		| 'special_project';

	interface FieldState {
		pending?: boolean;
		error?: string | null;
	}
	/** Estado de mutacao por etapa, repassado ao StageList. */
	interface RowState {
		fields?: Partial<Record<EtapaInlineField, FieldState>>;
		busy?: boolean;
		/** Só do ciclo de status; comentário e campos inline têm canal próprio. */
	}

	const projectId = $derived(Number($page.params.id));
	const projectRequests = createProjectRequestScope(() => projectId);
	onDestroy(projectRequests.dispose);

	// SWR: reabre com o ultimo detalhe bom deste id (cache de modulo em
	// $lib/api/projectDetail) e revalida em background — sem flash de loading.
	// `$page.params.id` (store) e lido direto, como orgaoScopeQuery no dashboard,
	// para nao disparar o warning state_referenced_locally.
	const initialData = peekProjectDetail(Number($page.params.id));
	let loadState = $state<LoadState>(initialData ? 'ready' : 'loading');
	let data = $state<ProjectDetailData | null>(initialData);
	let errorMessage = $state<string>('');
	let errorKind = $state<AccessErrorKind>('generic');

	// Estados de edicao inline do cabecalho e dos campos do projeto.
	let projectFieldStates = $state<Record<string, FieldState>>({});

	// Estados de mutacao das etapas (por etapa) e da reordenacao.
	let rowStates = $state<Record<number, RowState>>({});
	let reordering = $state<boolean>(false);
	let reorderError = $state<string | null>(null);

	// Adicionar etapa (composer inline).
	let addingStage = $state<boolean>(false);
	let addStageError = $state<string | null>(null);

	// Quick-add de tarefas da etapa (drawer lateral).
	let quickAddEtapaId = $state<number | null>(null);
	/** Busca as tarefas quando o mouse chega à pílula, para a gaveta abrir com elas. */
	const tarefasGuardadas = guardarTarefas(
		(etapaId) => fetchStageTasks(projectId, etapaId),
		Date.now,
		(etapaId, tarefas) => assistente?.tarefasChegaram(etapaId, tarefas)
	);

	// Menu de contexto de dias úteis numa célula de data (+7/+14/+21).
	interface DateContextMenuState {
		etapaId: number;
		field: 'data_inicio' | 'data_fim';
		x: number;
		y: number;
	}
	let dateMenu = $state<DateContextMenuState | null>(null);

	// Importar modelo de etapas.
	let importOpen = $state<boolean>(false);
	let templates = $state<StageTemplateOption[]>([]);
	let templatesLoading = $state<boolean>(false);
	let importSubmitting = $state<boolean>(false);
	let importError = $state<string | null>(null);

	// Offset do topnav fixo para o sticky do cabecalho (medido no mount).
	let topOffset = $state<number>(0);

	const belongsToRoute = $derived(data?.project.id === projectId);
	const canEdit = $derived(belongsToRoute && (data?.permissions.can_edit ?? false));

	// --- Modal "Compartilhar" (S4) ------------------------------------------
	// `can_manage_members` já embute a flag CONVITES_HABILITADOS no servidor
	// (user_can_manage_members): contrato único, nada recalculado no cliente.
	let shareOpen = $state(false);
	const canShare = $derived(belongsToRoute && (data?.permissions.can_manage_members ?? false));

	const quickAddIndice = $derived(data?.etapas.findIndex((e) => e.id === quickAddEtapaId) ?? -1);
	const quickAddEtapa = $derived(data?.etapas[quickAddIndice] ?? null);

	// --- Concluir projeto (aviso + som + confetes) ---------------------------
	let concludeInFlight = $state<boolean>(false);
	let celebrationActive = $state<boolean>(false);
	let celebrationPhase = $state<'loading' | 'success'>('loading');
	let celebrationTitle = $state<string>('Concluindo projeto...');
	let celebrationMessage = $state<string>('Aguarde um instante.');

	const reduceMotion = (): boolean =>
		typeof window !== 'undefined' &&
		!!window.matchMedia &&
		window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	// O botão "Concluir Projeto" só aparece para quem pode editar, está habilitado
	// quando o projeto está Vigente e TODAS as etapas estão concluídas (paridade
	// com verificarEAtualizarBotaoConcluir do legado).
	const isVigente = $derived((data?.project.status ?? '') === 'Vigente');
	const isFinalizado = $derived((data?.project.status ?? '') === 'Finalizado');
	// Projeto finalizado: campos inline viram somente leitura (reabrir libera).
	const fieldsLocked = $derived(!canEdit || isFinalizado);
	const canConclude = $derived(
		canEdit && isVigente && (data?.derived.todas_etapas_concluidas ?? false)
	);
	let reopenInFlight = $state<boolean>(false);

	function wait(ms: number): Promise<void> {
		return new Promise((resolve) => window.setTimeout(resolve, ms));
	}

	/**
	 * Conclui o projeto: overlay em fase "Concluindo projeto..." (spinner),
	 * depois (em sucesso) fase de celebração com popper + confete (disparado
	 * pelo próprio overlay a partir da imagem) + chime (Web Audio), aguarda o
	 * delay e navega via router. Em erro: esconde overlay + toast.
	 *
	 * `responder` é do assistente: recebe o motivo da recusa, no lugar do toast, ou `null` assim
	 * que o servidor conclui.
	 */
	async function onConcludeProject(responder?: (motivo: string | null) => void): Promise<void> {
		const context = projectRequests.capture();
		if (!context.isCurrent() || !hasCurrentProjectData() || !data || concludeInFlight || !canConclude) {
			responder?.('Todas as etapas devem estar iniciadas e concluídas para finalizar o projeto.');
			return;
		}
		concludeInFlight = true;
		celebrationPhase = 'loading';
		celebrationTitle = 'Concluindo projeto...';
		celebrationMessage = 'Aguarde um instante.';
		celebrationActive = true;
		try {
			// Projeto finalizado recusa a gravação: o que a pessoa acabou de escrever vai antes.
			const observacaoSalva = (await observacaoDaTela?.gravarPendente()) ?? true;
			if (!context.isCurrent()) return responder?.(OBSERVACAO_POR_SALVAR);
			if (!observacaoSalva) {
				celebrationActive = false;
				if (responder) responder(OBSERVACAO_POR_SALVAR);
				else flash.warning(OBSERVACAO_POR_SALVAR);
				return;
			}
			const result = await concludeProject(context.projectId);
			responder?.(null);
			if (!context.isCurrent()) return;
			if (responder && data) data = { ...data, project: { ...data.project, status: 'Finalizado' } };
			celebrationPhase = 'success';
			celebrationTitle = 'Objetivo concluído';
			celebrationMessage = result.message;
			playConcludeSuccessChime();
			await wait(reduceMotion() ? 450 : 2400);
			if (!context.isCurrent()) return;
			await goto(`${base}${result.redirect_to}`);
			if (!context.isCurrent()) return;
			// Recarrega o detalhe (agora Finalizado) caso o router mantenha a tela.
			celebrationActive = false;
			await refresh(context);
			if (!context.isCurrent()) return;
		} catch (err) {
			const motivo = messageOf(err, 'Não foi possível concluir o projeto.');
			if (!context.isCurrent()) return responder?.(motivo);
			celebrationActive = false;
			if (responder || isUnauthenticated(err)) return responder?.(motivo);
			const category =
				err instanceof ApiClientError && err.code === 'forbidden' ? 'danger' : 'warning';
			flash.show(motivo, category);
		} finally {
			if (context.isCurrent()) {
				concludeInFlight = false;
			}
		}
	}

	/** Reabre um projeto Finalizado (status volta a Vigente) via /inline. */
	async function onReopenProject(): Promise<void> {
		const context = projectRequests.capture();
		if (!context.isCurrent() || !hasCurrentProjectData()) return;
		if (!data || reopenInFlight || !isFinalizado || !canEdit) return;
		const titulo = data.project.titulo;
		const ok = await confirmAction({
			title: 'Reabrir projeto finalizado?',
			description: `"${titulo}" volta para o status Vigente e a edição de campos e etapas é liberada novamente.`,
			tone: 'brand',
			icon: 'reopen',
			confirmLabel: 'Reabrir projeto'
		});
		if (!ok || !data || !context.isCurrent()) return;
		reopenInFlight = true;
		try {
			const result = await updateProjectInline(context.projectId, { status: 'Vigente' });
			if (!context.isCurrent()) return;
			data = { ...data, project: result.project };
			flash.success('Projeto reaberto: status Vigente.');
			await refresh(context);
			if (!context.isCurrent()) return;
		} catch (err) {
			if (!context.isCurrent()) return;
			if (isUnauthenticated(err)) return;
			flash.danger(messageOf(err, 'Não foi possível reabrir o projeto.'));
		} finally {
			if (context.isCurrent()) {
				reopenInFlight = false;
			}
		}
	}

	// --- Reuniões Google (criar/editar/excluir) ------------------------------
	let meetingModalOpen = $state<boolean>(false);
	let meetingModalBusy = $state<boolean>(false);
	let meetingModalError = $state<string | null>(null);
	// `null` => criar (reunião nova do projeto); número => editar a etapa-reunião.
	let editingMeetingEtapaId = $state<number | null>(null);
	// Estado de exclusão por etapa-reunião (spinner no MeetingDisplay).
	let meetingDeleting = $state<Record<number, boolean>>({});

	/** Monta o `CalendarEvent` que pré-preenche o modal a partir da etapa. */
	function meetingEventForModal(etapaId: number | null): CalendarEvent | null {
		if (etapaId === null || !data) return null;
		const etapa = data.etapas.find((e) => e.id === etapaId);
		const m = etapa?.meeting;
		if (!m) return null;
		return {
			id: etapaId,
			title: m.title ?? '',
			description: m.description,
			location: m.location,
			starts_at: m.starts_at,
			ends_at: m.ends_at,
			starts_at_display: m.start_time_display,
			ends_at_display: m.end_time_display,
			is_all_day: m.is_all_day,
			source: 'google',
			sync_status: (m.sync_status as CalendarEvent['sync_status']) || 'pending',
			sync_error: m.sync_error || undefined,
			meet_link: m.meet_link
		};
	}

	const meetingModalEvent = $derived(meetingEventForModal(editingMeetingEtapaId));

	function openCreateMeeting(): void {
		editingMeetingEtapaId = null;
		meetingModalError = null;
		meetingModalOpen = true;
	}

	function openEditMeeting(etapaId: number): void {
		editingMeetingEtapaId = etapaId;
		meetingModalError = null;
		meetingModalOpen = true;
	}

	function closeMeetingModal(): void {
		if (meetingModalBusy) return;
		meetingModalOpen = false;
		meetingModalError = null;
	}

	/** Converte o input do CalendarEventModal para o payload da reunião. */
	function meetingPayloadOf(input: CalendarEventInput): MeetingPayload {
		return {
			title: input.title,
			description: input.description,
			location: input.location,
			starts_at: input.starts_at,
			ends_at: input.ends_at,
			is_all_day: input.is_all_day,
			create_conference: input.create_conference
		};
	}

	/** Salva (cria/edita) a reunião; em sucesso re-busca o detalhe + toasts. */
	async function onSaveMeeting(input: CalendarEventInput): Promise<void> {
		const context = projectRequests.capture();
		if (!context.isCurrent() || !hasCurrentProjectData()) return;
		if (meetingModalBusy) return;
		meetingModalBusy = true;
		meetingModalError = null;
		const payload = meetingPayloadOf(input);
		try {
			const result =
				editingMeetingEtapaId === null
					? await createStageMeeting(context.projectId, payload)
					: await updateStageMeeting(editingMeetingEtapaId, payload);
			if (!context.isCurrent()) return;
			meetingModalOpen = false;
			flash.success(result.message);
			if (result.warning) flash.warning(result.warning);
			await refresh(context);
			if (!context.isCurrent()) return;
		} catch (err) {
			if (!context.isCurrent()) return;
			if (isUnauthenticated(err)) return;
			meetingModalError = messageOf(err, 'Não foi possível salvar a reunião.');
		} finally {
			if (context.isCurrent()) {
				meetingModalBusy = false;
			}
		}
	}

	/** Exclui a reunião (confirmação destrutiva); em sucesso re-busca + toast. */
	async function onDeleteMeeting(etapaId: number): Promise<void> {
		const context = projectRequests.capture();
		if (!context.isCurrent() || !hasCurrentProjectData()) return;
		const etapa = data?.etapas.find((e) => e.id === etapaId);
		const tituloReuniao = etapa?.meeting?.title?.trim() || 'esta reunião';
		const nomeEtapa = etapa?.descricao?.trim();
		const contexto = nomeEtapa ? `, da etapa "${nomeEtapa}",` : '';
		const ok = await confirmAction({
			title: 'Excluir reunião?',
			description: `"${tituloReuniao}"${contexto} será removida do projeto e da agenda do Google. Esta ação não pode ser desfeita.`,
			tone: 'danger',
			icon: 'trash',
			confirmLabel: 'Excluir reunião'
		});
		if (!ok || !context.isCurrent()) return;
		meetingDeleting = { ...meetingDeleting, [etapaId]: true };
		try {
			const result = await deleteStageMeeting(etapaId);
			if (!context.isCurrent()) return;
			flash.success(result.message);
			await refresh(context);
			if (!context.isCurrent()) return;
		} catch (err) {
			if (!context.isCurrent()) return;
			if (isUnauthenticated(err)) return;
			const category =
				err instanceof ApiClientError && err.code === 'forbidden' ? 'danger' : 'warning';
			flash.show(messageOf(err, 'Não foi possível excluir a reunião.'), category);
		} finally {
			if (context.isCurrent()) {
				meetingDeleting = { ...meetingDeleting, [etapaId]: false };
			}
		}
	}

	/** Mensagem amigavel para um erro de API/desconhecido. */
	function messageOf(err: unknown, fallback: string): string {
		if (err instanceof ApiClientError) return err.message;
		if (err instanceof Error) return err.message;
		return fallback;
	}

	/** Trata 401 (no-op: client.ts ja redirecionou) e devolve true se foi 401. */
	function isUnauthenticated(err: unknown): boolean {
		return err instanceof ApiClientError && err.code === 'unauthenticated';
	}

	/** Erros de etapa viram toast global (danger p/ forbidden, warning p/ validação). */
	function flashEtapaError(err: unknown, fallback: string): void {
		const category =
			err instanceof ApiClientError && err.code === 'forbidden' ? 'danger' : 'warning';
		flash.show(messageOf(err, fallback), category);
	}

	async function load(): Promise<void> {
		const context = projectRequests.capture();
		if (!context.isCurrent()) return;
		const reading = projectRequests.startRead(context);
		errorMessage = '';
		errorKind = 'generic';
		// SWR: com cache do id mostra o dado antigo ja (sem skeleton) e a
		// revalidacao abaixo troca em silencio; sem cache, skeleton.
		const cached = peekProjectDetail(context.projectId);
		if (cached) {
			data = cached;
			loadState = 'ready';
		} else {
			data = null;
			loadState = 'loading';
		}
		try {
			const result = await fetchProjectDetail(context.projectId, reading.signal);
			if (!reading.isCurrent()) return;
			data = result;
			loadState = 'ready';
		} catch (err) {
			if (!reading.isCurrent()) return;
			if (isUnauthenticated(err)) return;
			errorKind = accessErrorKind(err);
			const message = accessErrorMessage(
				err,
				MSG_PROJETO_INACESSIVEL,
				'Falha ao carregar o detalhe do projeto.'
			);
			// Revalidacao falhou com dado stale na tela: mantem o dado e avisa via
			// flash, em vez de trocar o detalhe inteiro pelo painel de erro.
			if (data) {
				flash.danger(message);
				return;
			}
			errorMessage = message;
			loadState = 'error';
		}
	}

	/** Re-busca o detalhe completo (apos mutacoes que disparam cascata). */
	async function refresh(context: ProjectRequestContext = projectRequests.capture()): Promise<void> {
		if (!context.isCurrent()) return;
		const reading = projectRequests.startRead(context);
		try {
			const result = await fetchProjectDetail(context.projectId, reading.signal);
			if (!reading.isCurrent()) return;
			data = result;
			loadState = 'ready';
			errorMessage = '';
			errorKind = 'generic';
		} catch (err) {
			if (!reading.isCurrent()) return;
			if (isUnauthenticated(err)) return;
			errorKind = accessErrorKind(err);
			errorMessage = accessErrorMessage(
				err,
				MSG_PROJETO_INACESSIVEL,
				'Falha ao recarregar o projeto.'
			);
			if (!data) loadState = 'error';
		}
	}

	// Navegar entre detalhes reusa este componente (ex.: link no drawer de
	// relacionados): recarrega quando o id da rota muda, sem repetir no mount.
	let loadedProjectId = -1;
	$effect(() => {
		if (projectId === loadedProjectId) return;
		const isFirst = loadedProjectId === -1;
		loadedProjectId = projectId;
		projectRequests.capture();
		if (isFirst) return;
		resetProjectUi();
		relacionadosOpen = false;
		historyOpen = false;
		void load();
	});

	// --- Drawer de tarefa (Fase 5b-2, modo drawer-only) ----------------------
	// Sem board aqui: ao fechar o drawer após mutações, recarrega o detalhe para
	// refletir contagem/estado das tarefas de etapa (sem re-fetch por keystroke).
	const drawer = createTaskDrawerStore();
	setContext('openTaskDrawer', (id: number) => void drawer.open(id, { mode: 'etapa' }));

	let drawerWasOpen = false;
	$effect(() => {
		const open = $drawer.status !== 'closed';
		if (drawerWasOpen && !open) void refresh();
		drawerWasOpen = open;
	});

	// --- Drawer de projetos relacionados ------------------------------------
	let relacionadosOpen = $state(false);
	const relacionados = $derived(data?.relacionados ?? []);

	// --- Drawer de histórico (substitui a página /projetos/<id>/historico) ---
	// A URL antiga segue viva: ela redireciona para cá com ?historico=1.
	let historyOpen = $state(false);

	function closeHistory(): void {
		historyOpen = false;
		// Limpa o deep-link para o drawer não reabrir num refresh pós-fechamento.
		const url = new URL(window.location.href);
		if (url.searchParams.has('historico')) {
			url.searchParams.delete('historico');
			replaceState(url, {});
		}
	}

	// --- Deep-link ?focus_etapa=<id> (etapa vinda da busca global) -----------
	// Após as etapas carregarem, rola até a linha da etapa-alvo e a destaca por
	// alguns segundos; o param é consumido UMA vez e removido da URL (replaceState)
	// para não repetir num refresh/voltar. Etapa inexistente => toast de aviso.
	let highlightEtapaId = $state<number | null>(null);
	let highlightTimer: ReturnType<typeof setTimeout> | null = null;
	let focusEtapaConsumed = false;

	function clearFocusEtapaParam(): void {
		const url = new URL(window.location.href);
		if (url.searchParams.has('focus_etapa')) {
			url.searchParams.delete('focus_etapa');
			replaceState(url, {});
		}
	}

	async function focusEtapaRow(etapaId: number): Promise<void> {
		const context = projectRequests.capture();
		if (!context.isCurrent() || !hasCurrentProjectData()) return;
		await tick();
		if (!context.isCurrent()) return;
		const row = document.querySelector<HTMLElement>(`tr[data-etapa-id="${etapaId}"]`);
		if (!row) return;
		row.scrollIntoView({ behavior: 'smooth', block: 'center' });
		highlightEtapaId = etapaId;
		if (highlightTimer) clearTimeout(highlightTimer);
		highlightTimer = setTimeout(() => {
			highlightEtapaId = null;
			highlightTimer = null;
		}, 2400);
	}

	$effect(() => {
		if (focusEtapaConsumed || loadState !== 'ready' || !data) return;
		focusEtapaConsumed = true;
		const search = window.location.search;
		const target = resolveFocusEtapaId(
			search,
			data.etapas.map((e) => e.id)
		);
		const requested = new URLSearchParams(search).get('focus_etapa');
		clearFocusEtapaParam();
		if (target !== null) {
			void focusEtapaRow(target);
			return;
		}
		// Link da busca global apontando para etapa já excluída/movida: sem aviso o
		// usuário fica esperando um destaque que nunca vem.
		if (requested !== null) {
			flash.warning('Etapa não encontrada neste projeto.', {
				description: 'O link pode estar desatualizado — a etapa foi excluída ou movida.'
			});
		}
	});

	// --- Edicao inline de campos do projeto (cabecalho + demais) -------------

	function hasCurrentProjectData(): boolean {
		return data !== null && data.project.id === projectId;
	}

	/** Navegação não herda rascunhos, pendências, diálogos ou erros do projeto anterior. */
	function resetProjectUi(): void {
		projectFieldStates = {};
		rowStates = {};
		reordering = addingStage = importSubmitting = concludeInFlight = reopenInFlight = false;
		templatesLoading = false;
		reorderError = addStageError = importError = meetingModalError = null;
		importOpen = shareOpen = meetingModalOpen = meetingModalBusy = celebrationActive = false;
		tarefasGuardadas.esquecer();
		quickAddEtapaId = editingMeetingEtapaId = highlightEtapaId = null;
		dateMenu = customLinkDraft = null;
		meetingDeleting = {};
		focusEtapaConsumed = false;
		if (highlightTimer) clearTimeout(highlightTimer);
		highlightTimer = null;
	}

	// --- Observação e Documentos ----------------------------------------------
	// Quem grava são os componentes; a página só guarda o resultado, no computador
	// e no celular.

	function onObservacaoSalva(salva: ObservacaoSalva): void {
		if (!hasCurrentProjectData() || !data) return;
		data = { ...data, project: { ...data.project, ...salva } };
	}

	function onDocumentosMudaram(lista: DocumentoDoProjeto[]): void {
		if (!hasCurrentProjectData() || !data) return;
		data = { ...data, documentos: lista };
	}

	/**
	 * A última gravação de um projeto pode terminar com outro já na tela: a resposta só vale
	 * para o projeto em que nasceu.
	 */
	function doProjeto<T>(id: number, guardar: (valor: T) => void): (valor: T) => void {
		return (valor) => {
			if (id === projectId) guardar(valor);
		};
	}

	let molduraDoCartao = $state<HTMLElement | null>(null);
	/** O `<section>` do Card, que a Observação cobre ao expandir. */
	const cartaoDoProjeto = $derived(
		(molduraDoCartao?.firstElementChild as HTMLElement | null | undefined) ?? null
	);
	let observacaoDaTela = $state<ReturnType<typeof ObservacaoComputador> | null>(null);
	let documentosDaTela = $state<ReturnType<typeof DocumentosComputador> | null>(null);
	let campoSei = $state<ReturnType<typeof SeiProcessField> | null>(null);

	/** Leva ao item mencionado na Observação, pela navegação que a página já tem. */
	async function irAteMencao(ref: RefDaMencao): Promise<void> {
		if (ref.tipo === 'documento') return documentosDaTela?.abrir(Number(ref.id));
		if (ref.tipo === 'tarefa') return void drawer.open(Number(ref.id), { mode: 'etapa' });
		if (ref.tipo === 'etapa') return focusEtapaRow(Number(ref.id));
		if (ref.tipo === 'sei') await campoSei?.mostrarNumero(ref.id);
		destacarMencao(document, ref);
	}

	function setProjectFieldState(field: string, next: FieldState): void {
		projectFieldStates = { ...projectFieldStates, [field]: next };
	}

	/**
	 * Salva um campo do projeto inline (chama /inline) e atualiza o projeto com a
	 * resposta. Usado tanto pelo cabecalho (titulo/status/prioridade) quanto pelos
	 * campos da secao "Detalhes".
	 */
	async function saveProjectField(field: string, value: string): Promise<void> {
		if (!hasCurrentProjectData()) return;
		const context = projectRequests.capture();
		if (!context.isCurrent()) return;
		setProjectFieldState(field, { pending: true, error: null });
		const payload: ProjectInlinePayload = { [field]: value === '' ? null : value };
		try {
			const result = await updateProjectInline(context.projectId, payload);
			if (!context.isCurrent() || !data) return;
			data = { ...data, project: result.project };
			setProjectFieldState(field, { pending: false, error: null });
		} catch (err) {
			if (!context.isCurrent()) return;
			if (isUnauthenticated(err)) return;
			setProjectFieldState(field, {
				pending: false,
				error: messageOf(err, 'Falha ao salvar o campo.')
			});
		}
	}

	function onHeaderEditField(field: HeaderField, value: string): void {
		void saveProjectField(field, value);
	}

	// --- Edicao inline da secao "Detalhes do Projeto" ------------------------

	interface InlineComboOption {
		value: string;
		label: string;
		sublabel?: string;
	}

	/** Orgaos escopados (options.orgaos) -> opcoes do OrgaoTreeSelect (arvore por pai_id). */
	const orgaoOptions = $derived<OrgaoSelectOption[]>(
		(data?.options.orgaos ?? []).map((o) => ({
			value: o.id,
			label: o.sigla,
			sigla: o.sigla,
			nome: o.nome,
			pai_id: o.pai_id
		}))
	);

	/**
	 * Indicador ABEP é LEGADO (jun/2026): o campo sai da UI mas o código fica
	 * intacto para reativação futura — basta alternar SHOW_ABEP para `true`.
	 */
	const SHOW_ABEP = false;

	/** Catalogo ABEP (options.abep_indicator) -> opcoes do combobox. Filtra por value/label. */
	const abepOptions = $derived<InlineComboOption[]>(
		(data?.options.abep_indicator ?? []).map((o) => ({
			value: o.value,
			label: o.label,
			sublabel: o.title && o.title !== o.label ? o.title : undefined
		}))
	);

	/**
	 * Salva a Area Responsavel (orgao_id) via /inline. Otimismo/erro reusam
	 * `projectFieldStates`; 403 (fora de escopo) aparece inline e o valor reverte
	 * naturalmente porque o projeto so e substituido em caso de sucesso.
	 */
	async function saveOrgao(value: number | null): Promise<void> {
		const context = projectRequests.capture();
		if (!context.isCurrent() || !hasCurrentProjectData()) return;
		if (!data || value == null) return;
		setProjectFieldState('orgao_id', { pending: true, error: null });
		try {
			const result = await updateProjectInline(context.projectId, { orgao_id: value });
			if (!context.isCurrent()) return;
			data = { ...data, project: result.project };
			setProjectFieldState('orgao_id', { pending: false, error: null });
		} catch (err) {
			if (!context.isCurrent()) return;
			if (isUnauthenticated(err)) return;
			const forbidden = err instanceof ApiClientError && err.code === 'forbidden';
			setProjectFieldState('orgao_id', {
				pending: false,
				error: messageOf(
					err,
					forbidden
						? 'Você não tem permissão para atribuir este órgão.'
						: 'Falha ao salvar a área responsável.'
				)
			});
		}
	}

	/**
	 * Rótulo de fallback do ABEP no estado fechado: se o valor salvo (possivelmente
	 * legado/pré-normalização) não casar com nenhuma option do catálogo atual, exibe
	 * o próprio valor cru em vez de "Não informado". Quando há match, devolve null
	 * para o combobox usar o label da option (matchedLabel). Espelha o uso de
	 * `orgao_sigla` na Área Responsável.
	 */
	const abepDisplayLabel = $derived.by<string | null>(() => {
		const value = data?.project.abep_indicator ?? null;
		if (value === null || value === '') return null;
		const matched = abepOptions.some((o) => o.value === value);
		return matched ? null : value;
	});

	/** Salva o Indicador ABEP (value canonico; backend normaliza). */
	function saveAbepIndicator(value: string): void {
		void saveProjectField('abep_indicator', value);
	}

	/**
	 * Salva a lista COMPLETA de processos SEI (substituicao) via /inline.
	 * Handler dedicado porque `saveProjectField` tipa o valor como string.
	 */
	async function saveSeiProcesses(list: string[]): Promise<void> {
		const context = projectRequests.capture();
		if (!context.isCurrent() || !hasCurrentProjectData()) return;
		if (!data) return;
		setProjectFieldState('sei_processes', { pending: true, error: null });
		try {
			const result = await updateProjectInline(context.projectId, { sei_processes: list });
			if (!context.isCurrent()) return;
			data = { ...data, project: result.project };
			setProjectFieldState('sei_processes', { pending: false, error: null });
		} catch (err) {
			if (!context.isCurrent()) return;
			if (isUnauthenticated(err)) return;
			setProjectFieldState('sei_processes', {
				pending: false,
				error: messageOf(err, 'Falha ao salvar os processos SEI.')
			});
		}
	}

	/**
	 * Salva a lista COMPLETA de links personalizados (substituicao) via /inline.
	 * Retorna sucesso para os chamadores fecharem UI local (form de adicao).
	 */
	async function saveCustomLinks(
		next: { label: string; url: string }[],
		stateKey: string
	): Promise<boolean> {
		const context = projectRequests.capture();
		if (!context.isCurrent() || !hasCurrentProjectData()) return false;
		if (!data) return false;
		setProjectFieldState(stateKey, { pending: true, error: null });
		try {
			const result = await updateProjectInline(context.projectId, { custom_links: next });
			if (!context.isCurrent()) return false;
			data = { ...data, project: result.project };
			setProjectFieldState(stateKey, { pending: false, error: null });
			return true;
		} catch (err) {
			if (!context.isCurrent()) return false;
			if (isUnauthenticated(err)) return false;
			setProjectFieldState(stateKey, {
				pending: false,
				error: messageOf(err, 'Falha ao salvar o link personalizado.')
			});
			return false;
		}
	}

	/** URL vazia remove o item; o backend valida/normaliza cada URL. */
	function saveCustomLinkUrl(index: number, url: string): void {
		const next = (data?.project.custom_links ?? [])
			.map((link, i) => (i === index ? { label: link.label, url } : link))
			.filter((link) => link.url.trim() !== '');
		void saveCustomLinks(next, `custom_link_${index}`);
	}

	/** Nome vazio e no-op (o backend rejeitaria; manter o anterior e mais util). */
	function saveCustomLinkLabel(index: number, label: string): void {
		if (label.trim() === '') return;
		const next = (data?.project.custom_links ?? []).map((link, i) =>
			i === index ? { label, url: link.url } : link
		);
		void saveCustomLinks(next, `custom_link_${index}`);
	}

	function removeCustomLink(index: number): void {
		const next = (data?.project.custom_links ?? []).filter((_, i) => i !== index);
		void saveCustomLinks(next, `custom_link_${index}`);
	}

	// Form inline de adicao (nome + URL) — null quando fechado.
	let customLinkDraft = $state<{ label: string; url: string } | null>(null);

	async function confirmCustomLinkDraft(): Promise<void> {
		const context = projectRequests.capture();
		if (!context.isCurrent() || !hasCurrentProjectData()) return;
		const draft = customLinkDraft;
		if (!draft || draft.label.trim() === '' || draft.url.trim() === '') return;
		const next = [...(data?.project.custom_links ?? []), { ...draft }];
		if (await saveCustomLinks(next, 'custom_link_add') && context.isCurrent()) customLinkDraft = null;
	}

	// Clique fora do form ainda vazio descarta a linha em vez de deixa-la aberta.
	function onCustomLinkDraftFocusOut(event: FocusEvent): void {
		const wrapper = event.currentTarget as HTMLElement;
		if (event.relatedTarget instanceof Node && wrapper.contains(event.relatedTarget)) return;
		const draft = customLinkDraft;
		if (draft && draft.label.trim() === '' && draft.url.trim() === '') {
			customLinkDraft = null;
			setProjectFieldState('custom_link_add', { pending: false, error: null });
		}
	}

	function onCustomLinkDraftKeydown(event: KeyboardEvent): void {
		if (event.key === 'Enter') {
			event.preventDefault();
			void confirmCustomLinkDraft();
			return;
		}
		if (event.key === 'Escape') {
			event.preventDefault();
			event.stopPropagation();
			customLinkDraft = null;
			setProjectFieldState('custom_link_add', { pending: false, error: null });
		}
	}

	/**
	 * Salva a cascata EEGG (objetivo/resultado/indicadores) num unico request.
	 * Reusa o estado otimista por campo (`projectFieldStates.eegg`) e re-renderiza
	 * o projeto com a resposta (descricoes EEGG atualizadas).
	 */
	async function saveEegg(selection: ProjectGoalsSelection): Promise<void> {
		const context = projectRequests.capture();
		if (!context.isCurrent() || !hasCurrentProjectData()) return;
		if (!data) return;
		setProjectFieldState('eegg', { pending: true, error: null });
		try {
			const result = await saveProjectGoals(context.projectId, selection);
			if (!context.isCurrent()) return;
			data = { ...data, project: result.project };
			setProjectFieldState('eegg', { pending: false, error: null });
		} catch (err) {
			if (!context.isCurrent()) return;
			if (isUnauthenticated(err)) return;
			setProjectFieldState('eegg', {
				pending: false,
				error: messageOf(err, 'Falha ao salvar o objetivo/resultado/indicadores.')
			});
		}
	}

	// --- Etapas: estados auxiliares ------------------------------------------

	function getRowState(etapaId: number): RowState {
		return rowStates[etapaId] ?? {};
	}

	function setRowState(etapaId: number, next: RowState): void {
		rowStates = { ...rowStates, [etapaId]: next };
	}

	function setRowBusy(etapaId: number, busy: boolean): void {
		setRowState(etapaId, { ...getRowState(etapaId), busy });
	}

	function setRowFieldState(etapaId: number, field: EtapaInlineField, next: FieldState): void {
		const current = getRowState(etapaId);
		setRowState(etapaId, {
			...current,
			fields: { ...current.fields, [field]: next }
		});
	}



	/** Aplica uma etapa atualizada (vinda de um endpoint que devolve 1 etapa). */
	function replaceEtapa(updated: EtapaDetail): void {
		if (!data || updated.project_id !== projectId || !hasCurrentProjectData()) return;
		data = {
			...data,
			etapas: data.etapas.map((e) => (e.id === updated.id ? updated : e))
		};
	}

	/** Etapa confirmada pelo servidor após salvar áreas responsáveis inline. */
	function onEtapaResponsaveisSaved(etapa: EtapaDetail): void {
		replaceEtapa(etapa);
	}

	// --- Etapas: edicao inline de campo (cascata server-side) ----------------

	/**
	 * Edita um campo inline da etapa (descricao/data_inicio/data_fim).
	 * Ao mudar uma DATA, o backend pode propagar a cascata para etapas seguintes;
	 * por isso RE-BUSCAMOS o estado completo apos o sucesso. O front nao recalcula.
	 *
	 * Devolve `true` só quando o servidor confirmou a gravação — quem encadeia
	 * feedback (menu +N dias úteis) precisa distinguir sucesso de falha.
	 */
	async function onUpdateField(
		etapaId: number,
		field: EtapaInlineField,
		value: string
	): Promise<boolean> {
		const context = projectRequests.capture();
		if (!context.isCurrent() || !hasCurrentProjectData()) return false;
		setRowFieldState(etapaId, field, { pending: true, error: null });
		try {
			const result = await updateEtapaField(etapaId, field, value === '' ? null : value);
			if (!context.isCurrent()) return false;
			replaceEtapa(result.etapa);
			setRowFieldState(etapaId, field, { pending: false, error: null });
			// Datas disparam cascata server-side nas etapas seguintes -> re-busca.
			if (field === 'data_inicio' || field === 'data_fim') {
				await refresh(context);
				if (!context.isCurrent()) return false;
				// Ao mudar data_inicio com deslocamento de dias, oferece a cascata
				// (paridade com showCascadeConfirmModal de 07-stage-dnd.js).
				const diff = result.field_update?.daysDiff ?? 0;
				// Sem await: o diálogo da cascata não pode segurar o retorno deste save.
				if (field === 'data_inicio' && diff !== 0) void promptCascade(etapaId, diff);
			}
			return true;
		} catch (err) {
			if (!context.isCurrent()) return false;
			if (isUnauthenticated(err)) return false;
			const isDateField = field === 'data_inicio' || field === 'data_fim';
			if (isDateField) flashEtapaError(err, 'Falha ao salvar o campo da etapa.');
			setRowFieldState(etapaId, field, {
				pending: false,
				error: isDateField ? null : messageOf(err, 'Falha ao salvar o campo da etapa.')
			});
			return false;
		}
	}

	/**
	 * Confirma o novo status da etapa com o MESMO texto de /projetos/pendentes
	 * (PendingProjectCard): a mesma ação não pode falar diferente em cada tela.
	 */
	function flashStatusEtapa(etapa: EtapaDetail, wasDone: boolean): void {
		if (!etapa.iniciada && !etapa.done && wasDone) {
			flash.info('Etapa marcada como não iniciada e, consequentemente, como não concluída.');
			return;
		}
		flash.success(etapa.done ? 'Concluída.' : etapa.iniciada ? 'Iniciada.' : 'Não iniciada.');
	}

	/**
	 * Ciclo de status unico (paridade com .etapa-status-cycle de 07-stage-dnd.js):
	 *   - idle/done -> toggle-iniciada (ao desmarcar iniciada, o backend tambem
	 *     limpa a conclusao, zerando o status);
	 *   - started   -> toggle (marca conclusao).
	 * Re-busca apos o sucesso (derivados do projeto e botao concluir).
	 *
	 * A precondicao de conclusao e checada no cliente ANTES da rede: sem
	 * requisicao nao ha 422 repetido para notificar, com 1 ou 300 cliques.
	 */
	async function onCycleStatus(etapaId: number): Promise<void> {
		const context = projectRequests.capture();
		if (!context.isCurrent() || !hasCurrentProjectData()) return;
		const etapa = data?.etapas.find((e) => e.id === etapaId);
		if (!etapa) return;
		const state = etapa.done ? 'done' : etapa.iniciada ? 'started' : 'idle';
		if (state === 'started') {
			const precondicao = podeConcluirEtapa(
				etapa.task_count,
				etapa.data_inicio,
				etapa.data_fim,
				etapaTemResponsavel(etapa.responsaveis, etapa.responsavel)
			);
			if (!precondicao.ok) {
				flash.warning(precondicao.motivo);
				return;
			}
		}
		setRowBusy(etapaId, true);
		const wasDone = etapa.done;
		try {
			const result =
				state === 'started' ? await toggleEtapaDone(etapaId) : await toggleEtapaIniciada(etapaId);
			if (!context.isCurrent()) return;
			replaceEtapa(result.etapa);
			setRowBusy(etapaId, false);
			flashStatusEtapa(result.etapa, wasDone);
			await refresh(context);
			if (!context.isCurrent()) return;
		} catch (err) {
			if (!context.isCurrent()) return;
			if (isUnauthenticated(err)) {
				setRowBusy(etapaId, false);
				return;
			}
			setRowBusy(etapaId, false);
			flash.danger(messageOf(err, 'Falha ao alternar o status da etapa.'));
			// Reconcilia um task_count obsoleto que tenha deixado o gate acima passar.
			await refresh(context);
			if (!context.isCurrent()) return;
		}
	}


	async function onSaveComentario(etapaId: number, comentario: string): Promise<void> {
		const context = projectRequests.capture();
		if (!context.isCurrent() || !hasCurrentProjectData()) return;
		setRowBusy(etapaId, true);
		try {
			const result = await saveEtapaComentario(etapaId, comentario);
			if (!context.isCurrent()) return;
			replaceEtapa(result.etapa);
			setRowBusy(etapaId, false);
		} catch (err) {
			if (!context.isCurrent()) return;
			setRowBusy(etapaId, false);
			if (isUnauthenticated(err)) return;
			flashEtapaError(err, 'Falha ao salvar o comentario.');
		}
	}

	/**
	 * Rótulo da etapa para textos de confirmação. Usa a MESMA numeração visível
	 * na tabela (`displayNumber` do StageList: projectId.posicao de render).
	 */
	function etapaLabel(etapa: EtapaDetail, index: number): string {
		const numero = `${projectId}.${index + 1}`;
		const nome = etapa.descricao?.trim();
		return nome ? `${numero} — ${nome}` : `Etapa ${numero}`;
	}

	async function onDeleteEtapa(etapaId: number): Promise<void> {
		const context = projectRequests.capture();
		if (!context.isCurrent() || !hasCurrentProjectData()) return;
		const index = data?.etapas.findIndex((e) => e.id === etapaId) ?? -1;
		const etapa = index >= 0 ? data?.etapas[index] : undefined;
		if (!etapa) return;
		const total = etapa.task_count?.total ?? 0;
		const tarefas =
			total > 0
				? ` As ${total} tarefa(s) vinculadas não são excluídas, mas ficam sem etapa.`
				: '';
		const ok = await confirmAction({
			title: 'Excluir esta etapa?',
			description: `"${etapaLabel(etapa, index)}" sai do projeto e as etapas seguintes são renumeradas.${tarefas} Esta ação não pode ser desfeita.`,
			tone: 'danger',
			icon: 'trash',
			confirmLabel: 'Excluir etapa'
		});
		if (!ok || !context.isCurrent()) return;
		setRowBusy(etapaId, true);
		try {
			await deleteEtapa(etapaId);
			// Exclusao reordena/recalcula derivados no backend -> re-busca.
			await refresh(context);
			if (!context.isCurrent()) return;
		} catch (err) {
			if (!context.isCurrent()) return;
			setRowBusy(etapaId, false);
			if (isUnauthenticated(err)) return;
			flashEtapaError(err, 'Falha ao excluir a etapa.');
		}
	}

	// --- Reordenacao (cascata server-side) -----------------------------------

	/**
	 * Persiste a nova ordem das etapas. O backend pode recalcular datas em cascata
	 * (dias uteis); por isso RE-BUSCAMOS o estado completo apos o sucesso.
	 *
	 * Devolve `true` só com a ordem GRAVADA — o recibo de recálculo do StageList
	 * depende disso para não anunciar sucesso sobre uma reordenação recusada.
	 */
	async function onReorder(orderedIds: number[]): Promise<boolean> {
		const context = projectRequests.capture();
		if (!context.isCurrent() || !hasCurrentProjectData()) return false;
		reordering = true;
		reorderError = null;
		try {
			await reorderEtapas(context.projectId, orderedIds);
			await refresh(context);
			if (!context.isCurrent()) return false;
			return true;
		} catch (err) {
			if (!context.isCurrent()) return false;
			if (isUnauthenticated(err)) return false;
			reorderError = messageOf(err, 'Falha ao reordenar as etapas.');
			return false;
		} finally {
			if (context.isCurrent()) {
				reordering = false;
			}
		}
	}

	// --- Quick-add de tarefas da etapa (drawer lateral) ----------------------

	function onOpenTasks(etapaId: number): void {
		quickAddEtapaId = etapaId;
	}
	function closeQuickAdd(): void {
		if (quickAddEtapaId !== null) tarefasGuardadas.antecipar(quickAddEtapaId);
		quickAddEtapaId = null;
		// O modal mutou tarefas -> re-busca para atualizar a pílula da etapa.
		void refresh();
	}
	/** Sincroniza a contagem da pílula a partir do quick-add (otimista). */
	function onTaskProgressChange(etapaId: number, done: number, total: number): void {
		const atual = data?.etapas.find((e) => e.id === etapaId)?.task_count;
		// Conferência sem novidade não refaz a tabela.
		if (!data || (atual?.done === done && atual.total === total)) return;
		data = {
			...data,
			etapas: data.etapas.map((e) =>
				e.id === etapaId ? { ...e, task_count: { done, total } } : e
			)
		};
	}

	// --- Menu de contexto de dias uteis (+7/+14/+21) -------------------------

	function onDateContextMenu(
		etapaId: number,
		field: 'data_inicio' | 'data_fim',
		x: number,
		y: number
	): void {
		const etapa = data?.etapas.find((e) => e.id === etapaId);
		const base = field === 'data_inicio' ? etapa?.data_inicio : etapa?.data_fim;
		if (!base) {
			flash.warning('Defina uma data inicial antes de adicionar dias.');
			return;
		}
		dateMenu = { etapaId, field, x, y };
	}
	function closeDateMenu(): void {
		dateMenu = null;
	}

	/** Soma `businessDays` dias uteis a uma data ISO (UTC) — paridade do legado. */
	function addBusinessDays(iso: string, businessDays: number): string {
		const parts = iso.split('-').map(Number);
		if (parts.length !== 3 || parts.some(Number.isNaN)) return '';
		const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
		let remaining = Math.abs(Math.trunc(businessDays));
		const step = businessDays >= 0 ? 1 : -1;
		while (remaining > 0) {
			d.setUTCDate(d.getUTCDate() + step);
			const wd = d.getUTCDay();
			if (wd !== 0 && wd !== 6) remaining -= 1;
		}
		const y = d.getUTCFullYear();
		const m = String(d.getUTCMonth() + 1).padStart(2, '0');
		const day = String(d.getUTCDate()).padStart(2, '0');
		return `${y}-${m}-${day}`;
	}

	async function applyDateDays(days: number): Promise<void> {
		const context = projectRequests.capture();
		if (!context.isCurrent() || !hasCurrentProjectData()) return;
		if (!dateMenu) return;
		const { etapaId, field } = dateMenu;
		const etapa = data?.etapas.find((e) => e.id === etapaId);
		const base = field === 'data_inicio' ? etapa?.data_inicio : etapa?.data_fim;
		closeDateMenu();
		if (!base) return;
		const newValue = addBusinessDays(base, days);
		if (!newValue) {
			flash.danger('Não foi possível calcular a nova data útil.');
			return;
		}
		// Só confirma o que o servidor gravou: o erro já saiu por flashEtapaError.
		if (await onUpdateField(etapaId, field, newValue) && context.isCurrent()) {
			flash.success(`Data atualizada: +${days} dia(s) útil(eis)`);
		}
	}

	// --- Cascata de datas (server-side) --------------------------------------

	/**
	 * Oferta não-destrutiva de propagar o deslocamento de dias às etapas
	 * seguintes. `run` mantém o diálogo aberto em busy e transforma a falha em
	 * banner DENTRO dele — nunca sobra modal por cima de um toast de erro.
	 */
	async function promptCascade(etapaId: number, daysDiff: number): Promise<void> {
		const context = projectRequests.capture();
		if (!context.isCurrent() || !hasCurrentProjectData()) return;
		const ok = await confirmAction({
			title: 'Atualizar datas subsequentes?',
			description:
				'A mesma alteração de dias será aplicada às datas de início e fim de todas as etapas posteriores a esta.',
			tone: 'brand',
			icon: 'sync',
			confirmLabel: 'Atualizar datas',
			cancelLabel: 'Manter como está',
			busyLabel: 'Atualizando…',
			run: () => context.isCurrent()
				? cascadeDates(context.projectId, { etapa_id: etapaId, days_diff: daysDiff }).then(() => {})
				: Promise.resolve()
		});
		if (!ok || !context.isCurrent()) return;
		await refresh(context);
		if (!context.isCurrent()) return;
		flash.success('Datas subsequentes atualizadas.');
	}

	// --- Adicionar etapa (composer inline) -----------------------------------

	interface NewStageDraft {
		descricao: string;
		data_inicio: string;
		data_fim: string;
		responsaveis: EtapaResponsavelArea[];
		iniciada: boolean;
		done: boolean;
	}

	/** Cria a etapa; devolve `true` no sucesso (o composer fecha com essa confirmação). */
	async function onAddStage(draft: NewStageDraft): Promise<boolean> {
		const context = projectRequests.capture();
		if (!context.isCurrent() || !hasCurrentProjectData()) return false;
		if (!draft.descricao.trim() || addingStage) return false;
		if (draft.responsaveis.length === 0) {
			addStageError = 'Selecione pelo menos uma área responsável para a etapa.';
			return false;
		}
		// Projeto Finalizado: adicionar etapa o reativa (Vigente). Confirma antes
		// (paridade com o reactivate-project-confirm-modal de 05-stage-composer.js).
		const willReactivate = (data?.project.status ?? '') === 'Finalizado';
		if (willReactivate) {
			const titulo = data?.project.titulo ?? 'Este projeto';
			const ok = await confirmAction({
				title: 'Reativar projeto para adicionar a etapa?',
				description: `"${titulo}" está finalizado. Ao criar a etapa "${draft.descricao.trim()}", ele volta para o status Vigente e a edição é liberada.`,
				tone: 'brand',
				icon: 'reopen',
				confirmLabel: 'Reativar e adicionar etapa'
			});
			if (!ok || !context.isCurrent()) return false;
		}
		addingStage = true;
		addStageError = null;
		try {
			await addEtapa(context.projectId, {
				descricao: draft.descricao.trim(),
				data_inicio: draft.data_inicio || null,
				data_fim: draft.data_fim || null,
				responsaveis: draft.responsaveis,
				iniciada: draft.iniciada,
				done: draft.done,
				reactivate: willReactivate || undefined
			});
			await refresh(context);
			if (!context.isCurrent()) return false;
			return true;
		} catch (err) {
			if (!context.isCurrent()) return false;
			if (!isUnauthenticated(err)) {
				addStageError = messageOf(err, 'Falha ao adicionar a etapa.');
			}
			return false;
		} finally {
			if (context.isCurrent()) {
				addingStage = false;
			}
		}
	}

	// --- Assistente -----------------------------------------------------------
	// Só com a variável do servidor ligada, e no computador: sem ela nada disto é baixado.

	let gaveta = $state<ReturnType<typeof StageTaskQuickAdd> | null>(null);
	let assistente: PonteLigada | null = null;

	/** O que ele usa desta página: os dados, as gravações e os controles que ela já tem. */
	function acessoDaPagina(context: ProjectRequestContext): AcessoDaPagina {
		return {
			projetoId: context.projectId,
			valendo: context.isCurrent,
			detalhe: () => (hasCurrentProjectData() ? data : null),
			mudar: (muda) => {
				if (context.isCurrent() && data) data = muda(data);
			},
			reler: () => refresh(context),
			concluir: (responder) => void onConcludeProject(responder),
			tarefasGuardadas,
			abrirGaveta: onOpenTasks,
			fecharGaveta: closeQuickAdd,
			etapaDaGaveta: () => quickAddEtapaId,
			gaveta: () => gaveta,
			drawer,
			observacao: () => observacaoDaTela,
			documentos: () => documentosDaTela
		};
	}

	$effect(() => {
		void projectId;
		if ($telaMobile || !configuracaoDoAssistente()) return;
		const acesso = untrack(() => acessoDaPagina(projectRequests.capture()));
		let saiu = false;
		void import('$lib/assistente/ponte/ligar').then(({ ligarPonte }) => {
			if (saiu) return;
			assistente = ligarPonte(acesso);
			assistente.mudou();
		});
		return () => {
			saiu = true;
			assistente?.soltar();
			assistente = null;
		};
	});
	$effect(() => {
		void data;
		untrack(() => assistente?.mudou());
	});

	// --- Importar modelo ------------------------------------------------------

	async function openImport(): Promise<void> {
		const context = projectRequests.capture();
		if (!context.isCurrent() || !hasCurrentProjectData()) return;
		importOpen = true;
		importError = null;
		if (templates.length > 0 || templatesLoading) return;
		templatesLoading = true;
		try {
			const loadedTemplates = await fetchStageTemplates();
			if (!context.isCurrent()) return;
			templates = loadedTemplates;
		} catch (err) {
			if (!context.isCurrent()) return;
			if (isUnauthenticated(err)) return;
			importError = messageOf(err, 'Falha ao carregar os modelos de etapas.');
		} finally {
			if (context.isCurrent()) {
				templatesLoading = false;
			}
		}
	}

	function closeImport(): void {
		if (importSubmitting) return;
		importOpen = false;
		importError = null;
	}

	async function onConfirmImport(payload: {
		template_id: number;
		start_date: string;
	}): Promise<void> {
		const context = projectRequests.capture();
		if (!context.isCurrent() || !hasCurrentProjectData()) return;
		importSubmitting = true;
		importError = null;
		try {
			const result = await importStageModel(context.projectId, payload);
			if (!context.isCurrent()) return;
			importOpen = false;
			await refresh(context);
			if (!context.isCurrent()) return;
			// A contagem é o único sinal do que entrou: o modal fecha e a tabela
			// cresce sem dizer quantas etapas vieram do modelo.
			const criadas = result.etapas_criadas;
			flash.success(criadas === 1 ? '1 etapa importada do modelo.' : `${criadas} etapas importadas do modelo.`);
		} catch (err) {
			if (!context.isCurrent()) return;
			if (isUnauthenticated(err)) {
				importSubmitting = false;
				return;
			}
			importError = messageOf(err, 'Falha ao importar o modelo de etapas.');
		} finally {
			if (context.isCurrent()) {
				importSubmitting = false;
			}
		}
	}

	onMount(() => {
		// Mede o topnav fixo (sticky) para descontar no offset do cabecalho.
		const topnav = document.querySelector('header.sticky');
		if (topnav) topOffset = Math.round(topnav.getBoundingClientRect().height);
		// Deep-link do histórico (redirect da antiga página /historico).
		if ($page.url.searchParams.has('historico')) historyOpen = true;
		void load();
		return () => {
			if (highlightTimer) clearTimeout(highlightTimer);
		};
	});
</script>

<svelte:head>
	<title>ProjetosRJ — Detalhe do projeto</title>
</svelte:head>

{#key projectId}
<!-- Celular (até 767px): desenho mobile com os MESMOS dados e endpoints. O
	 shell (app) já tirou topnav, rodapé e o <main> rolável nesta rota. -->
{#if $telaMobile}
	<ProjetoMobile
		projetoId={projectId}
		dados={data && belongsToRoute ? data : null}
		estado={loadState}
		mensagemDeErro={errorMessage}
		onTentarDeNovo={load}
		onRecarregar={() => refresh()}
		onObservacaoSalva={doProjeto(projectId, onObservacaoSalva)}
		onDocumentosMudaram={doProjeto(projectId, onDocumentosMudaram)}
	/>
{:else}
<section aria-labelledby="project-detail-title" class="flex flex-col gap-6">
	{#if loadState === 'loading' || (data !== null && !belongsToRoute)}
		<p role="status" aria-live="polite" class="sr-only">Carregando projeto…</p>
		<ProjetoDetalheSkeleton />
	{:else if loadState === 'error'}
		<LoadErrorState
			message={errorMessage}
			kind={errorKind}
			onRetry={load}
			backHref={`${base}/projetos`}
			backLabel="Voltar aos projetos"
		/>
	{:else if data && belongsToRoute}
		<ProjectHeader
			project={data.project}
			options={data.options}
			permissions={data.permissions}
			derivedData={data.derived}
			locked={isFinalizado}
			{topOffset}
			fieldStates={{
				titulo: projectFieldStates.titulo,
				short_description: projectFieldStates.short_description,
				status: projectFieldStates.status,
				prioridade: projectFieldStates.prioridade,
				delivery_type: projectFieldStates.delivery_type,
				special_project: projectFieldStates.special_project
			}}
			onEditField={onHeaderEditField}
			onShare={canShare ? () => (shareOpen = true) : undefined}
			onHistory={() => (historyOpen = true)}
		/>

		<!-- Mesmo padrão da seção Etapas: título + linha (termina antes das ações). -->
		<div class="section-divider">
			<h2 id="project-details-title" class="font-heading text-lg font-bold text-text-primary">
				Detalhes do Projeto
			</h2>
			<div class="order-2 flex flex-wrap items-center gap-2">
				<button
					type="button"
					onclick={() => (relacionadosOpen = true)}
					data-ref="relacionados"
					aria-haspopup="dialog"
					aria-expanded={relacionadosOpen}
					class="inline-flex items-center gap-1 rounded-md border border-border-subtle bg-surface px-3 py-2 text-sm font-medium text-text-primary transition-colors duration-fast hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
				>
					<ProjectIcon id="link" size={14} />
					Projetos Relacionados
					{#if relacionados.length > 0}
						<span
							class="ml-0.5 inline-flex min-w-[1.25rem] items-center justify-center rounded-md bg-wash-neutral px-1.5 py-0.5 text-xs font-bold tabular-nums text-brand"
						>{relacionados.length}</span>
					{/if}
				</button>
				<DocumentosComputador
					bind:this={documentosDaTela}
					dados={data}
					podeEditar={!fieldsLocked}
					onMudou={doProjeto(projectId, onDocumentosMudaram)}
				/>
				{#if canEdit && isVigente}
					<button
						type="button"
						id="btn-concluir-projeto"
						data-ref="concluir"
						onpointerdown={() => void primeConcludeAudioContext()}
						onclick={() => void onConcludeProject()}
						disabled={!canConclude || concludeInFlight}
						title={canConclude
							? 'Concluir o projeto'
							: 'Todas as etapas devem estar iniciadas e concluídas'}
						class="inline-flex items-center gap-1 rounded-md border border-success bg-success px-3 py-2 text-sm font-medium text-white transition-colors duration-fast hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-success"
					>
						{#if concludeInFlight}
							<i class="fas fa-spinner fa-spin" aria-hidden="true"></i>
							Concluindo...
						{:else}
							<AppIcon id="conclusao" size={14} />
							Concluir Projeto
						{/if}
					</button>
				{:else if canEdit && isFinalizado}
					<button
						type="button"
						id="btn-reabrir-projeto"
						data-ref="concluir"
						onclick={onReopenProject}
						disabled={reopenInFlight}
						title="Voltar o projeto para o status Vigente e liberar a edição"
						class="inline-flex items-center gap-1 rounded-md border border-border-subtle bg-surface px-3 py-2 text-sm font-medium text-text-primary transition-colors duration-fast hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
					>
						{#if reopenInFlight}
							<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Reabrindo...
						{:else}
							<i class="fas fa-lock-open" aria-hidden="true"></i> Reabrir Projeto
						{/if}
					</button>
				{/if}
			</div>
		</div>

		<!-- Detalhes editaveis do projeto (campos fora do cabecalho) -->
		<div class="cartao-do-projeto" bind:this={molduraDoCartao}>
		<Card labelId="project-details-title">
			<!-- Ordem: identidade do projeto, depois o enquadramento estratégico
			     (EEGD) e por fim links/observação. Ficha técnica: UMA moldura por
			     bloco, sem caixa aninhada. -->
			<div class="flex flex-col gap-6">
				<div class="flex flex-col gap-3">
					<h3 class="font-heading text-md font-semibold text-text-primary">
						Informações Adicionais
					</h3>
					<div class="ficha {SHOW_ABEP ? 'ficha--quatro' : ''}">
					<!-- Área Responsável: seletor em árvore de órgãos (orgao_id). -->
					<div class="ficha-campo">
						<label for="project-orgao-id" class="ficha-rotulo">Área Responsável</label>
						<div data-ref="projeto.area" data-mencao={ancora({ tipo: 'area', id: 'area' })}>
						<OrgaoTreeSelect
							id="project-orgao-id"
							value={data.project.orgao_id ?? null}
							options={orgaoOptions}
							placeholder="Não informado"
							fallbackLabel={data.project.orgao_sigla}
							bare
							disabled={fieldsLocked || (projectFieldStates.orgao_id?.pending ?? false)}
							onSelect={saveOrgao}
						/>
						</div>
						{#if projectFieldStates.orgao_id?.error}
							<span role="alert" class="text-xs text-danger"
								>{projectFieldStates.orgao_id.error}</span
							>
						{/if}
					</div>
					<!-- Órgão: texto livre legado (orgao). -->
					<div class="ficha-campo">
						<span class="ficha-rotulo">Órgão</span>
						<div data-ref="projeto.orgao" data-mencao={ancora({ tipo: 'area', id: 'orgao' })}>
						<InlineEditField
							fieldId="project-orgao"
							label="Órgão"
							value={data.project.orgao}
							kind="text"
							variant="cell"
							emptyLabel="Não informado"
							readonly={fieldsLocked}
							pending={projectFieldStates.orgao?.pending}
							error={projectFieldStates.orgao?.error}
							onSave={(v) => saveProjectField('orgao', v)}
						/>
						</div>
					</div>
					<!-- Processo SEI mora na primeira linha (posição da tela antiga). -->
					<div class="ficha-campo" data-ref="projeto.sei">
						<span class="ficha-rotulo">Processo SEI</span>
						<SeiProcessField
							bind:this={campoSei}
							fieldId="project-sei"
							processes={data.project.sei_processes}
							bare
							readonly={fieldsLocked}
							pending={projectFieldStates.sei_processes?.pending}
							error={projectFieldStates.sei_processes?.error}
							onSave={saveSeiProcesses}
						/>
					</div>
					{#if SHOW_ABEP}
					<!-- Indicador ABEP: combobox pesquisável do catálogo (abep_indicator). -->
					<div class="ficha-campo">
						<span class="ficha-rotulo">Indicador ABEP</span>
						<InlineCombobox
							fieldId="project-abep"
							label="Indicador ABEP, editar"
							value={data.project.abep_indicator}
							displayLabel={abepDisplayLabel}
							options={abepOptions}
							emptyLabel="Não informado"
							readonly={fieldsLocked}
							pending={projectFieldStates.abep_indicator?.pending}
							error={projectFieldStates.abep_indicator?.error}
							onSelect={saveAbepIndicator}
						/>
					</div>
					{/if}
					</div>
				</div>

				<!-- EEGG: cascata objetivo/resultado/indicadores editável inline. -->
				<div class="flex flex-col gap-3">
					<h3 class="font-heading text-md font-semibold text-text-primary">
						EEGD - Estratégia Estadual de Governo Digital
					</h3>
					<EeggInlineEditor
						fieldId="project-eegg"
						objetivoId={data.project.objetivo_id}
						resultadoId={data.project.resultado_esperado_id}
						indicadoresIds={data.project.indicadores_ids}
						objetivoDescricao={data.project.objetivo_descricao}
						resultadoDescricao={data.project.resultado_esperado_descricao}
						indicadoresDescricoes={data.project.indicadores_descricoes}
						readonly={fieldsLocked}
						pending={projectFieldStates.eegg?.pending}
						error={projectFieldStates.eegg?.error}
						onSave={saveEegg}
					/>
				</div>

				<div class="flex flex-col gap-3">
					<h3 class="font-heading text-md font-semibold text-text-primary">
						Links e Observação
					</h3>
					<div class="ficha-bloco">
					<!-- Links (fixos e depois os personalizados) e observação, com o dobro da
					     largura. A altura vem dos links; a observação não a estica. -->
					<div class="ficha-colunas">
						<div class="ficha-coluna">
						<div class="ficha-campo">
							<span class="ficha-rotulo">
								<i class="fab fa-github" aria-hidden="true"></i>Github
							</span>
							<div
								class="ficha-valor"
								title={data.project.github_link}
								data-ref="link:github"
								data-mencao={ancora({ tipo: 'link', id: 'github' })}
							>
							<InlineEditField
								fieldId="project-github"
								label="Link do GitHub"
								value={data.project.github_link}
								kind="text"
								variant="cell"
								linkify
								emptyLabel="Não informado"
								readonly={fieldsLocked}
								pending={projectFieldStates.github_link?.pending}
								error={projectFieldStates.github_link?.error}
								onSave={(v) => saveProjectField('github_link', v)}
							/>
							</div>
						</div>
						<div class="ficha-campo">
							<span class="ficha-rotulo">
								<ProjectIcon id="documentacao" size={13} />Documentação
							</span>
							<div
								class="ficha-valor"
								title={data.project.documentation_link}
								data-ref="link:documentacao"
								data-mencao={ancora({ tipo: 'link', id: 'documentacao' })}
							>
							<InlineEditField
								fieldId="project-doc"
								label="Link da documentação"
								value={data.project.documentation_link}
								kind="text"
								variant="cell"
								linkify
								emptyLabel="Não informado"
								readonly={fieldsLocked}
								pending={projectFieldStates.documentation_link?.pending}
								error={projectFieldStates.documentation_link?.error}
								onSave={(v) => saveProjectField('documentation_link', v)}
							/>
							</div>
						</div>
						<div class="ficha-campo">
							<span class="ficha-rotulo">
								<ProjectIcon id="produto" size={13} />Produto
							</span>
							<div
								class="ficha-valor"
								title={data.project.product_link}
								data-ref="link:produto"
								data-mencao={ancora({ tipo: 'link', id: 'produto' })}
							>
							<InlineEditField
								fieldId="project-product"
								label="Link do produto"
								value={data.project.product_link}
								kind="text"
								variant="cell"
								linkify
								emptyLabel="Não informado"
								readonly={fieldsLocked}
								pending={projectFieldStates.product_link?.pending}
								error={projectFieldStates.product_link?.error}
								onSave={(v) => saveProjectField('product_link', v)}
							/>
							</div>
						</div>
						<!-- Personalizados (nomeados pelo usuario, ate 3) logo abaixo dos
						     fixos. O NOME é o próprio rótulo da célula, também editável;
						     lixeira remove. -->
						{#each data.project.custom_links ?? [] as link, i (i)}
							<div class="ficha-campo">
								<span class="ficha-rotulo ficha-rotulo--editavel" title={link.label}>
									<ProjectIcon id="link" size={13} />
									<InlineEditField
										fieldId={`project-custom-label-${i}`}
										label={`Nome do link: ${link.label}`}
										value={link.label}
										kind="text"
										variant="cell"
										emptyLabel="Sem nome"
										readonly={fieldsLocked}
										pending={projectFieldStates[`custom_link_${i}`]?.pending}
										error={projectFieldStates[`custom_link_${i}`]?.error}
										onSave={(v) => saveCustomLinkLabel(i, v)}
									/>
								</span>
								<div
									class="ficha-valor"
									title={link.url}
									data-ref="link:+{i}"
									data-mencao={ancora({ tipo: 'link', id: `url:${link.url}` })}
								>
									<div class="min-w-0 flex-1">
									<InlineEditField
										fieldId={`project-custom-link-${i}`}
										label={`Link: ${link.label}`}
										value={link.url}
										kind="text"
										variant="cell"
										linkify
										emptyLabel="Não informado"
										readonly={fieldsLocked}
										pending={projectFieldStates[`custom_link_${i}`]?.pending}
										error={projectFieldStates[`custom_link_${i}`]?.error}
										onSave={(v) => saveCustomLinkUrl(i, v)}
									/>
									</div>
								{#if !fieldsLocked}
									<button
										type="button"
										title="Remover link"
										aria-label={`Remover ${link.label}`}
										disabled={projectFieldStates[`custom_link_${i}`]?.pending}
										onclick={() => removeCustomLink(i)}
										class="grid h-7 w-7 flex-none place-items-center rounded-md text-text-muted transition-colors duration-fast hover:bg-surface-muted hover:text-danger active:scale-95 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
									>
										<AppIcon id="exclusao" size={14} />
									</button>
								{/if}
								</div>
							</div>
						{/each}

						{#if !fieldsLocked && (data.project.custom_links ?? []).length < 3}
							{#if customLinkDraft}
								<!-- svelte-ignore a11y_no_static_element_interactions -->
								<div
									class="ficha-campo ficha-campo--novo"
									data-ref="link:novo"
									onfocusout={onCustomLinkDraftFocusOut}
								>
									<!-- svelte-ignore a11y_autofocus -->
									<input
										bind:value={customLinkDraft.label}
										type="text"
										maxlength="80"
										placeholder="Nome do link"
										aria-label="Nome do novo link personalizado"
										autofocus
										onkeydown={onCustomLinkDraftKeydown}
										class="ficha-rotulo-input h-7 rounded-md border border-border-subtle bg-surface px-2 text-xs text-text-primary placeholder:text-text-muted focus:border-brand focus:outline-none"
									/>
									<div class="ficha-valor">
									<input
										bind:value={customLinkDraft.url}
										type="text"
										maxlength="500"
										placeholder="https://..."
										aria-label="URL do novo link personalizado"
										onkeydown={onCustomLinkDraftKeydown}
										class="h-8 min-w-0 flex-1 rounded-md border border-border-subtle bg-surface px-2 text-sm text-text-primary placeholder:text-text-muted focus:border-brand focus:outline-none"
									/>
									<button
										type="button"
										title="Salvar (Enter)"
										aria-label="Salvar novo link personalizado"
										disabled={projectFieldStates.custom_link_add?.pending ||
											customLinkDraft.label.trim() === '' ||
											customLinkDraft.url.trim() === ''}
										onclick={() => void confirmCustomLinkDraft()}
										class="grid h-7 w-7 flex-none place-items-center rounded-md text-text-muted transition-colors duration-fast hover:bg-surface-muted hover:text-brand active:scale-95 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
									>
										<i class="fas fa-check text-xs" aria-hidden="true"></i>
									</button>
									<button
										type="button"
										title="Cancelar (Esc)"
										aria-label="Cancelar novo link personalizado"
										onclick={() => (customLinkDraft = null)}
										class="grid h-7 w-7 flex-none place-items-center rounded-md text-text-muted transition-colors duration-fast hover:bg-surface-muted hover:text-danger active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
									>
										<i class="fas fa-xmark text-xs" aria-hidden="true"></i>
									</button>
									</div>
									{#if projectFieldStates.custom_link_add?.error}
										<p role="alert" class="text-xs text-danger">
											{projectFieldStates.custom_link_add.error}
										</p>
									{/if}
								</div>
							{:else}
								<div class="ficha-campo ficha-campo--acao" data-ref="link:novo">
									<button
										type="button"
										onclick={() => (customLinkDraft = { label: '', url: '' })}
										class="ficha-acao-botao flex w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-border-strong font-medium text-brand transition-colors duration-fast hover:border-brand hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
									>
										<i class="fas fa-plus text-xs" aria-hidden="true"></i>Adicionar link
									</button>
								</div>
							{/if}
						{/if}
						</div>

						<ObservacaoComputador
							bind:this={observacaoDaTela}
							dados={data}
							podeEditar={!fieldsLocked}
							cartao={cartaoDoProjeto}
							onSalva={doProjeto(projectId, onObservacaoSalva)}
							onMencao={(ref) => void irAteMencao(ref)}
						/>
					</div>
				</div>
				</div>
			</div>
		</Card>
		</div>

		<!-- Título + linha + ações na MESMA linha: a linha (::after, order 1) termina
		     antes dos botões (order 2). -->
		<div class="section-divider">
			<h2 id="project-stages-title" class="font-heading text-lg font-bold text-text-primary">
				Etapas do Projeto
			</h2>
			{#if canEdit && (!isFinalizado || CALENDAR_ENABLED)}
				<div class="order-2 flex flex-wrap items-center gap-2">
					<!-- O servidor recusa a importação em projeto Finalizado. -->
					{#if !isFinalizado}
						<button
							type="button"
							onclick={openImport}
							data-ref="importar"
							class="inline-flex items-center gap-1 rounded-md border border-border-subtle bg-surface px-3 py-2 text-sm font-medium text-text-primary transition-colors duration-fast hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
						>
							<i class="fas fa-file-import" aria-hidden="true"></i>
							Importar Modelo
						</button>
					{/if}
					{#if CALENDAR_ENABLED}
						<button
							type="button"
							onclick={openCreateMeeting}
							class="inline-flex items-center gap-1 rounded-md border border-border-subtle bg-surface px-3 py-2 text-sm font-medium text-text-primary transition-colors duration-fast hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
						>
							<i class="fab fa-google" aria-hidden="true"></i>
							Adicionar reunião
						</button>
					{/if}
				</div>
			{/if}
		</div>

		<StageList
			etapas={data.etapas}
			{projectId}
			{highlightEtapaId}
			readonly={fieldsLocked}
			{reordering}
			{reorderError}
			{addingStage}
			{addStageError}
			{rowStates}
			{onReorder}
			{onUpdateField}
			{onCycleStatus}
			{onSaveComentario}
			onDelete={onDeleteEtapa}
			{onOpenTasks}
			onAproximarTarefas={tarefasGuardadas.antecipar}
			{onAddStage}
			onResponsaveisSaved={onEtapaResponsaveisSaved}
			{onDateContextMenu}
			onImportModel={canEdit ? openImport : null}
			onComposerToggle={() => (addStageError = null)}
		>
			{#snippet meetingSlot(etapa)}
				{#if etapa.meeting}
					<MeetingDisplay
						meeting={etapa.meeting}
						busy={meetingDeleting[etapa.id] ?? false}
						actionsHidden={!CALENDAR_ENABLED}
						onEdit={() => openEditMeeting(etapa.id)}
						onDelete={() => void onDeleteMeeting(etapa.id)}
					/>
				{/if}
			{/snippet}
		</StageList>

		<ImportModelModal
			open={importOpen}
			{templates}
			loading={templatesLoading}
			submitting={importSubmitting}
			error={importError}
			onConfirm={onConfirmImport}
			onClose={closeImport}
		/>

		<!-- Reunião Google: criar/editar (reusa CalendarEventModal). -->
		{#if CALENDAR_ENABLED}
			<CalendarEventModal
				open={meetingModalOpen}
				event={meetingModalEvent}
				busy={meetingModalBusy}
				error={meetingModalError}
				onSave={onSaveMeeting}
				onClose={closeMeetingModal}
			/>
		{/if}

		<!-- Quick-add de tarefas da etapa (drawer lateral; abre o TaskDrawer por cima) -->
		{#if quickAddEtapa}
			<StageTaskQuickAdd
				bind:this={gaveta}
				{projectId}
				projectTitulo={data.project.titulo}
				etapaId={quickAddEtapa.id}
				etapaDescricao={quickAddEtapa.descricao ?? ''}
				numeroDaEtapa={`${projectId}.${quickAddIndice + 1}`}
				etapaDatas={periodoDaEtapa(quickAddEtapa.data_inicio, quickAddEtapa.data_fim)}
				stageDone={quickAddEtapa.done}
				contagem={quickAddEtapa.task_count}
				guardadas={tarefasGuardadas}
				vizinhas={etapasVizinhas(data.etapas, quickAddEtapa.id)}
				onTrocarEtapa={onOpenTasks}
				{drawer}
				onClose={closeQuickAdd}
				onProgressChange={onTaskProgressChange}
				comReferencias
			/>
		{/if}
	{/if}
</section>
{/if}

{#if dateMenu && belongsToRoute}
	<button
		type="button"
		class="date-menu-backdrop"
		aria-label="Fechar menu"
		onclick={closeDateMenu}
		oncontextmenu={(e) => {
			e.preventDefault();
			closeDateMenu();
		}}
	></button>
	<ul
		class="date-context-menu"
		style={`left:${dateMenu.x}px; top:${dateMenu.y}px`}
		role="menu"
	>
		{#each [7, 14, 21] as days (days)}
			<li role="none">
				<button type="button" role="menuitem" onclick={() => void applyDateDays(days)}>
					<i class="fas fa-plus-circle text-success" aria-hidden="true"></i>+ {days} dias
				</button>
			</li>
		{/each}
	</ul>
{/if}

<!-- Aviso de conclusão (overlay) — o chime é da ação; o confete, do overlay no sucesso. -->
<ConcludeCelebrationOverlay
	active={celebrationActive && belongsToRoute}
	state={celebrationPhase}
	title={celebrationTitle}
	message={celebrationMessage}
/>

<TaskDrawer store={drawer} />

{#if historyOpen && data && belongsToRoute}
	<ProjectHistoryDrawer
		projectId={data.project.id}
		projectTitulo={data.project.titulo}
		onClose={closeHistory}
	/>
{/if}

{#if relacionadosOpen && data && belongsToRoute}
	<ProjetosRelacionadosDrawer
		projectId={data.project.id}
		projectTitulo={data.project.titulo}
		{relacionados}
		{canEdit}
		onChanged={() => refresh()}
		onClose={() => (relacionadosOpen = false)}
	/>
{/if}

{#if shareOpen && data && belongsToRoute}
	<CompartilharProjetoModal
		projectId={data.project.id}
		projectTitulo={data.project.titulo}
		onClose={() => {
			shareOpen = false;
			invalidateAssigneeCandidates();
		}}
	/>
{/if}

{/key}

<style>
	/* Ficha técnica: UMA moldura para o bloco inteiro, colunas separadas por
	   divisória — nada de um cartão com borda/sombra por campo. Mesma casca da
	   placa EEGD logo abaixo, para os dois blocos lerem como um par. */
	.ficha {
		display: grid;
		grid-template-columns: 1fr;
		border: 1px solid var(--ds-color-border-base);
		border-radius: var(--ds-radius-lg, 12px);
		background: var(--ds-color-surface-base);
	}
	.ficha-campo {
		display: flex;
		min-width: 0;
		flex-direction: column;
		gap: 0.25rem;
		padding: 0.875rem 1rem 1rem;
	}
	.ficha > .ficha-campo:not(:last-child) {
		border-bottom: 1px solid var(--ds-color-border-base);
	}
	.ficha-rotulo {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		min-width: 0;
		font-size: 0.6875rem;
		font-weight: 600;
		line-height: 1rem;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--ds-color-text-muted);
	}
	/* Ícone na cor de marca: o rótulo é apagado de propósito, mas o ícone é o que
	   distingue um link do outro na varredura. */
	.ficha-rotulo i,
	.ficha-rotulo :global(svg) {
		color: var(--ds-color-text-brand);
	}
	/* O nome do link personalizado É o rótulo e continua editável: o campo inline
	   herda tipografia E métrica do rótulo — com o min-height/padding próprios
	   do .editable-field a célula ficava ~12px mais alta que a dos links fixos. */
	.ficha-campo .ficha-rotulo--editavel :global(.editable-field) {
		min-height: 1rem;
		padding: 0;
		font-size: inherit;
		font-weight: inherit;
		line-height: inherit;
		letter-spacing: inherit;
		text-transform: inherit;
		color: inherit;
	}

	/* Informações adicionais: mesma moldura, mas com um número VARIÁVEL de
	   células (0–3 links personalizados). O divisor é o vão de 1px mostrando o
	   fundo da moldura — funciona em qualquer quantidade, sem :nth-child. */
	.ficha-bloco {
		overflow: hidden;
		border: 1px solid var(--ds-color-border-base);
		border-radius: var(--ds-radius-lg, 12px);
		background: var(--ds-color-surface-base);
	}
	/* Links | Observação. O divisor é o vão de 1px mostrando o fundo. */
	.ficha-colunas {
		display: grid;
		grid-template-columns: 1fr;
		gap: 1px;
		background: var(--ds-color-border-base);
	}
	/* A coluna pinta o fundo e estica na altura da linha: com o truque do vão de
	   1px aqui dentro, a sobra da coluna mais curta virava uma faixa cinza. */
	.ficha-coluna {
		container-type: inline-size;
		display: flex;
		flex-direction: column;
		background: var(--ds-color-surface-base);
	}
	.ficha-coluna > * + * {
		border-top: 1px solid var(--ds-color-border-base);
	}
	/* Coluna vazia (nenhum link personalizado) não vira meia moldura solta. */
	.ficha-coluna:empty {
		display: none;
	}
	/* Nos links o rótulo fica NA MESMA LINHA do valor, em faixa de largura fixa:
	   com rótulo em cima a célula do personalizado (rótulo editável) ficava mais
	   alta que a do fixo (rótulo estático). Em uma linha só, a altura passa a ser
	   a do valor nos dois casos. */
	.ficha-coluna .ficha-campo {
		flex-direction: row;
		align-items: center;
		padding: 0.5rem 1rem;
	}
	.ficha-coluna .ficha-rotulo,
	.ficha-rotulo-input {
		width: 12.5rem;
		flex: none;
	}
	.ficha-rotulo-input {
		margin-right: 0.5rem;
	}
	/* Coluna estreita: rótulo em cima, senão sobra lugar para duas ou três letras do endereço.
	   O link novo tem dois campos e empilha antes. */
	@container (max-width: 372px) {
		.ficha-coluna .ficha-campo {
			flex-direction: column;
			align-items: stretch;
			gap: 0.125rem;
		}
		.ficha-coluna .ficha-rotulo {
			width: auto;
		}
	}
	@container (max-width: 432px) {
		.ficha-coluna .ficha-campo--novo {
			flex-direction: column;
			align-items: stretch;
			gap: 0.375rem;
		}
		.ficha-rotulo-input {
			width: 100%;
			margin-right: 0;
		}
	}
	.ficha-valor {
		display: flex;
		min-width: 0;
		flex: 1;
		align-items: center;
		gap: 0.5rem;
	}
	/* O convite ocupa a MESMA área que o link ocuparia depois de criado — daí a
	   métrica copiada do .editable-field vazio (min-height/padding/fonte), senão
	   a moldura fica mais baixa que os "Não informado" ao lado. */
	.ficha-acao-botao {
		flex: 1;
		box-sizing: border-box;
		min-height: 1.75rem;
		padding: 0.18rem 0.4rem;
		font-size: 0.875rem;
		line-height: 1.25rem;
	}
	/* Valor um degrau acima do corpo, igual à placa EEGD. Os controles fixam
	   `text-sm` internamente; `bare` cuida do OrgaoTreeSelect/SeiProcessField e
	   o :global alcança o texto fechado do InlineEditField. */
	.ficha-campo :global(.value-text),
	.ficha-campo :global(.editable-field),
	.ficha-campo :global(.cell-editor) {
		font-size: 0.875rem;
		line-height: 1.25rem;
	}
	/* Os VALORES das colunas são links: cor de marca e sublinhado. Escopo em
	   `.ficha-valor` de propósito — o nome do link personalizado também é um
	   `.editable-field`, mas é rótulo, não link. O estado vazio ("Não informado")
	   fica de fora: não leva a lugar nenhum. */
	.ficha-coluna .ficha-valor :global(.editable-field:not(.editable-field-empty)) {
		color: var(--ds-color-text-brand);
		text-decoration: underline;
		text-underline-offset: 2px;
	}
	/* Uma linha por link: endereço comprido termina em reticências (o campo aberto
	   mostra tudo) e o ícone de abrir fica sempre à vista, no fim. */
	.ficha-coluna .ficha-valor :global(.editable-field) {
		position: relative;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.ficha-coluna .ficha-valor :global(.editable-field:has(.cell-link-open)) {
		padding-right: 1.75rem;
	}
	.ficha-coluna .ficha-valor :global(.cell-link-open) {
		position: absolute;
		top: 0.18rem;
		right: 0.4rem;
	}

	/* A Observação expandida se mede por ele. */
	.cartao-do-projeto > :global(section) {
		position: relative;
	}

	@media (min-width: 768px) {
		/* MESMAS trilhas da placa EEGD (EeggInlineEditor.svelte): os dois blocos
		   ficam um sobre o outro e as divisórias têm de se alinhar. */
		.ficha {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
		.ficha--quatro {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
		.ficha > .ficha-campo:not(:last-child) {
			border-bottom: 0;
			border-right: 1px solid var(--ds-color-border-base);
		}
		.ficha-colunas {
			/* Metade para cada lado: a Observação não toma o lugar dos links. */
			grid-template-columns: repeat(2, minmax(0, 1fr));
			/* Quatro linhas de link; sem "Adicionar link" sobram três. */
			grid-auto-rows: minmax(180px, auto);
			gap: 0;
		}
		/* Divisória igual à da ficha de cima: com o vão de 1px, ficava meio pixel ao lado. */
		.ficha-colunas > :global(:first-child) {
			border-right: 1px solid var(--ds-color-border-base);
		}
	}

	.section-divider {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		/* Margens negativas comem parte do gap-6 da section: a linha do título fica
		   mais colada no header acima e no conteúdo abaixo. */
		margin: -0.5rem 0;
	}
	.section-divider::after {
		content: '';
		order: 1;
		flex: 1;
		height: 1px;
		background: var(--ds-color-border-base);
	}

	/* Menu de contexto de dias úteis (paridade .custom-context-menu) */
	.date-menu-backdrop {
		position: fixed;
		inset: 0;
		z-index: 1049;
		background: transparent;
		border: 0;
		cursor: default;
	}
	.date-context-menu {
		position: fixed;
		z-index: 1050;
		list-style: none;
		margin: 0;
		padding: 0.4rem;
		min-width: 170px;
		background: var(--ds-color-surface-base);
		border: 1px solid var(--ds-color-border-base);
		border-radius: 12px;
		box-shadow: 0 8px 24px rgba(15, 23, 42, 0.12);
		transform-origin: top left;
		animation: dateMenuIn 0.14s ease;
	}
	:global([data-theme='dark']) .date-context-menu {
		box-shadow: var(--ds-shadow-md);
	}
	.date-context-menu button {
		display: flex;
		align-items: center;
		gap: 0.52rem;
		width: 100%;
		padding: 0.45rem 0.62rem;
		border: 0;
		border-radius: 8px;
		background: none;
		color: var(--ds-color-text-secondary);
		font-size: 0.875rem;
		text-align: left;
		cursor: pointer;
		transition:
			background-color 0.14s ease,
			color 0.14s ease;
	}
	.date-context-menu button:hover,
	.date-context-menu button:focus-visible {
		background-color: var(--ds-color-surface-muted);
		color: var(--ds-color-text-primary);
		outline: none;
	}
	.date-context-menu .text-success {
		color: var(--ds-color-text-success);
	}
	@keyframes dateMenuIn {
		from {
			opacity: 0;
			transform: translateY(-3px) scale(0.98);
		}
		to {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}

</style>
