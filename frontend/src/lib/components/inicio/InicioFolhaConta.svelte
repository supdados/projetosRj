<script lang="ts">
	/**
	 * Folha da conta (avatar do topo do Início mobile). Mostra o que o menu de
	 * conta do desktop (`AppTopnav`) mostra no cabeçalho — nome e, embaixo,
	 * "Administrador" ou o login —, a linha "Novidades" (o botão Novidades do
	 * topnav, que no celular mora aqui), "Ajustes" (sem o vínculo gov.br, ver
	 * `conta-mobile/AjustesMobile`), "Administração" para admin (página-índice) e
	 * a ação "Sair" (rota Flask `/logout`, fora da SPA). O CSV fica só no desktop.
	 *
	 * "Novidades" segue o botão do desktop: só aparece com novidade ativa que
	 * tenha conteúdo, reabre a mais recente e leva o ponto laranja enquanto
	 * houver alguma não vista. A folha fecha ANTES de o modal abrir
	 * (`aoSumir`): os dois juntos disputariam o foco e a trava da rolagem.
	 */
	import { base } from '$app/paths';
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import AdminMenuIcon from '$lib/components/AdminMenuIcon.svelte';
	import IconeNovidades from '$lib/components/novidades/IconeNovidades.svelte';
	import { temConteudoNovidade } from '$lib/novidades/conteudo';
	import { novidadeDoBotao, temNovidadeNaoVista } from '$lib/novidades/selecao';
	import { novidades } from '$lib/stores/novidades';
	import type { User } from '$lib/types/entities';
	import { iniciaisDoNome } from '$lib/utils/inicioMobile';

	interface Props {
		open: boolean;
		usuario: User;
		onFechar: () => void;
	}

	let { open, usuario, onFechar }: Props = $props();

	const papel = $derived(usuario.is_admin ? 'Administrador' : usuario.username);
	const slugDasNovidades = $derived(novidadeDoBotao($novidades.itens, temConteudoNovidade));
	const naoVista = $derived(temNovidadeNaoVista($novidades.itens, temConteudoNovidade));

	/** Novidade pedida na folha; abre quando a folha terminar de sair. */
	let novidadePedida: string | null = null;

	function pedirNovidades(): void {
		novidadePedida = slugDasNovidades;
		onFechar();
	}

	function abrirNovidadePedida(): void {
		const slug = novidadePedida;
		novidadePedida = null;
		if (slug) novidades.abrir(slug);
	}
</script>

<FolhaInferior {open} titulo="Conta" {onFechar} aoSumir={abrirNovidadePedida}>
	<div class="quem">
		<span class="avatar" aria-hidden="true">{iniciaisDoNome(usuario.name || usuario.username)}</span>
		<div class="dados">
			<p class="nome">{usuario.name || usuario.username}</p>
			<p class="papel">{papel}</p>
		</div>
	</div>
	{#if slugDasNovidades}
		<button type="button" class="acao" aria-haspopup="dialog" onclick={pedirNovidades}>
			<span class="icone"><IconeNovidades ponto={naoVista} /></span>
			<span>Novidades</span>
			{#if naoVista}<span class="sr-only"> (há novidade não vista)</span>{/if}
		</button>
	{/if}
	<a class="acao" href={`${base}/conta/ajustes`}>
		<span class="icone"><AdminMenuIcon kind="usuarios" /></span>
		<span>Ajustes</span>
	</a>
	{#if usuario.is_admin}
		<a class="acao" href={`${base}/administracao`}>
			<span class="icone chave">
				<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
					<path
						d="M11.6 10.7H20.1L21.6 12.2V13.3H20.2V17H18.4V13.3H17V16H15.2V13.3H11.6Z"
						opacity=".48"
					/>
					<path
						fill-rule="evenodd"
						d="M7.6 7.4A4.6 4.6 0 1 1 7.6 16.6A4.6 4.6 0 1 1 7.6 7.4ZM7.6 10.1A1.9 1.9 0 1 0 7.6 13.9A1.9 1.9 0 1 0 7.6 10.1Z"
					/>
				</svg>
			</span>
			<span>Administração</span>
		</a>
	{/if}
	<!-- Logout: rota Flask nativa, como no menu do desktop (recarrega a página). -->
	<a class="acao sair" href="/logout" data-sveltekit-reload>
		<span class="icone"><AdminMenuIcon kind="sair" /></span>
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
		width: calc(100% - 16px);
		min-height: 50px;
		margin: 0 8px;
		padding: 0 12px;
		border: 0;
		box-shadow: inset 0 var(--fio-largura) 0 var(--fio-mobile);
		background: transparent;
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 17px;
		font-weight: 400;
		text-align: left;
		text-decoration: none;
	}
	/* Coluna de ícone de 22 em todas as linhas: o ícone de "Sair" vem numa caixa de
	   16 (menu do desktop) e desalinharia os textos. */
	.icone {
		flex: none;
		width: 22px;
		height: 22px;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.icone :global(span),
	.icone :global(svg) {
		width: 22px;
		height: 22px;
	}
	.chave {
		color: var(--ds-color-text-muted);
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
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}
</style>
