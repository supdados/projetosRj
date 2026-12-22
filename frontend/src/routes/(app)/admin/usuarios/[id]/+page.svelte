<script lang="ts">
	/**
	 * Tela "Admin > Usuários > Editar". Form de EDIÇÃO, consumindo
	 * `GET /api/admin/usuarios/<id>` (detalhe + opções de órgãos) e
	 * `POST /api/admin/usuarios/<id>` via `$lib/api/adminUsers` (`client.post`).
	 * Suporta também "Retirar CPF" (POST .../remover-cpf).
	 *
	 * Regras: `username` imutável, senha opcional
	 * (só altera se preenchida), CPF não editável quando o vínculo gov.br está
	 * travado. O `id` vem do parâmetro de rota (`[id]`). Erros 404/422/genérico
	 * tratados explicitamente; 401 já redireciona em `client.ts`. Links
	 * base-aware (`$app/paths`).
	 */
	import { onDestroy, onMount, untrack } from 'svelte';
	import { get } from 'svelte/store';
	import { page } from '$app/stores';
	import { base } from '$app/paths';
	import { goto } from '$app/navigation';
	import {
		fetchAdminUserDetail,
		peekAdminUserDetail,
		updateAdminUser,
		removeAdminUserCpf
	} from '$lib/api/adminUsers';
	import { ApiClientError } from '$lib/api/client';
	import { flash } from '$lib/stores/flash';
	import { confirmAction } from '$lib/stores/confirm';
	import { auth, podeConcederAdmin } from '$lib/stores/auth';
	import { canManageUser, MSG_SO_SUPER_ADMIN_GERE_ADMIN } from '$lib/utils/adminGrant';
	import { telaMobile } from '$lib/stores/telaMobile';
	import type { AdminOrgaoOption, AdminUser } from '$lib/types/adminUsers';
	import { payloadDeEdicao, valoresDoUsuario, valoresVazios } from '$lib/utils/formularioUsuario';
	import { guardarRascunho, rebasearRascunho, retomarRascunho } from '$lib/utils/usuariosMobile';
	import EditarUsuarioMobile from '$lib/components/usuarios-mobile/EditarUsuarioMobile.svelte';
	import UserForm from '../UserForm.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import Button from '$lib/components/Button.svelte';
	import AdminUsuarioEditSkeleton from '$lib/components/skeletons/AdminUsuarioEditSkeleton.svelte';

	type LoadState = 'loading' | 'ready' | 'error';

	const userId = $derived(Number($page.params.id));

	// SWR: reabre com o ultimo detalhe bom deste id (cache de modulo em
	// $lib/api/adminUsers) e revalida em background — sem flash de loading ao
	// voltar para a rota. O skeleton so aparece sem cache (1a visita do id).
	const initialDetail = peekAdminUserDetail(Number($page.params.id));

	let loadState = $state<LoadState>(initialDetail ? 'ready' : 'loading');
	let loadError = $state<string>('');
	let errorKind = $state<'not_found' | 'generic'>('generic');

	let usuario = $state<AdminUser | null>(initialDetail?.usuario ?? null);
	let orgaosOptions = $state<AdminOrgaoOption[]>(initialDetail?.orgaos_options ?? []);

	let saving = $state<boolean>(false);
	let removingCpf = $state<boolean>(false);
	let formError = $state<string>('');

	// Edição começada no desenho de celular (aparelho girado): a 1ª carga não a apaga.
	let trazido = get(telaMobile) ? null : retomarRascunho(Number($page.params.id));

	const initialValues =
		trazido?.rascunho ??
		(initialDetail
			? valoresDoUsuario(initialDetail.usuario, initialDetail.orgaos_options)
			: valoresVazios());
	let values = $state(initialValues);

	let inFlight: AbortController | null = null;

	const listHref = `${base}/admin/usuarios`;

	// Espelho do guard do servidor: admin comum não edita conta de administrador.
	const podeEditar = $derived(usuario === null || canManageUser($auth.user, usuario));

	/** Reidrata o form com o estado canônico do backend (vínculos + papéis). */
	function hydrate(user: AdminUser): void {
		usuario = user;
		const doServidor = valoresDoUsuario(user, orgaosOptions);
		values = trazido ? rebasearRascunho(trazido.original, values, doServidor) : doServidor;
		if (trazido) trazido = { ...trazido, original: doServidor };
	}

	async function load(): Promise<void> {
		loadError = '';
		errorKind = 'generic';
		inFlight?.abort();
		const controller = new AbortController();
		inFlight = controller;

		// SWR: com cache deste id mostra o dado antigo ja (sem skeleton) e a
		// revalidacao abaixo troca em silencio; sem cache, skeleton.
		const cached = peekAdminUserDetail(userId);
		if (cached) {
			orgaosOptions = cached.orgaos_options;
			hydrate(cached.usuario);
			loadState = 'ready';
		} else {
			loadState = 'loading';
		}
		try {
			const detail = await fetchAdminUserDetail(userId, controller.signal);
			if (controller.signal.aborted) return;
			orgaosOptions = detail.orgaos_options;
			hydrate(detail.usuario);
			loadState = 'ready';
		} catch (err) {
			if (controller.signal.aborted) return;
			if (err instanceof ApiClientError) {
				if (err.code === 'unauthenticated') return;
				if (err.code === 'not_found') {
					errorKind = 'not_found';
					loadError = 'Usuário não encontrado.';
					loadState = 'error';
					return;
				}
			}
			const message = err instanceof Error ? err.message : 'Falha ao carregar o usuário.';
			// Revalidacao falhou com dado stale na tela: mantem o dado e avisa via
			// flash, em vez de trocar o form inteiro pelo painel de erro.
			if (cached) {
				flash.danger(message);
				return;
			}
			loadError = message;
			loadState = 'error';
		} finally {
			trazido = null;
		}
	}

	async function submit(): Promise<void> {
		if (saving) return;
		saving = true;
		formError = '';
		const payload = payloadDeEdicao(values, usuario?.govbr_link_locked ?? true);
		try {
			const result = await updateAdminUser(userId, payload);
			// Reidrata com o estado canônico do backend (CPF/órgãos resolvidos).
			hydrate(result.usuario);
			saving = false;
			await goto(listHref);
			flash.success('Usuário atualizado.');
		} catch (err) {
			saving = false;
			if (err instanceof ApiClientError && err.code === 'unauthenticated') return;
			formError = err instanceof Error ? err.message : 'Falha ao salvar o usuário.';
		}
	}

	async function removeCpf(): Promise<void> {
		if (removingCpf) return;
		const ok = await confirmAction({
			title: 'Retirar CPF e vínculo gov.br?',
			description: `O CPF e o vínculo gov.br de "${usuario?.name ?? 'este usuário'}" serão removidos.`,
			tone: 'brand',
			icon: 'unlink',
			confirmLabel: 'Retirar CPF'
		});
		if (!ok) return;
		removingCpf = true;
		formError = '';
		try {
			const result = await removeAdminUserCpf(userId);
			hydrate(result.usuario);
			removingCpf = false;
			flash.success('CPF e vínculo gov.br removidos.');
		} catch (err) {
			removingCpf = false;
			if (err instanceof ApiClientError && err.code === 'unauthenticated') return;
			formError = err instanceof Error ? err.message : 'Falha ao retirar o CPF.';
		}
	}

	// No celular quem busca é a `EditarUsuarioMobile`; o desktop só ao aparecer.
	let carregouDesktop = false;
	$effect(() => {
		if ($telaMobile || carregouDesktop) return;
		carregouDesktop = true;
		untrack(() => void load());
	});

	// Janela estreitada: o layout remonta a página no desenho de celular.
	onMount(() =>
		telaMobile.subscribe((noCelular) => {
			if (!noCelular || !carregouDesktop || !usuario) return;
			const original = valoresDoUsuario(usuario, orgaosOptions);
			guardarRascunho(userId, original, $state.snapshot(values));
		})
	);

	onDestroy(() => inFlight?.abort());
</script>

<svelte:head>
	<title>ProjetosRJ — Editar Usuário</title>
</svelte:head>

{#if $telaMobile}
{#key userId}<EditarUsuarioMobile {userId} />{/key}
{:else}
<section aria-labelledby="editar-usuario-title" class="mx-auto flex w-full max-w-[1220px] flex-col gap-4">
	<!-- Header-card padrão das telas (mesmo chrome de Projetos/Tarefas/Usuários). -->
	<PageHeader compact class="min-h-[3.5rem]" labelId="editar-usuario-title">
		{#snippet titleContent()}
			<span class="align-middle">
				{#if usuario}Editar — {usuario.name}{:else}Editar Usuário{/if}
			</span>
		{/snippet}
		{#snippet actions()}
			<Button size="sm" variant="secondary" href={listHref}>
				{#snippet icon()}<i class="fas fa-arrow-left" aria-hidden="true"></i>{/snippet}
				Voltar
			</Button>
		{/snippet}
	</PageHeader>

	{#if loadState === 'loading'}
		<p role="status" aria-live="polite" class="sr-only">Carregando usuário…</p>
		<AdminUsuarioEditSkeleton />
	{:else if loadState === 'error'}
		<div
			role="alert"
			class="flex flex-col items-start gap-3 rounded-lg border border-danger bg-surface px-5 py-4"
		>
			<p class="text-text-primary">{loadError}</p>
			{#if errorKind === 'not_found'}
				<a
					href={listHref}
					class="rounded-md border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-text-primary no-underline transition-colors duration-fast hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
				>
					Voltar à lista
				</a>
			{:else}
				<button
					type="button"
					onclick={() => load()}
					class="rounded-md border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-text-primary transition-colors duration-fast hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
				>
					Tentar novamente
				</button>
			{/if}
		</div>
	{:else if usuario && !podeEditar}
		<div
			role="alert"
			class="flex flex-col items-start gap-3 rounded-lg border border-danger bg-surface px-5 py-4"
		>
			<p class="text-text-primary">{MSG_SO_SUPER_ADMIN_GERE_ADMIN}</p>
			<a
				href={listHref}
				class="rounded-md border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-text-primary no-underline transition-colors duration-fast hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
			>
				Voltar à lista
			</a>
		</div>
	{:else if usuario}
		<UserForm
			mode="edit"
			bind:values
			{orgaosOptions}
			govbrLinkLocked={usuario.govbr_link_locked}
			hasCpf={Boolean(usuario.cpf_govbr)}
			{saving}
			errorMessage={formError}
			canGrantAdmin={$podeConcederAdmin}
			cancelHref={listHref}
			onSubmit={() => submit()}
			onRemoveCpf={() => removeCpf()}
			{removingCpf}
		/>
	{/if}
</section>
{/if}
