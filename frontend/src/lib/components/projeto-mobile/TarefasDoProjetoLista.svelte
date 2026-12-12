<script lang="ts">
	/**
	 * Lista da aba Tarefas do projeto no celular (desenho 6B): cartão com as
	 * tarefas abertas (ícone de situação, descrição em até 2 linhas,
	 * "Em andamento · Alta" e o avatar do responsável) que termina com a linha
	 * "Nova tarefa +" (só para quem pode criar), e no fim o grupo recolhido
	 * "Concluídas N ›" com as finalizadas, que abre/fecha como o da aba Etapas.
	 *
	 * Sem abertas (ex.: filtro só Finalizada), "Nova tarefa +" vai num cartão
	 * próprio e as concluídas aparecem já abertas (não há o que esconder).
	 * Tarefa arquivada (com "Mostrar arquivadas") leva "· Arquivada" na legenda.
	 * Com `arquivar` (há finalizadas ainda não arquivadas), o título
	 * "Concluídas N" leva "Arquivar concluídas" à direita (`acaoDeArquivar`).
	 *
	 * Exemplo:
	 *   <TarefasDoProjetoLista abertas={grupos.abertas} concluidas={grupos.concluidas}
	 *     podeCriar onAbrirTarefa={abrir} onNovaTarefa={nova}
	 *     arquivar={{ consultando, onAcionar: arquivarConcluidas }} />
	 */
	import IconeSituacao from '$lib/components/mobile/IconeSituacao.svelte';
	import LinhaAcaoMobile from '$lib/components/mobile/LinhaAcaoMobile.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import TituloDoGrupo from '$lib/components/mobile/TituloDoGrupo.svelte';
	import TarefaResponsaveisResumo from '$lib/components/tarefa-mobile/TarefaResponsaveisResumo.svelte';
	import { linhaDeSituacao } from '$lib/utils/tarefaMobile';
	import { acaoDeArquivar, type EntradaDoArquivamento } from '$lib/utils/arquivarConcluidasMobile';
	import type { TaskCard } from '$lib/types/tasks';

	interface Props {
		abertas: readonly TaskCard[];
		concluidas: readonly TaskCard[];
		podeCriar: boolean;
		onAbrirTarefa: (id: number) => void;
		onNovaTarefa: () => void;
		/** "Arquivar concluídas" no título das Concluídas; ausente = sem a ação. */
		arquivar?: EntradaDoArquivamento;
	}

	let { abertas, concluidas, podeCriar, onAbrirTarefa, onNovaTarefa, arquivar }: Props = $props();

	let concluidasAbertas = $state(false);
	const uid = $props.id();

	const semAbertas = $derived(abertas.length === 0);
	const mostrarConcluidas = $derived(semAbertas || concluidasAbertas);
</script>

{#snippet linha(tarefa: TaskCard)}
	{@const meta = linhaDeSituacao(tarefa.status, tarefa.prioridade)}
	<LinhaLista rotulo={tarefa.descricao} chevron={false} onEscolher={() => onAbrirTarefa(tarefa.id)}>
		{#snippet icone()}<IconeSituacao tipo="tarefa" situacao={tarefa.status} />{/snippet}
		{#snippet detalhe()}
			{meta.situacao}{#if meta.prioridade}<span aria-hidden="true">{' · '}</span><span
					class:destaque={meta.prioridadeEmDestaque}
					><span class="sr-only">, prioridade </span>{meta.prioridade}</span
				>{/if}{#if tarefa.is_archived}<span aria-hidden="true">{' · '}</span><span class="sr-only">, </span
				>Arquivada{/if}
		{/snippet}
		{#snippet fim()}<TarefaResponsaveisResumo responsaveis={tarefa.assignees} />{/snippet}
	</LinhaLista>
{/snippet}

{#snippet novaTarefa()}
	<LinhaAcaoMobile rotulo="Nova tarefa" abreDialogo onAcionar={onNovaTarefa} />
{/snippet}

{#if !semAbertas || podeCriar}
	<div class="cartao">
		{#each abertas as tarefa (tarefa.id)}{@render linha(tarefa)}{/each}
		{#if podeCriar}{@render novaTarefa()}{/if}
	</div>
{/if}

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
			acao={arquivar ? acaoDeArquivar(arquivar) : undefined}
		/>
		{#if mostrarConcluidas}
			<div class="cartao" id={`${uid}-concluidas-lista`}>
				{#each concluidas as tarefa (tarefa.id)}{@render linha(tarefa)}{/each}
			</div>
		{/if}
	</section>
{/if}

<style>
	.cartao {
		display: flex;
		flex-direction: column;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	.grupo {
		margin-top: 24px;
	}
	/* Sem o cartão das abertas em cima, o grupo encosta no topo da lista. */
	.grupo:first-child {
		margin-top: 4px;
	}
	.destaque {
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
