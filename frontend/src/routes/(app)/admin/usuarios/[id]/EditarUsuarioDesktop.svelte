<script lang="ts">
	/**
	 * Ficha do usuário no computador: `GET /api/admin/usuarios/<id>` com o último
	 * detalhe bom já na tela (SWR), `PUT` ao salvar e "Retirar CPF". As regras do
	 * que pode ser gravado, e quando, ficam em `utils/edicaoDeUsuario`.
	 *
	 * Regras de campo: `username` imutável, senha opcional (só altera se
	 * preenchida), CPF não editável quando o vínculo gov.br está travado. 401 já
	 * redireciona em `client.ts`.
	 *
	 * Exemplo: `{#key userId}<EditarUsuarioDesktop {userId} />{/key}`
	 */
	import { onMount, untrack } from 'svelte';
	import { base } from '$app/paths';
	import { goto } from '$app/navigation';
	import {
		fetchAdminUserDetail,
		peekAdminUserDetail,
		removeAdminUserCpf,
		updateAdminUser
	} from '$lib/api/adminUsers';
	import { flash } from '$lib/stores/flash';
	import { confirmAction } from '$lib/stores/confirm';
	import { auth, podeConcederAdmin } from '$lib/stores/auth';
	import { telaMobile } from '$lib/stores/telaMobile';
	import { canManageUser, MSG_SO_SUPER_ADMIN_GERE_ADMIN } from '$lib/utils/adminGrant';
	import { EdicaoDeUsuario, fichaInicial, podeGravarFicha } from '$lib/utils/edicaoDeUsuario';
	import { guardarRascunho, retomarRascunho } from '$lib/utils/usuariosMobile';
	import UserForm from '../UserForm.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import Button from '$lib/components/Button.svelte';
	import StateBanner from '$lib/components/StateBanner.svelte';
	import AdminUsuarioEditSkeleton from '$lib/components/skeletons/AdminUsuarioEditSkeleton.svelte';

	interface Props {
		userId: number;
	}

	let { userId }: Props = $props();

	const listHref = `${base}/admin/usuarios`;
	const ficha = $state(
		untrack(() => fichaInicial(peekAdminUserDetail(userId), retomarRascunho(userId)))
	);
	const edicao = untrack(
		() =>
			new EdicaoDeUsuario(userId, ficha, {
				buscar: fetchAdminUserDetail,
				salvar: updateAdminUser,
				retirarCpf: removeAdminUserCpf
			})
	);

	const carregando = $derived(!ficha.usuario && !ficha.naoEncontrado && !ficha.erroAoCarregar);
	// Espelho do guard do servidor: admin comum não edita conta de administrador.
	const podeEditar = $derived(ficha.usuario !== null && canManageUser($auth.user, ficha.usuario));

	async function salvar(): Promise<void> {
		const caminho = window.location.pathname;
		if (!(await edicao.salvar())) return;
		// Quem saiu durante o pedido não é levado à lista.
		if (window.location.pathname === caminho) await goto(listHref);
		flash.success('Usuário atualizado.');
	}

	async function retirarCpf(): Promise<void> {
		const ok = await confirmAction({
			title: 'Retirar CPF e vínculo gov.br?',
			description: `O CPF e o vínculo gov.br de "${ficha.usuario?.name ?? 'este usuário'}" serão removidos.`,
			tone: 'brand',
			icon: 'unlink',
			confirmLabel: 'Retirar CPF'
		});
		if (ok && (await edicao.retirarCpf())) flash.success('CPF e vínculo gov.br removidos.');
	}

	onMount(() => {
		void edicao.carregar();
		// Janela estreitada: o layout remonta a página no desenho de celular.
		const pararDeOuvir = telaMobile.subscribe((noCelular) => {
			if (!noCelular || !ficha.usuario || ficha.concluido) return;
			guardarRascunho(
				userId,
				$state.snapshot(ficha.original),
				$state.snapshot(ficha.rascunho)
			);
		});
		return () => {
			pararDeOuvir();
			edicao.encerrar();
		};
	});
</script>

<section aria-labelledby="editar-usuario-title" class="mx-auto flex w-full max-w-[1220px] flex-col gap-4">
	<!-- Header-card padrão das telas (mesmo chrome de Projetos/Tarefas/Usuários). -->
	<PageHeader compact class="min-h-[3.5rem]" labelId="editar-usuario-title">
		{#snippet titleContent()}
			<span class="align-middle">
				{#if ficha.usuario}Editar — {ficha.usuario.name}{:else}Editar Usuário{/if}
			</span>
		{/snippet}
		{#snippet actions()}
			<Button size="sm" variant="secondary" href={listHref}>
				{#snippet icon()}<i class="fas fa-arrow-left" aria-hidden="true"></i>{/snippet}
				Voltar
			</Button>
		{/snippet}
	</PageHeader>

	{#if carregando}
		<p role="status" aria-live="polite" class="sr-only">Carregando usuário…</p>
		<AdminUsuarioEditSkeleton />
	{:else if ficha.naoEncontrado || !ficha.usuario}
		<div
			role="alert"
			class="flex flex-col items-start gap-3 rounded-lg border border-danger bg-surface px-5 py-4"
		>
			<p class="text-text-primary">
				{ficha.naoEncontrado ? 'Usuário não encontrado.' : ficha.erroAoCarregar}
			</p>
			{#if ficha.naoEncontrado}
				<a
					href={listHref}
					class="rounded-md border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-text-primary no-underline transition-colors duration-fast hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
				>
					Voltar à lista
				</a>
			{:else}
				<button
					type="button"
					onclick={() => void edicao.carregar()}
					class="rounded-md border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-text-primary transition-colors duration-fast hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
				>
					Tentar novamente
				</button>
			{/if}
		</div>
	{:else if !podeEditar}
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
	{:else}
		{#if ficha.erroAoCarregar}
			<!-- Sem a resposta do servidor a ficha guardada continua à vista, mas não salva. -->
			<StateBanner
				tone="danger"
				title={ficha.erroAoCarregar}
				actionLabel="Tentar novamente"
				onAction={() => void edicao.carregar()}
			/>
		{/if}
		<UserForm
			mode="edit"
			bind:values={ficha.rascunho}
			orgaosOptions={ficha.opcoes}
			govbrLinkLocked={ficha.usuario.govbr_link_locked}
			hasCpf={Boolean(ficha.usuario.cpf_govbr)}
			saving={ficha.salvando}
			bloqueado={!podeGravarFicha(ficha)}
			errorMessage={ficha.erro}
			canGrantAdmin={$podeConcederAdmin}
			cancelHref={listHref}
			onSubmit={() => void salvar()}
			onRemoveCpf={() => void retirarCpf()}
			removingCpf={ficha.retirandoCpf}
		/>
	{/if}
</section>
