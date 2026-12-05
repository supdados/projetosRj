<script lang="ts">
	/**
	 * Aba "Tarefas" do detalhe do projeto no app mobile: chips Abertas N /
	 * Concluídas N, "+ Nova tarefa" e um cartão com as tarefas (ícone de
	 * situação, descrição em até 2 linhas, "Em andamento · Alta" e o avatar do
	 * responsável). Tocar abre a tarefa (`onAbrirTarefa`).
	 *
	 * Dados: `GET /api/tarefas?project=<id>` (o hub em modo lista, que já traz
	 * as finalizadas não arquivadas e respeita o acesso do usuário). Abertas =
	 * tudo antes de Finalizada; Concluídas = Finalizada. A ordem é a do servidor.
	 * Reabre com o último payload (SWR) e revalida; `versao` mudou → recarrega.
	 *
	 * Sem margem externa: o container dá a margem lateral (20) e o espaço abaixo
	 * do controle segmentado.
	 *
	 * Exemplo:
	 *   <ProjetoTarefasAba projetoId={114} versao={versaoTarefas}
	 *     onAbrirTarefa={(id) => (tarefaAberta = id)} onNovaTarefa={() => (nova = true)}
	 *     onContagem={(abertas, total) => (totalTarefas = total)} />
	 */
	import { untrack } from 'svelte';
	import ChipEscolha from '$lib/components/mobile/ChipEscolha.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import IconeSituacao from '$lib/components/mobile/IconeSituacao.svelte';
	import TarefaResponsaveisResumo from '$lib/components/tarefa-mobile/TarefaResponsaveisResumo.svelte';
	import { fetchTarefas, peekTarefas } from '$lib/api/tasks';
	import { accessErrorMessage, MSG_PROJETO_INACESSIVEL } from '$lib/utils/accessErrorMessages';
	import { linhaDeSituacao, separarPorConclusao, tarefasDoProjeto } from '$lib/utils/tarefaMobile';
	import type { TaskCard } from '$lib/types/tasks';

	interface Props {
		projetoId: number;
		onAbrirTarefa: (id: number) => void;
		onNovaTarefa: () => void;
		/** Muda → recarrega a lista. */
		versao?: number;
		onContagem?: (abertas: number, total: number) => void;
	}

	let { projetoId, onAbrirTarefa, onNovaTarefa, versao = 0, onContagem }: Props = $props();

	let tarefas = $state<TaskCard[] | null>(null);
	let erro = $state<string | null>(null);
	let filtro = $state<'abertas' | 'concluidas'>('abertas');

	const grupos = $derived(separarPorConclusao(tarefas ?? []));
	const visiveis = $derived(filtro === 'abertas' ? grupos.abertas : grupos.concluidas);

	$effect(() => {
		const id = projetoId;
		void versao;
		const controle = new AbortController();
		untrack(() => void carregar(id, controle.signal));
		return () => controle.abort();
	});

	async function carregar(id: number, sinal: AbortSignal): Promise<void> {
		const consulta = { project: String(id) };
		const emCache = peekTarefas(consulta);
		if (emCache && tarefas === null) aplicar(tarefasDoProjeto(emCache, id));
		try {
			const dados = await fetchTarefas(consulta, sinal);
			if (!sinal.aborted) aplicar(tarefasDoProjeto(dados, id));
		} catch (falha) {
			if (sinal.aborted || tarefas !== null) return;
			erro = accessErrorMessage(falha, MSG_PROJETO_INACESSIVEL, 'Não foi possível carregar as tarefas.');
		}
	}

	function aplicar(lista: TaskCard[]): void {
		tarefas = lista;
		erro = null;
		const { abertas } = separarPorConclusao(lista);
		onContagem?.(abertas.length, lista.length);
	}

	function tentarDeNovo(): void {
		erro = null;
		void carregar(projetoId, new AbortController().signal);
	}
</script>

<section class="aba" aria-busy={tarefas === null && !erro}>
	<div class="topo">
		<div class="chips" role="radiogroup" aria-label="Tarefas">
			<ChipEscolha
				rotulo="Abertas"
				contagem={tarefas ? grupos.abertas.length : null}
				selecionado={filtro === 'abertas'}
				onEscolher={() => (filtro = 'abertas')}
			/>
			<ChipEscolha
				rotulo="Concluídas"
				contagem={tarefas ? grupos.concluidas.length : null}
				selecionado={filtro === 'concluidas'}
				onEscolher={() => (filtro = 'concluidas')}
			/>
		</div>
		<button type="button" class="nova" aria-haspopup="dialog" onclick={onNovaTarefa}>
			<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
				<path d="M10 3.5v13M3.5 10h13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
			</svg>
			Nova tarefa
		</button>
	</div>

	{#if erro}
		<div class="aviso" role="alert">
			<p>{erro}</p>
			<button type="button" class="tentar" onclick={tentarDeNovo}>Tentar de novo</button>
		</div>
	{:else if tarefas && visiveis.length === 0}
		<p class="vazio">
			{filtro === 'abertas' ? 'Nenhuma tarefa aberta.' : 'Nenhuma tarefa concluída.'}
		</p>
	{:else if tarefas}
		<div class="cartao">
			{#each visiveis as tarefa (tarefa.id)}
				{@const meta = linhaDeSituacao(tarefa.status, tarefa.prioridade)}
				<LinhaLista rotulo={tarefa.descricao} chevron={false} onEscolher={() => onAbrirTarefa(tarefa.id)}>
					{#snippet icone()}<IconeSituacao tipo="tarefa" situacao={tarefa.status} />{/snippet}
					{#snippet detalhe()}
						{meta.situacao}{#if meta.prioridade}<span aria-hidden="true">{' · '}</span><span
								class:destaque={meta.prioridadeEmDestaque}
								><span class="sr-only">, prioridade </span>{meta.prioridade}</span
							>{/if}
					{/snippet}
					{#snippet fim()}<TarefaResponsaveisResumo responsaveis={tarefa.assignees} />{/snippet}
				</LinhaLista>
			{/each}
		</div>
	{/if}
</section>

<style>
	.aba {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.topo {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 4px 8px;
		min-height: 44px;
	}
	.chips {
		display: flex;
		gap: 8px;
	}
	/* Chips de 15 como no desenho (o ChipEscolha padrão é 17): os dois e o
	   "+ Nova tarefa" cabem numa linha em 402pt. */
	.chips :global(.chip) {
		padding: 0 14px;
		font-size: 15px;
		line-height: 20px;
	}
	.nova {
		flex: none;
		min-height: 44px;
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--ds-color-primary-600);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
		font-weight: 600;
		white-space: nowrap;
	}
	.nova:active {
		opacity: 0.6;
	}
	.nova:focus-visible,
	.tentar:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
		border-radius: 8px;
	}
	.cartao {
		display: flex;
		flex-direction: column;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	.destaque {
		color: var(--ds-color-danger-600);
	}
	.vazio,
	.aviso p {
		margin: 8px 0 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.aviso {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 4px;
	}
	.tentar {
		min-height: 44px;
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--ds-color-primary-600);
		font: inherit;
		font-size: 17px;
		font-weight: 600;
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
