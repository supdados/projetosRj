<script lang="ts">
	/**
	 * Tela 2 do Compartilhar no celular ("Gerenciar acesso"): as concessões
	 * diretas do projeto, como a tela 2 do modal do desktop. O filtro (fixo no
	 * topo da folha, na `CompartilharProjetoFolha`) procura por nome, usuário e
	 * sigla sem acento nem caixa (`filtrarConcessoes`); os revogados ficam
	 * recolhidos no fim ("2 revogados ›"). Cada linha traz iniciais, nome,
	 * "@usuário", "SIGLA · convidado por …" e "Papel · validade"; tocar abre a
	 * concessão (papel e ações), no lugar dos dois menus da linha do desktop.
	 *
	 * Exemplo:
	 *   <CompartilharAcessos {diretos} {carga} {erroDaCarga} filtro={termo} onAbrir={abrir} />
	 */
	import { iniciaisDoNome } from '$lib/utils/inicioMobile';
	import { plural } from '$lib/utils/colecaoCapa';
	import { convitePapelLabel, filtrarConcessoes } from '$lib/utils/projectMembers';
	import {
		contagemDeConcessoes,
		procedenciaDaConcessao,
		validadeDaConcessao
	} from '$lib/utils/compartilharMobile';
	import type { ProjectMemberDireto } from '$lib/types/projectMembers';

	interface Props {
		diretos: ProjectMemberDireto[];
		carga: 'carregando' | 'pronta' | 'falhou';
		erroDaCarga: string;
		filtro: string;
		onAbrir: (membro: ProjectMemberDireto) => void;
	}

	let { diretos, carga, erroDaCarga, filtro, onAbrir }: Props = $props();

	let revogadosAbertos = $state(false);

	const ativos = $derived(filtrarConcessoes(diretos, filtro, 'ativos'));
	const revogados = $derived(filtrarConcessoes(diretos, filtro, 'revogados'));
</script>

{#if carga === 'carregando'}
	<p class="estado" role="status">Carregando membros…</p>
{:else if carga === 'falhou'}
	<p class="estado erro" role="alert">{erroDaCarga}</p>
{:else if diretos.length === 0}
	<p class="estado">Nenhuma pessoa convidada até agora. Quem você convida entra na hora e aparece aqui.</p>
{:else}
	<p class="contagem">{contagemDeConcessoes(diretos.length)}</p>
	{#if ativos.length === 0}
		<p class="estado">
			{filtro.trim() ? `Nenhuma concessão encontrada para «${filtro.trim()}».` : 'Nenhuma concessão ativa.'}
		</p>
	{:else}
		<ul class="lista">
			{#each ativos as membro (membro.id)}
				<li>{@render linha(membro)}</li>
			{/each}
		</ul>
	{/if}

	{#if revogados.length > 0}
		<button
			type="button"
			class="recolher"
			aria-expanded={revogadosAbertos}
			aria-controls="compartilhar-revogados"
			onclick={() => (revogadosAbertos = !revogadosAbertos)}
		>
			{plural(revogados.length, 'revogado')}
			<svg class="seta" class:aberta={revogadosAbertos} viewBox="0 0 7 12" width="7" height="12" aria-hidden="true">
				<path d="M1 1l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
			</svg>
		</button>
		{#if revogadosAbertos}
			<ul id="compartilhar-revogados" class="lista">
				{#each revogados as membro (membro.id)}
					<li>{@render linha(membro)}</li>
				{/each}
			</ul>
		{/if}
	{/if}
{/if}

{#snippet linha(membro: ProjectMemberDireto)}
	<button type="button" class="concessao" class:revogada={membro.status === 'revogado'} onclick={() => onAbrir(membro)}>
		<span class="avatar" aria-hidden="true">{iniciaisDoNome(membro.user_name)}</span>
		<span class="textos">
			<span class="nome">{membro.user_name} <span class="usuario">@{membro.user_username}</span></span>
			<span class="detalhe">{procedenciaDaConcessao(membro)}</span>
			<span class="detalhe">{convitePapelLabel(membro.papel)} · {validadeDaConcessao(membro)}</span>
		</span>
		<svg class="chevron" viewBox="0 0 7 12" width="7" height="12" aria-hidden="true">
			<path d="M1 1l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
		</svg>
	</button>
{/snippet}

<style>
	.estado {
		margin: 0;
		padding: 24px 20px;
		text-align: center;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.erro {
		color: var(--ds-color-danger-600);
	}
	.contagem {
		margin: 4px 20px 2px;
		font-size: 13px;
		line-height: 18px;
		color: var(--ds-color-neutral-600);
		font-variant-numeric: tabular-nums;
	}
	.lista {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	/* Linha no desenho da `LinhaLista`: fio de 1 pixel físico recuado até o texto. */
	.lista li {
		position: relative;
	}
	.lista li::after {
		content: '';
		position: absolute;
		left: 64px;
		right: 0;
		bottom: 0;
		height: 1px;
		background: var(--fio-mobile);
		transform: scaleY(var(--fio-escala));
		transform-origin: bottom;
	}
	.lista li:last-child::after {
		display: none;
	}
	.concessao {
		width: 100%;
		min-height: 72px;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 20px;
		border: 0;
		background: transparent;
		color: var(--ds-color-neutral-900);
		font: inherit;
		text-align: left;
	}
	.concessao:active {
		background: var(--ds-color-neutral-50);
	}
	.revogada .avatar,
	.revogada .textos {
		opacity: 0.6;
	}
	.avatar {
		flex: none;
		width: 32px;
		height: 32px;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 16px;
		background: var(--ds-color-primary-100);
		color: var(--ds-color-primary-700);
		font-size: 13px;
		line-height: 1;
		font-weight: 700;
		letter-spacing: 0.02em;
	}
	.textos {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.nome {
		font-size: 17px;
		line-height: 22px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.usuario,
	.detalhe {
		color: var(--ds-color-neutral-600);
	}
	.detalhe {
		font-size: 15px;
		line-height: 20px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		font-variant-numeric: tabular-nums;
	}
	.chevron,
	.seta {
		flex: none;
		color: var(--ds-color-neutral-400);
	}
	.recolher {
		width: 100%;
		min-height: 50px;
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 0 20px;
		border: 0;
		background: transparent;
		color: var(--ds-color-neutral-600);
		font: inherit;
		font-size: 15px;
		box-shadow: inset 0 var(--fio-largura) 0 var(--fio-mobile);
	}
	.seta {
		transition: transform 0.2s ease;
	}
	.seta.aberta {
		transform: rotate(90deg);
	}
	.concessao:focus-visible,
	.recolher:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 12px;
	}
	@media (prefers-reduced-motion: reduce) {
		.seta {
			transition: none;
		}
	}
</style>
