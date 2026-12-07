<script lang="ts">
	/**
	 * Tela 3 do Compartilhar no celular: UMA concessão, aberta pela lista de
	 * "Gerenciar acesso". Reúne o que no desktop são os dois menus da linha: o
	 * papel (Editor | Leitor, escolha única; revogado não troca de papel) e as
	 * ações que o status permite (`acoesDaConcessao`: Revogar acesso, em
	 * vermelho; Renovar por 30 dias; Reativar convite). Quem executa é a folha
	 * (`CompartilharProjetoFolha`); `ocupada` trava tudo com o pedido no ar.
	 *
	 * Exemplo:
	 *   <CompartilharConcessao {membro} ocupada={false} onPapel={trocarPapel} onAcao={executar} />
	 */
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import { iniciaisDoNome } from '$lib/utils/inicioMobile';
	import { CONVITE_PAPEL_OPTIONS, convitePapelLabel } from '$lib/utils/projectMembers';
	import {
		ROTULOS_DAS_ACOES_DA_CONCESSAO,
		acoesDaConcessao,
		procedenciaDaConcessao,
		validadeDaConcessao,
		type AcaoDaConcessao
	} from '$lib/utils/compartilharMobile';
	import type { ConvitePapel, ProjectMemberDireto } from '$lib/types/projectMembers';

	interface Props {
		membro: ProjectMemberDireto;
		ocupada: boolean;
		onPapel: (papel: ConvitePapel) => void;
		onAcao: (acao: AcaoDaConcessao) => void;
	}

	let { membro, ocupada, onPapel, onAcao }: Props = $props();

	const revogado = $derived(membro.status === 'revogado');
	// Revogado não tem a escolha de papel: o papel vai junto da validade.
	const validade = $derived(
		revogado
			? `${convitePapelLabel(membro.papel)} · ${validadeDaConcessao(membro)}`
			: validadeDaConcessao(membro)
	);
</script>

<div class="pessoa">
	<span class="avatar" aria-hidden="true">{iniciaisDoNome(membro.user_name)}</span>
	<span class="textos">
		<span class="usuario">@{membro.user_username}</span>
		<span class="detalhe">{procedenciaDaConcessao(membro)}</span>
		<span class="detalhe">{validade}</span>
	</span>
</div>

{#if !revogado}
	<h3 class="secao">Papel</h3>
	<div class="grupo" role="radiogroup" aria-label="Papel de {membro.user_name}">
		{#each CONVITE_PAPEL_OPTIONS as opcao (opcao.value)}
			<LinhaLista
				rotulo={opcao.label}
				marcada={membro.papel === opcao.value}
				desativada={ocupada}
				onEscolher={() => onPapel(opcao.value)}
			/>
		{/each}
	</div>
{/if}

<div class="grupo acoes" aria-label="Ações do convite de {membro.user_name}" role="group">
	{#each acoesDaConcessao(membro) as acao (acao)}
		{#if acao === 'revogar'}
			<!-- Revogar é sempre a última: o embrulho não come o fio de ninguém. -->
			<div class="perigo">
				<LinhaLista
					rotulo={ROTULOS_DAS_ACOES_DA_CONCESSAO.revogar}
					chevron={false}
					desativada={ocupada}
					onEscolher={() => onAcao('revogar')}
				/>
			</div>
		{:else}
			<LinhaLista
				rotulo={ROTULOS_DAS_ACOES_DA_CONCESSAO[acao]}
				chevron={false}
				desativada={ocupada}
				onEscolher={() => onAcao(acao)}
			/>
		{/if}
	{/each}
</div>

<style>
	.pessoa {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 4px 20px 12px;
	}
	.avatar {
		flex: none;
		width: 40px;
		height: 40px;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 20px;
		background: var(--ds-color-primary-100);
		color: var(--ds-color-primary-700);
		font-size: 15px;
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
	.usuario {
		font-size: 17px;
		line-height: 22px;
	}
	.detalhe {
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
		font-variant-numeric: tabular-nums;
	}
	.secao {
		margin: 12px 20px 4px;
		font-size: 13px;
		line-height: 18px;
		font-weight: 400;
		letter-spacing: 0.02em;
		text-transform: uppercase;
		color: var(--ds-color-neutral-600);
	}
	.grupo {
		box-shadow: inset 0 var(--fio-largura) 0 var(--fio-mobile);
	}
	.acoes {
		margin-top: 20px;
		padding-bottom: 8px;
	}
	/* `display: contents`: a linha segue filha "visual" do grupo e só ela pinta
	   o texto de vermelho. */
	.perigo {
		display: contents;
	}
	.perigo :global(.linha:not(:disabled)) {
		color: var(--ds-color-danger-600);
	}
</style>
