<script lang="ts">
	/**
	 * Folha "Filtros" da página Tarefas no celular (desenho 10A-2). Trabalha num
	 * RASCUNHO, como a da aba do projeto: nada muda na lista até "Mostrar N
	 * tarefas"; o X descarta; "Limpar" zera o rascunho (inclusive a área).
	 *
	 * Seções: AGRUPAR POR (Situação | Projeto, no topo), depois as do desenho:
	 * RESPONSÁVEL ("Eu", quem aparece nas tarefas, "Ver todos ›"), SITUAÇÃO (5,
	 * com quantas sobrariam), PRIORIDADE e TIPO (chips), ESCOPO ("Projeto ·
	 * Todos ›", "Área · Todas ›") e os interruptores "Criadas por mim" e
	 * "Mostrar arquivadas". As seções de filtro são as mesmas peças da folha da
	 * aba do projeto (`tarefas-mobile/Filtro*`).
	 *
	 * O AGRUPAMENTO veio da linha de contagem que saiu da página (07/12/2026).
	 * Fica no topo, separado dos filtros, como o "Grouping" antes do "Filter"
	 * no Linear, Todoist e Cursor. É preferência de exibição, não filtro: não
	 * entra no selo nem no "Limpar". Mas segue o rascunho: vale no "Mostrar N
	 * tarefas" e o X descarta.
	 *
	 * A ÁREA é o escopo de área do app (vai ao servidor): trocada no rascunho, o
	 * botão vira "Mostrar tarefas" (o número só se sabe depois de buscar). O
	 * mesmo vale enquanto as arquivadas não chegaram.
	 *
	 * Exemplo:
	 *   <TarefasPaginaFolhaFiltros open={folha} aplicados={filtros} areaAplicada={area}
	 *     siglaAplicada={$orgaoScope.selectedSigla} agrupamentoAplicado="situacao" {tarefas}
	 *     {arquivadas} {meuId} meuNome="Jose" ehAdmin={false} onPedirArquivadas={carregarArquivadas}
	 *     onAplicar={aplicar} onFechar={() => (folha = false)} />
	 */
	import { untrack } from 'svelte';
	import BotaoMostrarFolha from '$lib/components/mobile/BotaoMostrarFolha.svelte';
	import ControleSegmentado from '$lib/components/mobile/ControleSegmentado.svelte';
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import InterruptorMobile from '$lib/components/mobile/InterruptorMobile.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import InicioFolhaArea from '$lib/components/inicio/InicioFolhaArea.svelte';
	import TarefasFolhaEtapa from '$lib/components/projeto-mobile/TarefasFolhaEtapa.svelte';
	import FiltroChipsTarefas from './FiltroChipsTarefas.svelte';
	import FiltroResponsavelTarefas from './FiltroResponsavelTarefas.svelte';
	import FiltroSituacaoTarefas from './FiltroSituacaoTarefas.svelte';
	import SecaoDoFiltro from './SecaoDoFiltro.svelte';
	import { fetchOrgaoScopeTree } from '$lib/api/orgaos';
	import { folhaDeAreaTemBusca, opcoesDaArvore } from '$lib/utils/orgaoEscopo';
	import { TIPOS_DA_TAREFA } from '$lib/utils/tarefaMobile';
	import { ITENS_DO_AGRUPAMENTO, type AgrupamentoDaPagina } from '$lib/utils/agrupamentoTarefasPagina';
	import {
		PRIORIDADES_DA_FOLHA,
		alternarNaLista,
		contagemPorSituacao,
		copiarFiltros,
		filtrarTarefas,
		filtrosVazios,
		juntarComArquivadas,
		pessoasDasTarefas,
		temFiltro,
		textoDoBotaoMostrarTarefas,
		type FiltrosDeTarefas
	} from '$lib/utils/filtrosTarefasMobile';
	import {
		contarParaOResultado,
		projetosDasTarefas,
		rotuloDaAreaDoEscopo,
		rotuloDoProjetoEscolhido,
		type TarefaDaPagina
	} from '$lib/utils/tarefasPaginaMobile';
	import type { OrgaoSelectOption } from '$lib/types/orgaoTreeSelect';

	interface Props {
		open: boolean;
		aplicados: FiltrosDeTarefas;
		/** Área do escopo em vigor (`null` = todas). */
		areaAplicada: number | null;
		/** Sigla guardada da área em vigor (mostrada antes de a árvore chegar). */
		siglaAplicada: string | null;
		/** Agrupamento em vigor na lista (ponto de partida do rascunho). */
		agrupamentoAplicado: AgrupamentoDaPagina;
		/** Tarefas não arquivadas da página (já com a busca aplicada). */
		tarefas: readonly TarefaDaPagina[];
		/** Arquivadas (`null` = ainda não carregadas). */
		arquivadas: readonly TarefaDaPagina[] | null;
		meuId: number | null;
		meuNome: string;
		ehAdmin: boolean;
		onPedirArquivadas: () => void;
		/**
		 * Filtros, área, a sigla dela (para o escopo do app mostrar sem esperar a
		 * árvore) e o agrupamento (vai sempre, mesmo quando só ele mudou).
		 */
		onAplicar: (
			filtros: FiltrosDeTarefas,
			area: number | null,
			sigla: string | null,
			agrupamento: AgrupamentoDaPagina
		) => void;
		onFechar: () => void;
	}

	let {
		open,
		aplicados,
		areaAplicada,
		siglaAplicada,
		agrupamentoAplicado,
		tarefas,
		arquivadas,
		meuId,
		meuNome,
		ehAdmin,
		onPedirArquivadas,
		onAplicar,
		onFechar
	}: Props = $props();

	let rascunho = $state<FiltrosDeTarefas>(filtrosVazios());
	let area = $state<number | null>(null);
	let agrupamento = $state<AgrupamentoDaPagina>('situacao');
	let subfolha = $state<'projeto' | 'area' | null>(null);
	let opcoesDeArea = $state.raw<OrgaoSelectOption[]>([]);
	let arvorePedida = false;
	let arvoreCarregada = $state(false);

	const universo = $derived(rascunho.arquivadas ? juntarComArquivadas(tarefas, arquivadas) : [...tarefas]);
	const contagens = $derived(contagemPorSituacao(universo, rascunho, meuId));
	const pessoas = $derived(pessoasDasTarefas(universo, meuId));
	const projetos = $derived(projetosDasTarefas(universo));
	const total = $derived(contarParaOResultado(filtrarTarefas(universo, rascunho, meuId), rascunho));
	const numeroIncerto = $derived(
		(rascunho.arquivadas && arquivadas === null) || area !== areaAplicada
	);
	const mostrarArea = $derived(!arvoreCarregada || opcoesDeArea.length > 0 || area !== null);
	const rotuloDaArea = $derived(
		rotuloDaAreaDoEscopo(area, opcoesDeArea, area === areaAplicada ? siglaAplicada : null)
	);

	// A cada abertura o rascunho volta ao que está na página; a árvore de áreas vem na 1ª.
	$effect(() => {
		if (!open) return;
		untrack(() => {
			rascunho = copiarFiltros(aplicados);
			area = areaAplicada;
			agrupamento = agrupamentoAplicado;
			subfolha = null;
			carregarArvore();
		});
	});

	function carregarArvore(): void {
		if (arvorePedida) return;
		arvorePedida = true;
		fetchOrgaoScopeTree()
			.then((arvore) => (opcoesDeArea = opcoesDaArvore(arvore)))
			.catch(() => {
				// Sem a árvore a linha "Área" some (fica só a área já escolhida, se houver).
				arvorePedida = false;
			})
			.finally(() => (arvoreCarregada = true));
	}

	function alternarArquivadas(): void {
		rascunho.arquivadas = !rascunho.arquivadas;
		if (rascunho.arquivadas && arquivadas === null) onPedirArquivadas();
	}

	function escolherArea(opcao: OrgaoSelectOption | null): void {
		area = opcao === null ? null : opcao.value;
		subfolha = null;
	}

	// O agrupamento fica: é como a lista se mostra, não o que ela filtra.
	function limpar(): void {
		rascunho = filtrosVazios();
		area = null;
	}

	function aplicar(): void {
		const opcao = opcoesDeArea.find((item) => item.value === area);
		const sigla = opcao ? (opcao.sigla ?? opcao.nome) : area === areaAplicada ? siglaAplicada : null;
		onAplicar(copiarFiltros(rascunho), area, sigla, agrupamento);
	}
</script>

<FolhaInferior
	{open}
	titulo="Filtros"
	{onFechar}
	acao={{ rotulo: 'Limpar', aoTocar: limpar, desativada: !temFiltro(rascunho) && area === null }}
>
	<SecaoDoFiltro titulo="Agrupar por">
		{#snippet children()}
			<div class="agrupar">
				<ControleSegmentado
					rotulo="Agrupar por"
					itens={ITENS_DO_AGRUPAMENTO}
					valor={agrupamento}
					onEscolher={(valor) => (agrupamento = valor)}
				/>
			</div>
		{/snippet}
	</SecaoDoFiltro>

	<FiltroResponsavelTarefas
		{meuId}
		{meuNome}
		{pessoas}
		marcados={rascunho.responsaveis}
		limite={1}
		onAlternar={(id) => (rascunho.responsaveis = alternarNaLista(rascunho.responsaveis, id))}
	/>
	<FiltroSituacaoTarefas
		marcadas={rascunho.situacoes}
		{contagens}
		onAlternar={(situacao) => (rascunho.situacoes = alternarNaLista(rascunho.situacoes, situacao))}
	/>
	<FiltroChipsTarefas
		titulo="Prioridade"
		opcoes={PRIORIDADES_DA_FOLHA}
		marcados={rascunho.prioridades}
		onAlternar={(valor) => (rascunho.prioridades = alternarNaLista(rascunho.prioridades, valor))}
	/>
	<FiltroChipsTarefas
		titulo="Tipo"
		opcoes={TIPOS_DA_TAREFA}
		marcados={rascunho.tipos}
		onAlternar={(valor) => (rascunho.tipos = alternarNaLista(rascunho.tipos, valor))}
	/>

	<!-- Os interruptores seguem no mesmo bloco do Escopo, como no desenho. -->
	<SecaoDoFiltro titulo="Escopo">
		{#snippet children()}
			<LinhaLista
				rotulo="Projeto"
				valor={rotuloDoProjetoEscolhido(projetos, rascunho.projeto)}
				onEscolher={() => (subfolha = 'projeto')}
			/>
			{#if mostrarArea}
				<LinhaLista rotulo="Área" valor={rotuloDaArea} onEscolher={() => (subfolha = 'area')} />
			{/if}
			{#if meuId !== null}
				<InterruptorMobile
					rotulo="Criadas por mim"
					ligado={rascunho.criadasPorMim}
					fio
					onAlternar={() => (rascunho.criadasPorMim = !rascunho.criadasPorMim)}
				/>
			{/if}
			<InterruptorMobile rotulo="Mostrar arquivadas" ligado={rascunho.arquivadas} onAlternar={alternarArquivadas} />
		{/snippet}
	</SecaoDoFiltro>

	{#snippet rodape()}
		<BotaoMostrarFolha
			rotulo={numeroIncerto ? 'Mostrar tarefas' : textoDoBotaoMostrarTarefas(total)}
			onAcionar={aplicar}
		/>
	{/snippet}
</FolhaInferior>

<TarefasFolhaEtapa
	open={open && subfolha === 'projeto'}
	titulo="Projeto"
	rotuloTodas="Todos"
	etapas={projetos}
	valor={rascunho.projeto}
	onEscolher={(id) => (rascunho.projeto = id)}
	onFechar={() => (subfolha = null)}
/>

<InicioFolhaArea
	open={open && subfolha === 'area'}
	opcoes={opcoesDeArea}
	valor={area}
	comBusca={folhaDeAreaTemBusca(opcoesDeArea.length, ehAdmin)}
	onEscolher={escolherArea}
	onFechar={() => (subfolha = null)}
/>

<style>
	/* Mesmo recuo de 20 das linhas da folha; 4 a mais deixam o cabeçalho respirar. */
	.agrupar {
		padding: 4px 20px 0;
	}
</style>
