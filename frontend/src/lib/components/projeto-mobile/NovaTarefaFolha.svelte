<script lang="ts">
	/**
	 * "Nova tarefa" do app mobile, em folha de página: Cancelar | Nova tarefa |
	 * Adicionar, com o projeto embaixo do título. Campos: descrição;
	 * Responsáveis (lista real de quem pode ser atribuído no projeto, os mesmos
	 * candidatos do quick-add do desktop); Etapa (preenchida quando vem de uma
	 * etapa, senão "Nenhuma"); Situação ("Não iniciada"); PRIORIDADE e TIPO em
	 * chips de escolha única (tocar de novo desmarca: os dois são opcionais).
	 *
	 * Grava com `POST /api/tarefas` (`project`, `etapa`, `descricao`, `status`,
	 * `assignee_ids`, `prioridade`, `tipo_pedido`). A criação não recebe anexo
	 * (o endpoint é só JSON): anexo se põe depois, no detalhe. "Adicionar" só
	 * acende com descrição. Em sucesso: aviso "Tarefa adicionada",
	 * `onCriada(id)` e `onFechar()`. Recusa do servidor aparece no topo.
	 *
	 * `etapas`: só as que aceitam tarefa nova (o backend recusa etapa concluída).
	 *
	 * Exemplo:
	 *   <NovaTarefaFolha open={nova} projetoId={114} projetoTitulo="Sistema Conselho de Usuários"
	 *     etapaId={etapaDeOrigem} etapas={etapasAbertas}
	 *     onFechar={() => (nova = false)} onCriada={(id) => versaoTarefas++} />
	 */
	import type { EtapaDaNovaTarefa } from '$lib/utils/etapasMobile';
	import { untrack } from 'svelte';
	import FolhaPagina from '$lib/components/mobile/FolhaPagina.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import ChipEscolha from '$lib/components/mobile/ChipEscolha.svelte';
	import TarefaResponsaveisResumo from '$lib/components/tarefa-mobile/TarefaResponsaveisResumo.svelte';
	import TarefaFolhaSituacao from '$lib/components/tarefa-mobile/TarefaFolhaSituacao.svelte';
	import TarefaFolhaOpcoes from '$lib/components/tarefa-mobile/TarefaFolhaOpcoes.svelte';
	import TarefaFolhaResponsaveis from '$lib/components/tarefa-mobile/TarefaFolhaResponsaveis.svelte';
	import { ApiClientError } from '$lib/api/client';
	import { createTarefa, fetchHubResponsaveis } from '$lib/api/tasks';
	import { avisoMobile } from '$lib/stores/avisoMobile';
	import { loadAssigneeCandidates } from '$lib/utils/assigneeCandidates';
	import { STATUS_LABELS, type TaskStatus } from '$lib/utils/taskStatus';
	import {
		PRIORIDADES_DA_TAREFA,
		TIPOS_DA_TAREFA,
		alternarEscolha,
		type OpcaoDaFolha
	} from '$lib/utils/tarefaMobile';
	import type { TaskAssignee } from '$lib/types/tasks';

	interface Props {
		open: boolean;
		projetoId: number;
		projetoTitulo: string;
		/** Etapa de origem ("Adicionar tarefa à etapa"); `null` = Nenhuma. */
		etapaId?: number | null;
		/** Etapas que aceitam tarefa nova (sem concluídas e sem reuniões). */
		etapas: EtapaDaNovaTarefa[];
		onFechar: () => void;
		onCriada: (tarefaId: number) => void;
	}

	let { open, projetoId, projetoTitulo, etapaId = null, etapas, onFechar, onCriada }: Props =
		$props();

	const idDaFolha = $props.id();

	let descricao = $state('');
	let responsaveis = $state<TaskAssignee[]>([]);
	let etapa = $state<number | null>(null);
	let situacao = $state<TaskStatus>('nao_iniciada');
	let prioridade = $state<string | null>(null);
	let tipo = $state<string | null>(null);
	let folha = $state<'responsaveis' | 'etapa' | 'situacao' | null>(null);
	let enviando = $state(false);
	let erro = $state<string | null>(null);

	const podeConfirmar = $derived(descricao.trim() !== '');
	const opcoesDeEtapa = $derived<OpcaoDaFolha[]>([
		{ valor: null, rotulo: 'Nenhuma' },
		...etapas.map((e) => ({ valor: String(e.id), rotulo: e.titulo, numero: e.numero }))
	]);
	const tituloDaEtapa = $derived(etapas.find((e) => e.id === etapa)?.titulo ?? 'Nenhuma');

	// Cada abertura começa um formulário limpo, com a etapa de origem.
	$effect(() => {
		if (open) untrack(limpar);
	});

	function limpar(): void {
		descricao = '';
		responsaveis = [];
		etapa = etapaId;
		situacao = 'nao_iniciada';
		prioridade = null;
		tipo = null;
		folha = null;
		erro = null;
	}

	function candidatosDoProjeto(): Promise<TaskAssignee[]> {
		const projeto = String(projetoId);
		return loadAssigneeCandidates(`p${projeto}`, () =>
			fetchHubResponsaveis({ project: projeto }).then((r) => r.users)
		);
	}

	async function adicionar(): Promise<void> {
		enviando = true;
		erro = null;
		try {
			const { task } = await createTarefa({
				project: projetoId,
				etapa,
				descricao: descricao.trim(),
				status: situacao,
				assignee_ids: responsaveis.map((p) => p.id),
				prioridade,
				tipo_pedido: tipo
			});
			avisoMobile.mostrar({ texto: 'Tarefa adicionada' });
			onCriada(task.id);
			onFechar();
		} catch (falha) {
			erro = falha instanceof ApiClientError ? falha.message : 'Não foi possível adicionar a tarefa.';
		} finally {
			enviando = false;
		}
	}
</script>

<FolhaPagina
	{open}
	titulo="Nova tarefa"
	contexto={projetoTitulo}
	{podeConfirmar}
	{enviando}
	onCancelar={onFechar}
	onConfirmar={adicionar}
>
	{#if erro}<p class="erro" role="alert">{erro}</p>{/if}

	<textarea
		class="descricao"
		rows="3"
		placeholder="Descreva a tarefa"
		aria-label="Descrição da tarefa"
		bind:value={descricao}
	></textarea>

	<div class="cartao">
		<LinhaLista
			rotulo="Responsáveis"
			valor={responsaveis.length ? null : 'Adicionar'}
			tomValor="apagado"
			rotuloInteiro
			onEscolher={() => (folha = 'responsaveis')}
		>
			{#snippet fim()}<TarefaResponsaveisResumo {responsaveis} comNome />{/snippet}
		</LinhaLista>
		<LinhaLista
			rotulo="Etapa"
			valor={tituloDaEtapa}
			onEscolher={etapas.length ? () => (folha = 'etapa') : undefined}
		/>
		<LinhaLista rotulo="Situação" valor={STATUS_LABELS[situacao]} onEscolher={() => (folha = 'situacao')} />
	</div>

	<h3 class="secao" id={`${idDaFolha}-prioridade`}>Prioridade</h3>
	<div class="chips" role="radiogroup" aria-labelledby={`${idDaFolha}-prioridade`}>
		{#each PRIORIDADES_DA_TAREFA as opcao (opcao.valor)}
			<ChipEscolha
				rotulo={opcao.rotulo}
				selecionado={prioridade === opcao.valor}
				onEscolher={() => (prioridade = alternarEscolha(prioridade, opcao.valor))}
			/>
		{/each}
	</div>

	<h3 class="secao" id={`${idDaFolha}-tipo`}>Tipo</h3>
	<div class="chips" role="radiogroup" aria-labelledby={`${idDaFolha}-tipo`}>
		{#each TIPOS_DA_TAREFA as opcao (opcao.valor)}
			<ChipEscolha
				rotulo={opcao.rotulo}
				selecionado={tipo === opcao.valor}
				onEscolher={() => (tipo = alternarEscolha(tipo, opcao.valor))}
			/>
		{/each}
	</div>
</FolhaPagina>

<!-- Folhas por cima da folha de página (irmãs no DOM: a de cima recebe o Esc). -->
<TarefaFolhaResponsaveis
	open={open && folha === 'responsaveis'}
	selecionados={responsaveis}
	carregar={candidatosDoProjeto}
	onConfirmar={(lista) => {
		responsaveis = lista;
		folha = null;
	}}
	onFechar={() => (folha = null)}
/>
<TarefaFolhaOpcoes
	open={open && folha === 'etapa'}
	titulo="Etapa"
	opcoes={opcoesDeEtapa}
	valor={etapa === null ? null : String(etapa)}
	onEscolher={(valor) => {
		etapa = valor === null ? null : Number(valor);
		folha = null;
	}}
	onFechar={() => (folha = null)}
/>
<TarefaFolhaSituacao
	open={open && folha === 'situacao'}
	statusAtual={situacao}
	podeFinalizar
	onEscolher={(valor) => {
		situacao = valor;
		folha = null;
	}}
	onFechar={() => (folha = null)}
/>

<style>
	.erro {
		margin: 0 0 12px;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-danger-600);
	}
	.descricao {
		display: block;
		width: 100%;
		min-height: 96px;
		margin: 0;
		padding: 14px 16px;
		border: 0;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 20px;
		line-height: 26px;
		font-weight: 600;
		resize: none;
		outline: none;
	}
	.descricao::placeholder {
		color: var(--ds-color-neutral-400);
	}
	.descricao:focus-visible {
		box-shadow: 0 0 0 3px var(--ds-color-focus-ring);
	}
	.cartao {
		display: flex;
		flex-direction: column;
		margin-top: 12px;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	.secao {
		margin: 28px 4px 10px;
		font-size: 13px;
		line-height: 16px;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ds-color-neutral-600);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	/* Chips de 15 como no desenho (o ChipEscolha padrão é 17). */
	.chips :global(.chip) {
		padding: 0 16px;
		font-size: 15px;
		line-height: 20px;
	}
</style>
