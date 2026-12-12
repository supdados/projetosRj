<script lang="ts">
	/**
	 * Lista da página Tarefas no celular, em dois agrupamentos (`lista.modo`):
	 *
	 * - POR SITUAÇÃO (padrão, desenho 10A): um grupo por situação (Para
	 *   validação, Para ajustes, Em andamento, Não iniciada — grupo vazio não
	 *   aparece), cada um com o título e a contagem e um cartão com as tarefas;
	 *   a linha leva o PROJETO: "Painel EEGD · Alta".
	 * - POR PROJETO (proposta B-1): um grupo por projeto, o com mais abertas
	 *   primeiro. O cabeçalho (nome 20 bold + selo, sigla da área 15 cinza
	 *   embaixo, chevron) é um link para o projeto; o cartão traz TODAS as
	 *   abertas dele, e a linha leva a SITUAÇÃO: "Para ajustes · Média".
	 *
	 * Nos dois, as finalizadas vão no grupo recolhido "Concluídas N ›" no fim
	 * (linha com o projeto), como na aba Tarefas do projeto. Sem abertas (ex.:
	 * filtro só Finalizada), as concluídas já aparecem abertas.
	 *
	 * Linha = a da aba do projeto (ícone de situação, descrição em até 2
	 * linhas, avatar + "+N"); no detalhe, o 1º item corta com reticências e a
	 * prioridade fica sempre à vista (vermelha quando Alta ou Urgente).
	 * Arquivada ganha "· Arquivada".
	 *
	 * Com `arquivar` (há finalizadas ainda não arquivadas), o título
	 * "Concluídas N" leva "Arquivar concluídas" à direita (`acaoDeArquivar`).
	 *
	 * Exemplo:
	 *   <TarefasPaginaLista lista={agruparTarefasDaPagina(filtradas, 'projeto')}
	 *     onAbrirTarefa={(t) => abrir(t)} arquivar={{ consultando, onAcionar: arquivarConcluidas }} />
	 */
	import { base } from '$app/paths';
	import IconeSituacao from '$lib/components/mobile/IconeSituacao.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import TituloDoGrupo from '$lib/components/mobile/TituloDoGrupo.svelte';
	import TarefaResponsaveisResumo from '$lib/components/tarefa-mobile/TarefaResponsaveisResumo.svelte';
	import { plural } from '$lib/utils/colecaoCapa';
	import { prioridadeLabel } from '$lib/utils/taskLabels';
	import { normalizeStatus, STATUS_LABELS } from '$lib/utils/taskStatus';
	import { prioridadeEmDestaque } from '$lib/utils/tarefaMobile';
	import { acaoDeArquivar, type EntradaDoArquivamento } from '$lib/utils/arquivarConcluidasMobile';
	import type { ListaAgrupada } from '$lib/utils/agrupamentoTarefasPagina';
	import type { TarefaDaPagina } from '$lib/utils/tarefasPaginaMobile';

	interface Props {
		lista: ListaAgrupada<TarefaDaPagina>;
		onAbrirTarefa: (tarefa: TarefaDaPagina) => void;
		/** "Arquivar concluídas" no título das Concluídas; ausente = sem a ação. */
		arquivar?: EntradaDoArquivamento;
	}

	let { lista, onAbrirTarefa, arquivar }: Props = $props();

	let concluidasAbertas = $state(false);
	const uid = $props.id();

	const concluidas = $derived(lista.concluidas);
	const semAbertas = $derived(lista.grupos.length === 0);
	const mostrarConcluidas = $derived(semAbertas || concluidasAbertas);
</script>

<!-- `comSituacao`: no grupo de projeto o projeto já está no cabeçalho, a linha leva a situação. -->
{#snippet linha(tarefa: TarefaDaPagina, comSituacao: boolean)}
	{@const prioridade = prioridadeLabel(tarefa.prioridade ?? null)}
	<LinhaLista rotulo={tarefa.descricao} chevron={false} onEscolher={() => onAbrirTarefa(tarefa)}>
		{#snippet icone()}<IconeSituacao tipo="tarefa" situacao={tarefa.status} />{/snippet}
		{#snippet detalhe()}
			<span class="det">
				{#if comSituacao}
					<span class="primeiro"
						><span class="sr-only">Situação </span>{STATUS_LABELS[normalizeStatus(tarefa.status)]}</span
					>
				{:else}
					<span class="primeiro"><span class="sr-only">Projeto </span>{tarefa.projeto_titulo}</span>
				{/if}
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

{#if lista.modo === 'situacao'}
	{#each lista.grupos as grupo (grupo.situacao)}
		<section class="grupo" aria-labelledby={`${uid}-${grupo.situacao}`}>
			<TituloDoGrupo id={`${uid}-${grupo.situacao}`} rotulo={grupo.rotulo} contagem={grupo.tarefas.length} />
			<div class="cartao">
				{#each grupo.tarefas as tarefa (tarefa.id)}{@render linha(tarefa, false)}{/each}
			</div>
		</section>
	{/each}
{:else}
	{#each lista.grupos as grupo (grupo.projetoId)}
		<section class="grupo" aria-labelledby={`${uid}-p${grupo.projetoId}`}>
			<h2 class="cab-projeto" id={`${uid}-p${grupo.projetoId}`}>
				<a href={`${base}/projetos/${grupo.projetoId}`}>
					<span class="cab-textos">
						<span class="cab-nome">
							<span class="cab-titulo">{grupo.titulo}</span>
							<span class="selo" aria-hidden="true">{grupo.tarefas.length}</span>
							<span class="sr-only">, {plural(grupo.tarefas.length, 'tarefa aberta', 'tarefas abertas')}</span>
						</span>
						{#if grupo.sigla}<span class="cab-area"><span class="sr-only">, área </span>{grupo.sigla}</span>{/if}
					</span>
					<svg class="cab-seta" viewBox="0 0 8 14" width="8" height="14" aria-hidden="true">
						<path d="M1.5 1.5 6.5 7l-5 5.5" />
					</svg>
				</a>
			</h2>
			<div class="cartao">
				{#each grupo.tarefas as tarefa (tarefa.id)}{@render linha(tarefa, true)}{/each}
			</div>
		</section>
	{/each}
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
				{#each concluidas as tarefa (tarefa.id)}{@render linha(tarefa, false)}{/each}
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
	/* Cabeçalho do grupo de projeto (B-1): link com nome + selo, área embaixo e chevron. */
	.cab-projeto {
		margin: 0 0 8px;
		font: inherit;
	}
	.cab-projeto a {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 44px;
		color: inherit;
		text-decoration: none;
	}
	.cab-textos {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
	}
	.cab-nome {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 20px;
		line-height: 24px;
		font-weight: 700;
	}
	.cab-titulo {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.selo {
		flex: none;
		min-width: 22px;
		height: 22px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 0 7px;
		border-radius: 7px;
		background: var(--campo-mobile);
		color: var(--ds-color-neutral-600);
		font-size: 15px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.cab-area {
		font-size: 15px;
		line-height: 20px;
		font-weight: 400;
		color: var(--ds-color-neutral-600);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.cab-seta {
		flex: none;
		color: var(--ds-color-neutral-400);
	}
	.cab-seta path {
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.cab-projeto a:active {
		opacity: 0.6;
	}
	.cab-projeto a:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
		border-radius: 8px;
	}
	/* Detalhe numa linha só: o 1º item corta, a prioridade fica sempre visível. */
	.det {
		display: flex;
		min-width: 0;
		white-space: nowrap;
	}
	.primeiro {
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
