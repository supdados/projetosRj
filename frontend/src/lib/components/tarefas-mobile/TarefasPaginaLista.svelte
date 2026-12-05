<script lang="ts">
	/**
	 * Lista da página Tarefas no celular (desenho 10A): um grupo por situação
	 * (Para validação, Para ajustes, Em andamento, Não iniciada — grupo vazio
	 * não aparece), cada um com o título e a contagem e um cartão com as
	 * tarefas; no fim, as finalizadas no grupo recolhido "Concluídas N ›", como
	 * na aba Tarefas do projeto. Sem abertas (ex.: filtro só Finalizada), as
	 * concluídas já aparecem abertas.
	 *
	 * Linha = a da aba do projeto (ícone de situação, descrição em até 2
	 * linhas, avatar + "+N"), mas o detalhe leva o PROJETO: "Painel EEGD · Alta"
	 * (o projeto corta com reticências; a prioridade fica sempre à vista e vai
	 * em vermelho quando é Alta ou Urgente). Arquivada ganha "· Arquivada".
	 *
	 * Exemplo:
	 *   <TarefasPaginaLista grupos={agrupadas.grupos} concluidas={agrupadas.concluidas}
	 *     onAbrirTarefa={(t) => abrir(t)} />
	 */
	import IconeSituacao from '$lib/components/mobile/IconeSituacao.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import TituloDoGrupo from '$lib/components/mobile/TituloDoGrupo.svelte';
	import TarefaResponsaveisResumo from '$lib/components/tarefa-mobile/TarefaResponsaveisResumo.svelte';
	import { prioridadeLabel } from '$lib/utils/taskLabels';
	import { prioridadeEmDestaque } from '$lib/utils/tarefaMobile';
	import type { GrupoDeSituacao, TarefaDaPagina } from '$lib/utils/tarefasPaginaMobile';

	interface Props {
		grupos: readonly GrupoDeSituacao<TarefaDaPagina>[];
		concluidas: readonly TarefaDaPagina[];
		onAbrirTarefa: (tarefa: TarefaDaPagina) => void;
	}

	let { grupos, concluidas, onAbrirTarefa }: Props = $props();

	let concluidasAbertas = $state(false);
	const uid = $props.id();

	const semAbertas = $derived(grupos.length === 0);
	const mostrarConcluidas = $derived(semAbertas || concluidasAbertas);
</script>

{#snippet linha(tarefa: TarefaDaPagina)}
	{@const prioridade = prioridadeLabel(tarefa.prioridade ?? null)}
	<LinhaLista rotulo={tarefa.descricao} chevron={false} onEscolher={() => onAbrirTarefa(tarefa)}>
		{#snippet icone()}<IconeSituacao tipo="tarefa" situacao={tarefa.status} />{/snippet}
		{#snippet detalhe()}
			<span class="det">
				<span class="projeto"><span class="sr-only">Projeto </span>{tarefa.projeto_titulo}</span>
				{#if prioridade}<span class="resto"
						><span aria-hidden="true">{' · '}</span><span
							class:perigo={prioridadeEmDestaque(tarefa.prioridade)}
							><span class="sr-only">, prioridade </span>{prioridade}</span
						></span
					>{/if}{#if tarefa.is_archived}<span class="resto"
						><span aria-hidden="true">{' · '}</span><span class="sr-only">, </span>Arquivada</span
					>{/if}
			</span>
		{/snippet}
		{#snippet fim()}<TarefaResponsaveisResumo responsaveis={tarefa.assignees} />{/snippet}
	</LinhaLista>
{/snippet}

{#each grupos as grupo (grupo.situacao)}
	<section class="grupo" aria-labelledby={`${uid}-${grupo.situacao}`}>
		<TituloDoGrupo id={`${uid}-${grupo.situacao}`} rotulo={grupo.rotulo} contagem={grupo.tarefas.length} />
		<div class="cartao">
			{#each grupo.tarefas as tarefa (tarefa.id)}{@render linha(tarefa)}{/each}
		</div>
	</section>
{/each}

{#if concluidas.length > 0}
	<section class="grupo" aria-labelledby={`${uid}-concluidas`}>
		<TituloDoGrupo
			id={`${uid}-concluidas`}
			rotulo="Concluídas"
			contagem={concluidas.length}
			recolher={semAbertas
				? undefined
				: {
						aberto: concluidasAbertas,
						controla: `${uid}-concluidas-lista`,
						onAlternar: () => (concluidasAbertas = !concluidasAbertas)
					}}
		/>
		{#if mostrarConcluidas}
			<div class="cartao" id={`${uid}-concluidas-lista`}>
				{#each concluidas as tarefa (tarefa.id)}{@render linha(tarefa)}{/each}
			</div>
		{/if}
	</section>
{/if}

<style>
	.grupo + .grupo {
		margin-top: 24px;
	}
	.cartao {
		display: flex;
		flex-direction: column;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	/* Detalhe numa linha só: o projeto corta, a prioridade fica sempre visível. */
	.det {
		display: flex;
		min-width: 0;
		white-space: nowrap;
	}
	.projeto {
		flex: 0 1 auto;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.resto {
		flex: none;
		white-space: pre;
	}
	.perigo {
		color: var(--ds-color-danger-600);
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
