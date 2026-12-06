<script lang="ts">
	/**
	 * Folha "Filtros" da aba Tarefas do projeto no celular (desenho 6B de
	 * 05/12/2026). Trabalha num RASCUNHO: nada muda na lista até "Mostrar N
	 * tarefas" (contagem ao vivo); o X descarta; "Limpar" zera o rascunho.
	 *
	 * Seções: SITUAÇÃO (5 linhas com ícone e quantas sobrariam, múltipla),
	 * PRIORIDADE e TIPO (chips, múltipla), RESPONSÁVEL ("Eu" e quem aparece nas
	 * tarefas; até 4 e "Ver todos ›"), ETAPA ("Etapa vinculada ›", folha por
	 * cima) e os interruptores "Criadas por mim" e "Mostrar arquivadas". É o
	 * MESMO estado das pílulas rápidas da aba (`FiltrosDeTarefas`).
	 *
	 * Ligar "Mostrar arquivadas" pede a lista de arquivadas à aba
	 * (`onPedirArquivadas`), que busca `?modo=arquivadas` uma vez.
	 *
	 * Exemplo:
	 *   <TarefasFolhaFiltros open={folhaAberta} aplicados={filtros} {tarefas} {arquivadas}
	 *     {meuId} meuNome={$auth.user?.name ?? ''} onPedirArquivadas={carregarArquivadas}
	 *     onAplicar={aplicar} onFechar={() => (folhaAberta = false)} />
	 */
	import { untrack } from 'svelte';
	import BotaoMostrarFolha from '$lib/components/mobile/BotaoMostrarFolha.svelte';
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import InterruptorMobile from '$lib/components/mobile/InterruptorMobile.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import FiltroChipsTarefas from '$lib/components/tarefas-mobile/FiltroChipsTarefas.svelte';
	import FiltroResponsavelTarefas from '$lib/components/tarefas-mobile/FiltroResponsavelTarefas.svelte';
	import FiltroSituacaoTarefas from '$lib/components/tarefas-mobile/FiltroSituacaoTarefas.svelte';
	import SecaoDoFiltro from '$lib/components/tarefas-mobile/SecaoDoFiltro.svelte';
	import TarefasFolhaEtapa from './TarefasFolhaEtapa.svelte';
	import { TIPOS_DA_TAREFA } from '$lib/utils/tarefaMobile';
	import {
		PRIORIDADES_DA_FOLHA,
		alternarNaLista,
		contagemPorSituacao,
		copiarFiltros,
		etapasDasTarefas,
		filtrarTarefas,
		filtrosVazios,
		juntarComArquivadas,
		pessoasDasTarefas,
		rotuloDaEtapaEscolhida,
		temFiltro,
		textoDoBotaoMostrarTarefas,
		type FiltrosDeTarefas
	} from '$lib/utils/filtrosTarefasMobile';
	import type { TaskCard } from '$lib/types/tasks';

	interface Props {
		open: boolean;
		/** Filtros em vigor na aba: o rascunho começa deles a cada abertura. */
		aplicados: FiltrosDeTarefas;
		/** Tarefas não arquivadas do projeto. */
		tarefas: readonly TaskCard[];
		/** Arquivadas do projeto (`null` = ainda não carregadas). */
		arquivadas: readonly TaskCard[] | null;
		meuId: number | null;
		meuNome: string;
		onPedirArquivadas: () => void;
		onAplicar: (filtros: FiltrosDeTarefas) => void;
		onFechar: () => void;
		/** Código de cada etapa ("114.3", o da tabela do desktop). */
		codigos?: ReadonlyMap<number, string>;
	}

	let {
		open,
		aplicados,
		tarefas,
		arquivadas,
		meuId,
		meuNome,
		onPedirArquivadas,
		onAplicar,
		onFechar,
		codigos
	}: Props = $props();

	let rascunho = $state<FiltrosDeTarefas>(filtrosVazios());
	let etapaAberta = $state(false);

	const universo = $derived(rascunho.arquivadas ? juntarComArquivadas(tarefas, arquivadas) : [...tarefas]);
	const contagens = $derived(contagemPorSituacao(universo, rascunho, meuId));
	const esperandoArquivadas = $derived(rascunho.arquivadas && arquivadas === null);
	const total = $derived(filtrarTarefas(universo, rascunho, meuId).length);
	const pessoas = $derived(pessoasDasTarefas(universo, meuId));
	const etapas = $derived(etapasDasTarefas(universo, codigos));

	// A cada abertura o rascunho volta ao que está na aba.
	$effect(() => {
		if (!open) return;
		untrack(() => {
			rascunho = copiarFiltros(aplicados);
			etapaAberta = false;
		});
	});

	function alternarArquivadas(): void {
		rascunho.arquivadas = !rascunho.arquivadas;
		if (rascunho.arquivadas && arquivadas === null) onPedirArquivadas();
	}

	function limpar(): void {
		rascunho = filtrosVazios();
	}

	function aplicar(): void {
		onAplicar(copiarFiltros(rascunho));
	}
</script>

<FolhaInferior
	{open}
	titulo="Filtros"
	{onFechar}
	acao={{ rotulo: 'Limpar', aoTocar: limpar, desativada: !temFiltro(rascunho) }}
>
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
	<FiltroResponsavelTarefas
		{meuId}
		{meuNome}
		{pessoas}
		marcados={rascunho.responsaveis}
		onAlternar={(id) => (rascunho.responsaveis = alternarNaLista(rascunho.responsaveis, id))}
	/>

	{#if etapas.length > 0 || rascunho.etapa !== null}
		<SecaoDoFiltro titulo="Etapa">
			{#snippet children()}
				<LinhaLista
					rotulo="Etapa vinculada"
					valor={rotuloDaEtapaEscolhida(etapas, rascunho.etapa)}
					onEscolher={() => (etapaAberta = true)}
				/>
			{/snippet}
		</SecaoDoFiltro>
	{/if}

	<SecaoDoFiltro>
		{#snippet children()}
			{#if meuId !== null}
				<InterruptorMobile
					rotulo="Só as criadas por mim"
					ligado={rascunho.criadasPorMim}
					onAlternar={() => (rascunho.criadasPorMim = !rascunho.criadasPorMim)}
				/>
			{/if}
			<InterruptorMobile rotulo="Mostrar arquivadas" ligado={rascunho.arquivadas} onAlternar={alternarArquivadas} />
		{/snippet}
	</SecaoDoFiltro>

	{#snippet rodape()}
		<BotaoMostrarFolha
			rotulo={esperandoArquivadas ? 'Mostrar tarefas' : textoDoBotaoMostrarTarefas(total)}
			onAcionar={aplicar}
		/>
	{/snippet}
</FolhaInferior>

<TarefasFolhaEtapa
	open={open && etapaAberta}
	{etapas}
	valor={rascunho.etapa}
	onEscolher={(id) => (rascunho.etapa = id)}
	onFechar={() => (etapaAberta = false)}
/>
