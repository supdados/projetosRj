<script lang="ts">
	/**
	 * Folha "Filtros" da lista de Projetos no celular. Trabalha num RASCUNHO:
	 * nada muda na lista até "Mostrar N projetos"; o X descarta. "Limpar" zera
	 * o rascunho.
	 *
	 * Seções (só o que `GET /api/projetos` filtra): SITUAÇÃO (`?atraso=`, escolha
	 * única com a contagem de cada opção), PRIORIDADE (`?prioridade=`, uma só;
	 * tocar de novo desmarca) e ESCOPO › Área (`?orgao=`, a folha de área do
	 * Início, por cima desta). As contagens e o número do botão vêm de chamadas
	 * `per_page=1` com o rascunho e os demais filtros da tela.
	 *
	 * Exemplo:
	 *   <ProjetosFolhaFiltros open={aberta} aplicados={folha} busca={busca} deFora={deFora}
	 *     prioridades={prioridadesDaFolha(opcoes?.priorities)} areas={opcoesDeArea}
	 *     onAplicar={aplicar} onFechar={() => (aberta = false)} />
	 */
	import { untrack } from 'svelte';
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import ChipEscolha from '$lib/components/mobile/ChipEscolha.svelte';
	import InicioFolhaArea from '$lib/components/inicio/InicioFolhaArea.svelte';
	import { fetchProjects } from '$lib/api/projects';
	import { orgaoScope } from '$lib/stores/orgaoScope';
	import type { OrgaoSelectOption } from '$lib/types/orgaoTreeSelect';
	import { ROTULO_TODAS_AS_AREAS, rotuloDaArea } from '$lib/utils/orgaoEscopo';
	import {
		ROTULOS_SITUACAO,
		consultaDaLista,
		folhaTemFiltro,
		textoDoBotaoMostrar,
		type FiltrosDaFolha,
		type FiltrosDeFora,
		type OpcaoDePrioridade,
		type SituacaoDoFiltro
	} from '$lib/utils/projetosMobile';

	interface Props {
		open: boolean;
		/** Filtros em vigor na lista: o rascunho começa deles a cada abertura. */
		aplicados: FiltrosDaFolha;
		busca: string;
		deFora: FiltrosDeFora;
		prioridades: OpcaoDePrioridade[];
		/** Árvore de áreas do usuário; vazia = sem a seção Escopo. */
		areas: OrgaoSelectOption[];
		comBuscaNaArea: boolean;
		onAplicar: (folha: FiltrosDaFolha) => void;
		onFechar: () => void;
	}

	let {
		open,
		aplicados,
		busca,
		deFora,
		prioridades,
		areas,
		comBuscaNaArea,
		onAplicar,
		onFechar
	}: Props = $props();

	const SITUACOES: SituacaoDoFiltro[] = ['', 'atrasado', 'no_prazo'];
	const uid = $props.id();

	type Contagens = Record<SituacaoDoFiltro, number>;

	let rascunho = $state<FiltrosDaFolha>({ situacao: '', prioridade: '', area: null });
	let contagens = $state<Contagens | null>(null);
	let areaAberta = $state(false);

	const mostrarEscopo = $derived(areas.length > 0);
	const rotuloAreaDoRascunho = $derived(
		rascunho.area === null
			? ROTULO_TODAS_AS_AREAS
			: rotuloDaArea({ selectedId: rascunho.area, selectedSigla: siglaGuardada(rascunho.area) }, areas)
	);
	const totalDoRascunho = $derived(contagens ? contagens[rascunho.situacao] : null);

	/** A sigla do escopo guardado vale enquanto a árvore não chegou. */
	function siglaGuardada(id: number): string | null {
		return $orgaoScope.selectedId === id ? $orgaoScope.selectedSigla : null;
	}

	// A cada abertura o rascunho volta ao que está na lista.
	$effect(() => {
		if (!open) return;
		untrack(() => {
			rascunho = { ...aplicados };
			areaAberta = false;
			// Números de outra abertura (outros filtros) não aparecem nem por um instante.
			contagens = null;
		});
	});

	// Contagens do rascunho (Todos / Com atraso / No prazo): a do botão é a da
	// situação escolhida. Mantém os números antigos até os novos chegarem.
	// Só prioridade e área mudam as contagens (a situação só escolhe qual vale).
	$effect(() => {
		if (!open) return;
		const { prioridade, area } = rascunho;
		const controle = new AbortController();
		Promise.all(
			SITUACOES.map((situacao) =>
				fetchProjects(
					consultaDaLista({ busca, deFora, folha: { situacao, prioridade, area } }, 1, 1),
					controle.signal
				).then((dados) => dados.pagination.total)
			)
		)
			.then(([todos, atrasado, noPrazo]) => {
				contagens = { '': todos, atrasado, no_prazo: noPrazo };
			})
			.catch(() => {
				// Sem contagem: as linhas ficam sem número e o botão diz "Mostrar projetos".
				if (!controle.signal.aborted) contagens = null;
			});
		return () => controle.abort();
	});

	function escolherSituacao(situacao: SituacaoDoFiltro): void {
		rascunho.situacao = situacao;
	}

	function alternarPrioridade(valor: string): void {
		rascunho.prioridade = rascunho.prioridade === valor ? '' : valor;
	}

	function escolherArea(opcao: OrgaoSelectOption | null): void {
		rascunho.area = opcao === null ? null : opcao.value;
		areaAberta = false;
	}

	function limpar(): void {
		rascunho = { situacao: '', prioridade: '', area: null };
	}

	function aplicar(): void {
		onAplicar({ ...rascunho });
	}
</script>

<FolhaInferior
	{open}
	titulo="Filtros"
	{onFechar}
	acao={{ rotulo: 'Limpar', aoTocar: limpar, desativada: !folhaTemFiltro(rascunho) }}
>
	<section class="secao" aria-labelledby={`${uid}-situacao`}>
		<h3 id={`${uid}-situacao`} class="cabeca">Situação</h3>
		<div class="opcoes" role="radiogroup" aria-labelledby={`${uid}-situacao`}>
			{#each SITUACOES as situacao (situacao)}
				{@const marcada = rascunho.situacao === situacao}
				<LinhaLista
					rotulo={ROTULOS_SITUACAO[situacao]}
					{marcada}
					onEscolher={() => escolherSituacao(situacao)}
				>
					{#snippet fim()}
						{#if contagens}<span class="contagem">{contagens[situacao].toLocaleString('pt-BR')}</span>{/if}
						<!-- Vaga do check: os números ficam na mesma coluna. -->
						{#if !marcada}<span class="vaga-check" aria-hidden="true"></span>{/if}
					{/snippet}
				</LinhaLista>
			{/each}
		</div>
	</section>

	<section class="secao" aria-labelledby={`${uid}-prioridade`}>
		<h3 id={`${uid}-prioridade`} class="cabeca">Prioridade</h3>
		<div class="chips" role="radiogroup" aria-labelledby={`${uid}-prioridade`}>
			{#each prioridades as opcao (opcao.valor)}
				<ChipEscolha
					rotulo={opcao.rotulo}
					selecionado={rascunho.prioridade === opcao.valor}
					onEscolher={() => alternarPrioridade(opcao.valor)}
				/>
			{/each}
		</div>
	</section>

	{#if mostrarEscopo}
		<section class="secao" aria-labelledby={`${uid}-escopo`}>
			<h3 id={`${uid}-escopo`} class="cabeca">Escopo</h3>
			<div class="opcoes">
				<LinhaLista
					rotulo="Área"
					valor={rotuloAreaDoRascunho}
					onEscolher={() => (areaAberta = true)}
				/>
			</div>
		</section>
	{/if}

	{#snippet rodape()}
		<button type="button" class="mostrar" onclick={aplicar}>
			{textoDoBotaoMostrar(totalDoRascunho)}
		</button>
	{/snippet}
</FolhaInferior>

<InicioFolhaArea
	open={open && areaAberta}
	opcoes={areas}
	valor={rascunho.area}
	comBusca={comBuscaNaArea}
	onEscolher={escolherArea}
	onFechar={() => (areaAberta = false)}
/>

<style>
	.secao + .secao {
		margin-top: 22px;
	}
	.secao:first-child {
		margin-top: 12px;
	}
	.cabeca {
		margin: 0;
		padding: 0 20px 4px;
		font-size: 13px;
		line-height: 18px;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ds-color-neutral-600);
	}
	/* Fio recuado dos dois lados, como no desenho (a linha padrão vai até a borda). */
	.opcoes :global(.linha::after) {
		right: 20px;
	}
	.contagem {
		flex: none;
		color: var(--ds-color-neutral-600);
		font-variant-numeric: tabular-nums;
	}
	.vaga-check {
		flex: none;
		width: 20px;
	}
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
	.mostrar {
		width: 100%;
		min-height: 50px;
		padding: 0 20px;
		border: 0;
		border-radius: 25px;
		background: var(--ds-color-primary-600);
		color: var(--ds-color-neutral-0);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.mostrar:active {
		background: var(--ds-color-primary-700);
	}
	.mostrar:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
</style>
