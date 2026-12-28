<script lang="ts">
	/**
	 * Folha "Filtros" de Pendentes no celular, com os filtros do desktop na
	 * ordem dele: PERÍODO (as 4 janelas), ESCOPO (Área › e Responsável ›, em
	 * folhas por cima desta) e PRIORIDADE (chips; tocar de novo desmarca).
	 *
	 * Trabalha num RASCUNHO, como as de Projetos e Tarefas: nada muda na lista
	 * até "Mostrar N projetos"; o X descarta; "Limpar" volta à janela Atrasados
	 * sem filtros. O número do botão é o total de projetos do rascunho
	 * (`summary_counts.total_projects`), de uma chamada à mesma API (que fica
	 * no cache: aplicar mostra a lista na hora).
	 *
	 * Exemplo:
	 *   <PendentesFolhaFiltros open={folha === 'filtros'} aplicados={filtros} busca={buscaAplicada}
	 *     {ordem} {opcoes} areas={opcoesDeArea} {mostrarArea} siglaGuardada={$orgaoScope.selectedSigla}
	 *     {comBuscaNaArea} onAplicar={aplicar} onFechar={fechar} />
	 */
	import { untrack } from 'svelte';
	import BotaoMostrarFolha from '$lib/components/mobile/BotaoMostrarFolha.svelte';
	import ChipEscolha from '$lib/components/mobile/ChipEscolha.svelte';
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import InicioFolhaArea from '$lib/components/inicio/InicioFolhaArea.svelte';
	import FolhaEscolhaLista from '$lib/components/novo-projeto-mobile/FolhaEscolhaLista.svelte';
	import SecaoDoFiltro from '$lib/components/tarefas-mobile/SecaoDoFiltro.svelte';
	import { fetchPendentes, peekPendentes } from '$lib/api/pendentes';
	import { rotuloDaArea } from '$lib/utils/orgaoEscopo';
	import { prioridadesDaFolha, textoDoBotaoMostrar } from '$lib/utils/projetosMobile';
	import {
		consultaDePendentes,
		contarFiltrosDePendentes,
		filtrosPadraoDePendentes,
		opcoesDeResponsavel,
		type FiltrosDePendentes,
		type OpcoesDePendentes
	} from '$lib/utils/pendentesMobile';
	import type { OrgaoSelectOption } from '$lib/types/orgaoTreeSelect';
	import type { PendingOrdem } from '$lib/types/pendentes';

	interface Props {
		open: boolean;
		/** Filtros em vigor: o rascunho começa deles a cada abertura. */
		aplicados: FiltrosDePendentes;
		/** Busca em vigor (entra na contagem do botão). */
		busca: string;
		/** Ordem em vigor: não é filtro, mas o cache do "Mostrar" é da consulta com ela. */
		ordem: PendingOrdem;
		opcoes: OpcoesDePendentes;
		/** Árvore de áreas do usuário (a do escopo do app). */
		areas: OrgaoSelectOption[];
		mostrarArea: boolean;
		/** Sigla guardada da área em vigor (antes de a árvore chegar). */
		siglaGuardada: string | null;
		comBuscaNaArea: boolean;
		/** Filtros e a sigla da área (o escopo do app mostra sem esperar a árvore). */
		onAplicar: (filtros: FiltrosDePendentes, sigla: string | null) => void;
		onFechar: () => void;
	}

	let {
		open,
		aplicados,
		busca,
		ordem,
		opcoes,
		areas,
		mostrarArea,
		siglaGuardada,
		comBuscaNaArea,
		onAplicar,
		onFechar
	}: Props = $props();

	/** As 4 do desktop (o backend filtra por igualdade), na ordem dos chips do app. */
	const PRIORIDADES = prioridadesDaFolha(null);
	/** Lista longa (dezenas de siglas): a folha de responsável ganha busca. */
	const RESPONSAVEIS_SEM_BUSCA = 8;

	let rascunho = $state<FiltrosDePendentes>(filtrosPadraoDePendentes());
	let subfolha = $state<'area' | 'responsavel' | null>(null);
	let totalDoRascunho = $state<number | null>(null);

	const rotuloAreaDoRascunho = $derived(
		rotuloDaArea(
			{
				selectedId: rascunho.area,
				selectedSigla: rascunho.area === aplicados.area ? siglaGuardada : null
			},
			areas
		)
	);

	// A cada abertura o rascunho volta ao que está na lista.
	$effect(() => {
		if (!open) return;
		untrack(() => {
			rascunho = { ...aplicados };
			subfolha = null;
		});
	});

	// "Mostrar N projetos": o total do rascunho (do cache quando já buscado).
	$effect(() => {
		if (!open) return;
		const consulta = consultaDePendentes({ ...rascunho }, busca, 1, ordem);
		const emCache = peekPendentes(consulta);
		totalDoRascunho = emCache?.summary_counts.total_projects ?? null;
		if (emCache) return;
		const controle = new AbortController();
		fetchPendentes(consulta, controle.signal)
			.then((dados) => (totalDoRascunho = dados.summary_counts.total_projects))
			.catch(() => {
				// Sem a contagem o botão diz só "Mostrar projetos".
				if (!controle.signal.aborted) totalDoRascunho = null;
			});
		return () => controle.abort();
	});

	function alternarPrioridade(valor: string): void {
		rascunho.prioridade = rascunho.prioridade === valor ? '' : valor;
	}

	function escolherArea(opcao: OrgaoSelectOption | null): void {
		rascunho.area = opcao === null ? null : opcao.value;
		subfolha = null;
	}

	function limpar(): void {
		rascunho = filtrosPadraoDePendentes();
	}

	function aplicar(): void {
		const opcao = areas.find((item) => item.value === rascunho.area);
		const sigla = opcao ? (opcao.sigla ?? opcao.nome) : rascunho.area === aplicados.area ? siglaGuardada : null;
		onAplicar({ ...rascunho }, sigla);
	}
</script>

<FolhaInferior
	{open}
	titulo="Filtros"
	{onFechar}
	acao={{ rotulo: 'Limpar', aoTocar: limpar, desativada: contarFiltrosDePendentes(rascunho) === 0 }}
>
	<SecaoDoFiltro titulo="Período">
		{#snippet children(idDoTitulo)}
			<div role="radiogroup" aria-labelledby={idDoTitulo}>
				{#each opcoes.periodos as opcao (opcao.value)}
					<LinhaLista
						rotulo={opcao.label}
						marcada={rascunho.periodo === opcao.value}
						onEscolher={() => (rascunho.periodo = opcao.value)}
					/>
				{/each}
			</div>
		{/snippet}
	</SecaoDoFiltro>

	<SecaoDoFiltro titulo="Escopo">
		{#snippet children()}
			{#if mostrarArea}
				<LinhaLista rotulo="Área" valor={rotuloAreaDoRascunho} onEscolher={() => (subfolha = 'area')} />
			{/if}
			<LinhaLista
				rotulo="Responsável"
				valor={rascunho.responsavel || 'Todos os responsáveis'}
				onEscolher={() => (subfolha = 'responsavel')}
			/>
		{/snippet}
	</SecaoDoFiltro>

	<SecaoDoFiltro titulo="Prioridade">
		{#snippet children(idDoTitulo)}
			<div class="chips" role="radiogroup" aria-labelledby={idDoTitulo}>
				{#each PRIORIDADES as opcao (opcao.valor)}
					<ChipEscolha
						rotulo={opcao.rotulo}
						selecionado={rascunho.prioridade === opcao.valor}
						onEscolher={() => alternarPrioridade(opcao.valor)}
					/>
				{/each}
			</div>
		{/snippet}
	</SecaoDoFiltro>

	{#snippet rodape()}
		<BotaoMostrarFolha rotulo={textoDoBotaoMostrar(totalDoRascunho)} onAcionar={aplicar} />
	{/snippet}
</FolhaInferior>

<InicioFolhaArea
	open={open && subfolha === 'area'}
	opcoes={areas}
	valor={rascunho.area}
	comBusca={comBuscaNaArea}
	onEscolher={escolherArea}
	onFechar={() => (subfolha = null)}
/>

<FolhaEscolhaLista
	open={open && subfolha === 'responsavel'}
	titulo="Responsável"
	opcoes={opcoesDeResponsavel(opcoes.responsaveis)}
	valor={rascunho.responsavel}
	comBusca={opcoes.responsaveis.length > RESPONSAVEIS_SEM_BUSCA}
	onEscolher={(valor) => (rascunho.responsavel = valor)}
	onFechar={() => (subfolha = null)}
/>

<style>
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		padding: 8px 20px 4px;
	}
	/* Respiro lateral do desenho (14): as 4 prioridades cabem numa linha até 375. */
	.chips :global(.chip) {
		padding: 0 14px;
	}
</style>
