<script lang="ts">
	/**
	 * Responsáveis de uma tarefa no app mobile: UM avatar de iniciais (círculo
	 * de 28, primary-100) e "+N" quando há mais gente (convenção do usuário).
	 * Com `comNome`, o nome do primeiro vai ao lado do avatar (linha
	 * "Responsável" do detalhe).
	 *
	 * Exemplo:
	 *   <TarefaResponsaveisResumo responsaveis={tarefa.assignees} />
	 *   <TarefaResponsaveisResumo responsaveis={detalhe.assignees} comNome />
	 */
	import type { TaskAssignee } from '$lib/types/tasks';
	import { resumoDosResponsaveis } from '$lib/utils/tarefaMobile';
	import { initialsFromName } from '$lib/utils/commentPresentation';

	interface Props {
		responsaveis: readonly TaskAssignee[];
		comNome?: boolean;
	}

	let { responsaveis, comNome = false }: Props = $props();

	const resumo = $derived(resumoDosResponsaveis(responsaveis));
	const nomes = $derived(responsaveis.map((r) => r.name).join(', '));
</script>

{#if resumo.primeiro}
	<span class="resumo" aria-label={comNome ? undefined : nomes} role={comNome ? undefined : 'img'}>
		<span class="avatar" aria-hidden="true">
			{resumo.primeiro.initials || initialsFromName(resumo.primeiro.name)}
		</span>
		{#if comNome}<span class="nome">{resumo.primeiro.name}</span>{/if}
		{#if resumo.extras > 0}
			<span class="extras" aria-hidden={comNome ? undefined : 'true'}>+{resumo.extras}</span>
		{/if}
	</span>
{/if}

<style>
	.resumo {
		min-width: 0;
		display: inline-flex;
		align-items: center;
		gap: 8px;
	}
	.avatar {
		flex: none;
		width: 28px;
		height: 28px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		border-radius: 14px;
		background: var(--ds-color-primary-100);
		color: var(--ds-color-primary-700);
		font-size: 12px;
		line-height: 1;
		font-weight: 700;
		letter-spacing: 0.02em;
	}
	.nome {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 17px;
		line-height: 22px;
		color: var(--ds-color-neutral-600);
	}
	.extras {
		flex: none;
		font-size: 15px;
		line-height: 20px;
		font-weight: 600;
		color: var(--ds-color-neutral-600);
	}
</style>
