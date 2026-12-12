<script lang="ts">
	/**
	 * Seção "Tarefas N" do detalhe da etapa no celular: as tarefas ligadas à
	 * etapa (`GET /api/projetos/<id>/tarefas-etapa?etapa_id=`, as não
	 * arquivadas) e a linha "Adicionar tarefa à etapa +", que abre a Nova tarefa
	 * já com a etapa. Tocar numa tarefa abre o detalhe dela.
	 *
	 * Com finalizadas na lista, o título leva "Arquivar concluídas" à direita:
	 * o fluxo do botão do drawer "Tarefas da etapa" do desktop
	 * (`ArquivarConcluidasMobile`, escopo = projeto + as finalizadas da etapa),
	 * para quem vê a etapa; o servidor só arquiva as do autor ou de um admin.
	 *
	 * Recarrega quando `versao` muda (tarefa criada ou alterada) e depois do lote.
	 */
	import IconeSituacao from '$lib/components/mobile/IconeSituacao.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import AcaoDoTitulo from '$lib/components/mobile/AcaoDoTitulo.svelte';
	import ArquivarConcluidasMobile from '$lib/components/tarefas-mobile/ArquivarConcluidasMobile.svelte';
	import {
		acaoDeArquivar,
		escopoDoProjeto,
		idsParaArquivar
	} from '$lib/utils/arquivarConcluidasMobile';
	import { fetchEtapaTasks } from '$lib/api/projectDetail';
	import { STATUS_LABELS, normalizeStatus } from '$lib/utils/taskStatus';
	import { prioridadeLabel } from '$lib/utils/taskLabels';
	import { mensagemDoErro, semSessao } from '$lib/utils/erroMobile';
	import type { EtapaTask } from '$lib/types/projectDetail';

	interface Props {
		projetoId: number;
		etapaId: number;
		/** Contagem do detalhe do projeto, mostrada até a lista chegar. */
		totalConhecido: number;
		podeAdicionar: boolean;
		versao: number;
		onAbrirTarefa: (tarefaId: number) => void;
		onAdicionar: () => void;
	}

	let { projetoId, etapaId, totalConhecido, podeAdicionar, versao, onAbrirTarefa, onAdicionar }: Props =
		$props();

	let tarefas = $state<EtapaTask[] | null>(null);
	let erro = $state<string | null>(null);
	let recarga = $state(0);
	let arquivamento = $state<ReturnType<typeof ArquivarConcluidasMobile>>();
	let consultandoArquivamento = $state(false);
	const tituloId = $props.id();

	$effect(() => {
		void versao;
		void recarga;
		const controle = new AbortController();
		erro = null;
		fetchEtapaTasks(projetoId, etapaId, controle.signal)
			.then((resposta) => (tarefas = resposta.tasks))
			.catch((falha: unknown) => {
				if (controle.signal.aborted || semSessao(falha)) return;
				erro = mensagemDoErro(falha, 'Não foi possível carregar as tarefas da etapa.');
			});
		return () => controle.abort();
	});

	const total = $derived(tarefas?.length ?? totalConhecido);
	const arquivaveis = $derived(idsParaArquivar(tarefas ?? []));
	const acaoArquivar = $derived(
		acaoDeArquivar({ consultando: consultandoArquivamento, onAcionar: arquivarConcluidas })
	);

	function arquivarConcluidas(): void {
		void arquivamento?.abrir(escopoDoProjeto(projetoId, arquivaveis));
	}

	function prioridadeEmVermelho(prioridade: string | null): boolean {
		return prioridade === 'alta' || prioridade === 'urgente';
	}
</script>

<section class="secao" aria-labelledby={tituloId}>
	<div class="cabecalho">
		<h2 class="titulo" id={tituloId}>Tarefas <span class="numero">{total}</span></h2>
		{#if arquivaveis.length > 0}
			<AcaoDoTitulo
				rotulo={acaoArquivar.rotulo}
				desativada={acaoArquivar.desativada}
				abreDialogo
				onAcionar={acaoArquivar.aoTocar}
			/>
		{/if}
	</div>
	{#if erro}<p class="erro" role="alert">{erro}</p>{/if}
	{#if (tarefas && tarefas.length > 0) || podeAdicionar}
		<div class="cartao">
			{#each tarefas ?? [] as tarefa (tarefa.id)}
				{@const prioridade = prioridadeLabel(tarefa.prioridade)}
				<LinhaLista rotulo={tarefa.descricao} onEscolher={() => onAbrirTarefa(tarefa.id)}>
					{#snippet icone()}<IconeSituacao tipo="tarefa" situacao={tarefa.status} />{/snippet}
					{#snippet detalhe()}
						{STATUS_LABELS[normalizeStatus(tarefa.status)]}{#if prioridade}{' · '}<span
								class:perigo={prioridadeEmVermelho(tarefa.prioridade)}>{prioridade}</span
							>{/if}
					{/snippet}
				</LinhaLista>
			{/each}
			{#if podeAdicionar}
				<button type="button" class="acao" aria-haspopup="dialog" onclick={onAdicionar}>
					Adicionar tarefa à etapa
					<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M10 3.5v13M3.5 10h13" /></svg>
				</button>
			{/if}
		</div>
	{:else if tarefas}
		<p class="vazio">Nenhuma tarefa ainda.</p>
	{/if}
</section>

<ArquivarConcluidasMobile
	bind:this={arquivamento}
	bind:consultando={consultandoArquivamento}
	origem="etapa"
	onArquivadas={() => (recarga += 1)}
/>

<style>
	.secao {
		margin-top: 24px;
	}
	/* Título + "Arquivar concluídas" na mesma linha (a margem de baixo é da linha). */
	.cabecalho {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		margin-bottom: 8px;
	}
	.titulo {
		margin: 0;
		font-size: 20px;
		line-height: 24px;
		font-weight: 700;
	}
	.numero {
		color: var(--ds-color-neutral-400);
	}
	.cartao {
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	.acao {
		width: 100%;
		min-height: 50px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 10px 16px;
		border: 0;
		background: transparent;
		color: var(--ds-color-primary-600);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
		text-align: left;
	}
	.acao:active {
		background: var(--ds-color-neutral-50);
	}
	.acao path {
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
	}
	.acao:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 12px;
	}
	.perigo {
		color: var(--ds-color-danger-600);
	}
	.erro,
	.vazio {
		margin: 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.erro {
		margin-bottom: 8px;
		color: var(--ds-color-danger-600);
	}
</style>
