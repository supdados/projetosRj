<script lang="ts">
	/**
	 * Sino da topnav: botão com ponto + dropdown de notificações. Extraído do
	 * `AppTopnav.svelte` (que passava de 900 linhas) quando ganhou o polling.
	 *
	 * Resumo (`GET /api/notificacoes/resumo`): consultado ao montar, a cada
	 * ~60 s com a aba visível, ao voltar à aba e a cada navegação. O ponto soma
	 * não lidas + convites pendentes (`contagemDoSino`) — o convite segue
	 * pendente depois de "marcar lidas", então a linha de convites no topo do
	 * dropdown explica o ponto aceso e leva a quem responde. Convite NOVO vira
	 * toast com "Ver convite" (memória por pessoa no `localStorage`).
	 *
	 * Abrir o sino mantém o comportamento do v4.5: carrega a lista E marca
	 * tudo como lido (`abrirNotificacoes`, a mesma regra da página do celular).
	 * Sem botões de ação dentro do dropdown nesta entrega.
	 *
	 * Celular (Início mobile, `href`): o sino é um LINK para a página
	 * Notificações (`/notificacoes`) — sem dropdown; o polling, o ponto e o
	 * toast de convite são os mesmos daqui.
	 */
	import { afterNavigate } from '$app/navigation';
	import { base } from '$app/paths';
	import AppIcon from '$lib/components/AppIcon.svelte';
	import { APP_ICONS } from '$lib/icons/appIcons';
	import { ApiClientError } from '$lib/api/client';
	import { invalidateColecoes } from '$lib/api/collections';
	import {
		fetchNotificacoes,
		fetchNotificacoesResumo,
		marcarNotificacoesLidas
	} from '$lib/api/notifications';
	import { flash } from '$lib/stores/flash';
	import { notificationSummary } from '$lib/stores/notificationSummary';
	import {
		avisoDeConvitesNovos,
		contagemDoSino,
		convitesNaoAvisados,
		gravarConvitesAvisados,
		lerConvitesAvisados,
		rotuloDoSino,
		type ArmazenamentoDeAvisos
	} from '$lib/utils/notificationSummary';
	import { notificationIcon } from '$lib/utils/notificationIcon';
	import {
		abrirNotificacoes,
		hrefDosConvites,
		rotuloDosConvites,
		tempoRelativoDaNotificacao,
		textoDaNotificacao,
		tituloDaNotificacao,
		type AcessoANotificacoes
	} from '$lib/utils/notificacoesLista';
	import { iniciarPolling } from '$lib/utils/summaryPolling';
	import type { NotificacoesResumo, Notificacao } from '$lib/types/notifications';

	interface Props {
		/** Usuário logado; `null` (boot/sem sessão) não consulta nada. */
		userId: number | null;
		/**
		 * `topnav` (padrão): o botão quadrado da barra do desktop. `clara`: o
		 * topo claro do Início mobile — alvo de 44px e sino de traço de 22px;
		 * muda só o botão; o polling, o ponto e o dropdown são os mesmos.
		 */
		aparencia?: 'topnav' | 'clara';
		/**
		 * Com `href` (só na aparência `clara`), o toque navega para a página de
		 * Notificações em vez de abrir o dropdown.
		 */
		href?: string;
	}

	let { userId, aparencia = 'topnav', href }: Props = $props();

	/** Leve o bastante para rodar sempre; a aba oculta pula o tique. */
	const RESUMO_INTERVALO_MS = 60_000;
	/** Convite é ação pendente: o toast fica o teto do flash, não os 4 s do info. */
	const TOAST_CONVITE_MS = 10_000;

	let notifOpen = $state(false);
	let notifMenuEl = $state<HTMLDivElement | null>(null);
	let notifToggleEl = $state<HTMLButtonElement | null>(null);
	let notifItems = $state<Notificacao[]>([]);
	let notifLoading = $state(false);
	let notifError = $state(false);
	let notifLoadedOnce = $state(false);

	const resumo = $derived($notificationSummary);
	const pontoAceso = $derived(contagemDoSino(resumo) > 0);
	const rotulo = $derived(rotuloDoSino(resumo));
	const naoLidas = $derived(resumo?.unread_count ?? 0);
	const convitesPendentes = $derived(resumo?.convites ?? []);
	const convitesHref = $derived(hrefDosConvites(convitesPendentes, base));
	const ehLink = $derived(aparencia === 'clara' && href !== undefined);

	const ACESSO: AcessoANotificacoes = {
		listar: (signal) => fetchNotificacoes(signal),
		marcarLidas: (signal) => marcarNotificacoesLidas(signal)
	};

	function armazenamentoSeguro(): ArmazenamentoDeAvisos | null {
		try {
			return window.localStorage;
		} catch {
			return null;
		}
	}

	/**
	 * Toast para convite ainda não avisado; devolve o conjunto novo de avisados
	 * (= pendentes atuais: o respondido sai e um reenvio volta a avisar).
	 */
	function avisarConvitesNovos(
		atual: NotificacoesResumo,
		avisados: ReadonlySet<number>,
		donoDaMemoria: number
	): Set<number> {
		const novos = convitesNaoAvisados(atual.convites, avisados);
		const pendentes = new Set(atual.convites.map((c) => c.collection_id));
		const mudou = novos.length > 0 || [...avisados].some((id) => !pendentes.has(id));
		if (mudou) gravarConvitesAvisados(armazenamentoSeguro(), donoDaMemoria, pendentes);
		const aviso = avisoDeConvitesNovos(novos, base);
		if (!aviso) return pendentes;
		// O índice e a página da coleção não podem servir o cache de antes do convite.
		invalidateColecoes();
		flash.info(aviso.mensagem, {
			key: aviso.key,
			action: { label: aviso.acao, href: aviso.href },
			durationMs: TOAST_CONVITE_MS
		});
		return pendentes;
	}

	// Polling ligado só com usuário: sem sessão não há o que consultar.
	$effect(() => {
		const id = userId;
		if (id === null) return;
		let avisados = lerConvitesAvisados(armazenamentoSeguro(), id);
		const polling = iniciarPolling({
			carregar: (signal) => fetchNotificacoesResumo(signal),
			aoReceber: (atual) => {
				notificationSummary.definir(atual);
				avisados = avisarConvitesNovos(atual, avisados, id);
			},
			documentoOculto: () => document.hidden,
			intervaloMs: RESUMO_INTERVALO_MS,
			deveParar: (erro) => erro instanceof ApiClientError && erro.code === 'unauthenticated'
		});
		notificationSummary.registrarAtualizador(polling.atualizarAgora);
		const aoVoltarParaAba = (): void => {
			if (!document.hidden) polling.atualizarAgora();
		};
		document.addEventListener('visibilitychange', aoVoltarParaAba);
		return () => {
			polling.parar();
			notificationSummary.registrarAtualizador(null);
			document.removeEventListener('visibilitychange', aoVoltarParaAba);
		};
	});

	// A carga inicial ('enter') já é a do polling; daqui em diante, a cada troca de tela.
	afterNavigate((navegacao) => {
		if (navegacao.type === 'enter') return;
		notificationSummary.atualizar();
	});

	/**
	 * Igual ao v4.5: ao ABRIR o sino, carrega os itens E marca-lidas (o ponto
	 * de não lidas apaga). A lista preserva `is_unread` da carga (destaque dos
	 * novos); os convites pendentes seguem no ponto até serem respondidos.
	 */
	async function loadNotifications(): Promise<void> {
		if (notifLoading) return;
		notifLoading = true;
		notifError = false;
		try {
			const naoLidas = await abrirNotificacoes(ACESSO, {
				aoListar: (list) => {
					notifItems = list.items;
					notificationSummary.definirNaoLidas(list.unread_count);
					notifLoadedOnce = true;
				}
			});
			notificationSummary.definirNaoLidas(naoLidas);
		} catch {
			notifError = true;
		} finally {
			notifLoading = false;
			// Depois do marcar-lidas: um resumo pedido antes dele reacenderia o ponto.
			notificationSummary.atualizar();
		}
	}

	function closeNotif(): void {
		notifOpen = false;
	}

	function toggleNotif(): void {
		notifOpen = !notifOpen;
		if (notifOpen) void loadNotifications();
	}

	/** Esc fecha e devolve o foco ao sino; consome o gesto para o toast não sair junto. */
	function handleWindowKeydown(event: KeyboardEvent): void {
		if (event.key !== 'Escape' || !notifOpen) return;
		// O FlashToasts (listener irmão no window) checa defaultPrevented para não
		// dispensar um toast no MESMO Esc que fechou este dropdown.
		event.preventDefault();
		closeNotif();
		notifToggleEl?.focus();
	}

	function handleOutsideClick(event: MouseEvent): void {
		if (notifOpen && notifMenuEl && !notifMenuEl.contains(event.target as Node)) closeNotif();
	}

	const stateCls =
		'app-notifications-state rounded-lg border border-border-subtle bg-surface-muted px-3 py-3 text-sm text-text-secondary';
</script>

<svelte:window onclick={handleOutsideClick} onkeydown={handleWindowKeydown} />

<!-- Sino de traço do topo claro (Início mobile), com o mesmo ponto do desktop. -->
{#snippet sinoClaro()}
	<svg
		width="22"
		height="22"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="1.8"
		stroke-linejoin="round"
		class="shrink-0"
		aria-hidden="true"
	>
		<path
			d="M12 3.2a6 6 0 0 1 6 6v4.6l1.7 2.6c.3.5 0 1.1-.6 1.1H4.9c-.6 0-.9-.6-.6-1.1L6 13.8V9.2a6 6 0 0 1 6-6zM9.8 20.2a2.4 2.4 0 0 0 4.4 0"
		/>
		<g class="nav-fade" opacity={pontoAceso ? 1 : 0}
			><circle class="ponto-sino-claro" cx="18" cy="5.4" r="3.3" /></g
		>
	</svg>
{/snippet}

{#if ehLink}
	<!-- Celular: a página Notificações no lugar do dropdown. -->
	<a class="sino-link" {href} title={rotulo} aria-label={rotulo}>{@render sinoClaro()}</a>
{:else}
<div bind:this={notifMenuEl} class="relative inline-flex">
	<button
		bind:this={notifToggleEl}
		type="button"
		onclick={toggleNotif}
		aria-haspopup="menu"
		aria-expanded={notifOpen}
		title={rotulo}
		aria-label={rotulo}
		class:sino-claro={aparencia === 'clara'}
		class="relative inline-flex h-[1.95rem] w-[1.95rem] items-center justify-center rounded-md border border-transparent text-md transition-ui duration-[180ms] focus:outline-none focus-visible:ring-2 focus-visible:ring-on-brand {notifOpen
			? 'border-surface-elevated bg-surface-elevated text-brand dark:border-[color-mix(in_srgb,var(--ds-color-neutral-0)_10%,transparent)] dark:bg-[color-mix(in_srgb,var(--ds-color-neutral-0)_15%,transparent)] dark:text-white'
			: 'bg-transparent text-on-brand-muted hover:bg-on-brand-hover hover:text-on-topnav'}"
	>
		{#if aparencia === 'clara'}
			{@render sinoClaro()}
		{:else}
			<svg
				width="20"
				height="20"
				viewBox="0 0 24 24"
				fill="currentColor"
				class="shrink-0"
				aria-hidden="true"
			>
				{#each APP_ICONS.sino as p (p.d)}
					<path d={p.d} opacity={p.opacity} />
				{/each}
				<g class="nav-fade" opacity={notifOpen ? 1 : 0}
					><circle cx="12" cy="21" r="1.7" opacity=".48" /></g
				>
				<g class="nav-fade" opacity={pontoAceso ? 1 : 0}
					><circle cx="17.4" cy="6.1" r="3.3" fill="#B45A45" /></g
				>
			</svg>
		{/if}
	</button>

	{#if notifOpen}
		<div
			role="menu"
			aria-label="Notificações"
			class="app-notifications-dropdown absolute right-0 top-full z-dropdown mt-2 w-[min(360px,90vw)] origin-top-right animate-dropdown-in overflow-hidden rounded-xl border border-border-subtle bg-surface"
			style="box-shadow: var(--ds-shadow-popover);"
		>
			<div
				class="app-notifications-dropdown-header flex items-center justify-between gap-2 border-b border-border-subtle px-4 py-3"
				aria-hidden="true"
			>
				<span class="text-sm font-semibold text-text-primary">Notificações</span>
				<span class="text-xs text-text-secondary">{naoLidas} não lida(s)</span>
			</div>
			<div class="app-notifications-list max-h-[60vh] overflow-y-auto p-2">
				{#if convitesPendentes.length > 0}
					<!-- Explica o ponto que segue aceso depois de "marcar lidas". -->
					<a
						href={convitesHref}
						role="menuitem"
						onclick={closeNotif}
						class="mb-1 flex items-center gap-3 rounded-lg border border-brand-soft bg-wash-brand px-3 py-2.5 no-underline transition-colors duration-fast hover:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
					>
						<span class="flex h-8 w-8 shrink-0 items-center justify-center text-brand">
							<AppIcon id="convite" size={20} />
						</span>
						<span class="min-w-0 flex-1 truncate text-sm font-semibold text-text-primary">
							{rotuloDosConvites(convitesPendentes.length)}
						</span>
						<span class="shrink-0 text-xs font-semibold text-brand">Responder</span>
					</a>
				{/if}
				{#if notifLoading && !notifLoadedOnce}
					<div class={stateCls}>Carregando notificações…</div>
				{:else if notifError}
					<div class={stateCls}>Não foi possível carregar as notificações.</div>
				{:else if notifItems.length === 0}
					<div class={stateCls}>Nenhuma notificação no momento.</div>
				{:else}
					{#each notifItems as item (item.id)}
						{@const texto = textoDaNotificacao(item.actor_name, item.message)}
						<a
							href={item.target_url ?? '#'}
							role="menuitem"
							onclick={closeNotif}
							class="app-notification-item flex items-start gap-3 rounded-lg px-3 py-2.5 no-underline transition-colors duration-fast hover:bg-surface-muted {item.is_unread
								? 'bg-surface-muted'
								: ''}"
						>
							<span class="relative flex shrink-0 items-center justify-center">
								{#if item.is_unread}
									<span
										class="absolute -left-1.5 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-brand"
										aria-hidden="true"
									></span>
								{/if}
								<span class="flex h-8 w-8 items-center justify-center text-brand">
									<AppIcon id={notificationIcon(item.event_type)} size={20} />
								</span>
							</span>
							<span class="min-w-0 flex-1">
								<span class="flex items-baseline justify-between gap-2">
									<span class="truncate text-sm font-semibold text-text-primary"
										>{tituloDaNotificacao(item.title)}</span
									>
									<span class="shrink-0 text-xs text-text-muted"
										>{tempoRelativoDaNotificacao(item.created_at)}</span
									>
								</span>
								{#if texto.ator || texto.mensagem}
									<!-- O nome do ator UMA vez, mesmo quando a mensagem já começa com ele. -->
									<span class="mt-0.5 block text-xs text-text-secondary">
										{#if texto.ator}<span class="font-medium text-text-primary"
												>{texto.ator}</span
											>{/if}{#if texto.ator && texto.mensagem}&nbsp;{/if}{texto.mensagem}
									</span>
								{/if}
							</span>
						</a>
					{/each}
				{/if}
			</div>
		</div>
	{/if}
</div>
{/if}

<style>
	/* Mesmo fade dos ícones da topnav (o ponto e o "aberto" cruzam a opacidade). */
	.nav-fade {
		transition: opacity 0.22s;
	}
	@media (prefers-reduced-motion: reduce) {
		.nav-fade {
			transition: none;
		}
	}

	/* Aparência clara (topo do Início mobile): alvo de 44px, sino escuro.
	   `[aria-haspopup]` sobe a especificidade acima dos utilitários (inclusive
	   os de :hover, que no toque ficam presos e pintariam o sino de branco). */
	.sino-claro[aria-haspopup] {
		width: 44px;
		height: 44px;
		border-color: transparent;
		border-radius: 22px;
		background: transparent;
		color: var(--ds-color-neutral-900);
	}
	.sino-claro[aria-haspopup]:active,
	.sino-claro[aria-expanded='true'] {
		background: color-mix(in srgb, var(--ds-color-neutral-900) 8%, transparent);
	}
	.sino-claro[aria-haspopup]:focus-visible {
		--tw-ring-color: var(--ds-color-focus-ring);
	}
	/* Celular: o mesmo alvo de 44 e o sino escuro, como link para a página. */
	.sino-link {
		width: 44px;
		height: 44px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		border-radius: 22px;
		color: var(--ds-color-neutral-900);
	}
	.sino-link:active {
		background: color-mix(in srgb, var(--ds-color-neutral-900) 8%, transparent);
	}
	.sino-link:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
	}
	/* O mesmo ponto do desktop, com um anel da cor do fundo que o descola do traço. */
	.ponto-sino-claro {
		fill: #b45a45;
		stroke: var(--ds-color-neutral-50);
		stroke-width: 1.6;
	}
</style>
