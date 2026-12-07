<script lang="ts">
	/**
	 * Responsáveis de uma tarefa no app mobile: UM avatar de iniciais (círculo
	 * de 28, primary-100) e "+N" quando há mais gente (convenção do usuário).
	 * Com `comNome`, o nome do primeiro vai ao lado do avatar (linha
	 * "Responsável" da Nova tarefa).
	 *
	 * Com `pilha` (célula "Responsáveis" da grade do detalhe, meia largura
	 * desde o ajuste de 07/12/2026): SÓ os avatares, até 3 de 24 empilhados e
	 * "+N" para o resto; os nomes não aparecem, mas TODOS formam o nome
	 * acessível ("Flora Chang, Jose Hudson, Junior").
	 *
	 * Exemplo:
	 *   <TarefaResponsaveisResumo responsaveis={tarefa.assignees} />
	 *   <TarefaResponsaveisResumo responsaveis={responsaveis} comNome />
	 *   <TarefaResponsaveisResumo responsaveis={detalhe.assignees} pilha />
	 */
	import type { TaskAssignee } from '$lib/types/tasks';
	import { resumoDosResponsaveis } from '$lib/utils/tarefaMobile';
	import { responsaveisDaGrade } from '$lib/utils/topoDoDetalheMobile';
	import { initialsFromName } from '$lib/utils/commentPresentation';

	interface Props {
		responsaveis: readonly TaskAssignee[];
		comNome?: boolean;
		pilha?: boolean;
	}

	let { responsaveis, comNome = false, pilha = false }: Props = $props();

	const resumo = $derived(resumoDosResponsaveis(responsaveis));
	const grade = $derived(responsaveisDaGrade(responsaveis));
	const nomes = $derived(responsaveis.map((r) => r.name).join(', '));

	function iniciais(pessoa: TaskAssignee): string {
		return pessoa.initials || initialsFromName(pessoa.name);
	}
</script>

{#if pilha && grade.avatares.length > 0}
	<span class="resumo em-pilha" role="img" aria-label={grade.nomes}>
		<span class="empilhados" aria-hidden="true">
			{#each grade.avatares as pessoa, indice (pessoa.id)}
				<span class="avatar a24" style:z-index={grade.avatares.length - indice}>{iniciais(pessoa)}</span>
			{/each}
		</span>
		{#if grade.extras > 0}<span class="extras" aria-hidden="true">+{grade.extras}</span>{/if}
	</span>
{:else if !pilha && resumo.primeiro}
	<span class="resumo" aria-label={comNome ? undefined : nomes} role={comNome ? undefined : 'img'}>
		<span class="avatar" aria-hidden="true">{iniciais(resumo.primeiro)}</span>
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
	.em-pilha {
		gap: 6px;
	}
	.empilhados {
		flex: none;
		display: inline-flex;
	}
	/* Anel branco separa os avatares sobrepostos (o fundo é o cartão). */
	.avatar.a24 {
		position: relative;
		width: 24px;
		height: 24px;
		border-radius: 12px;
		font-size: 10px;
		box-shadow: 0 0 0 2px var(--ds-color-neutral-0);
	}
	.avatar.a24 + .avatar.a24 {
		margin-left: -3px;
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
