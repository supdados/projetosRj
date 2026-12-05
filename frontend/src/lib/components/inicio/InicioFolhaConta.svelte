<script lang="ts">
	/**
	 * Folha da conta (avatar do topo do Início mobile). Mostra o que o menu de
	 * conta do desktop (`AppTopnav`) mostra no cabeçalho — nome e, embaixo,
	 * "Administrador" ou o login — e a ação "Sair" (rota Flask `/logout`, fora da
	 * SPA). Os itens de administração e de CSV ficam só no desktop; "Ajustes"
	 * está desligado no próprio desktop (`AJUSTES_ENABLED`).
	 */
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import AdminMenuIcon from '$lib/components/AdminMenuIcon.svelte';
	import type { User } from '$lib/types/entities';
	import { iniciaisDoNome } from '$lib/utils/inicioMobile';

	interface Props {
		open: boolean;
		usuario: User;
		onFechar: () => void;
	}

	let { open, usuario, onFechar }: Props = $props();

	const papel = $derived(usuario.is_admin ? 'Administrador' : usuario.username);
</script>

<FolhaInferior {open} titulo="Conta" {onFechar}>
	<div class="quem">
		<span class="avatar" aria-hidden="true">{iniciaisDoNome(usuario.name || usuario.username)}</span>
		<div class="dados">
			<p class="nome">{usuario.name || usuario.username}</p>
			<p class="papel">{papel}</p>
		</div>
	</div>
	<!-- Logout: rota Flask nativa, como no menu do desktop (recarrega a página). -->
	<a class="acao sair" href="/logout" data-sveltekit-reload>
		<AdminMenuIcon kind="sair" />
		<span>Sair</span>
	</a>
</FolhaInferior>

<style>
	.quem {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 8px 20px 16px;
	}
	.avatar {
		flex: none;
		width: 48px;
		height: 48px;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 24px;
		background: var(--ds-color-primary-700);
		color: var(--ds-color-neutral-0);
		font-size: 17px;
		font-weight: 600;
	}
	.dados {
		min-width: 0;
	}
	.nome {
		margin: 0;
		font-size: 17px;
		line-height: 22px;
		font-weight: 600;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.papel {
		margin: 2px 0 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.acao {
		display: flex;
		align-items: center;
		gap: 14px;
		min-height: 50px;
		margin: 0 8px;
		padding: 0 12px;
		border-top: 0.5px solid var(--fio-mobile);
		font-size: 17px;
		font-weight: 400;
		text-decoration: none;
	}
	.acao :global(svg) {
		width: 22px;
		height: 22px;
	}
	.sair {
		color: var(--ds-color-text-danger);
	}
	.acao:active {
		background: var(--ds-color-surface-muted);
	}
	.acao:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 12px;
	}
</style>
