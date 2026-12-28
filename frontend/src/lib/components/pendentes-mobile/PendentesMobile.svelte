<script module lang="ts">
	import type { OpcoesDePendentes, ProjetoPendenteMobile } from '$lib/utils/pendentesMobile';

	/** Última lista vista: o "voltar" do detalhe da etapa reabre nela (e na mesma rolagem). */
	interface MemoriaDePendentes {
		chave: string;
		projetos: ProjetoPendenteMobile[];
		pagina: number;
		totalDePaginas: number;
		porPagina: number;
		opcoes: OpcoesDePendentes;
	}

	let memoria: MemoriaDePendentes | null = null;
</script>

<script lang="ts">
	/**
	 * Projetos pendentes no celular (até 767px): a tela do desktop
	 * (`routes/(app)/projetos/pendentes`) com o MESMO conteúdo e os MESMOS
	 * textos, na linguagem mobile do app.
	 *
	 * - Topo: voltar ao Início (o atalho "Pendentes N ›" de lá), título grande,
	 *   busca e fileira de filtros (ajustes + Ordenar por, Janela, Área,
	 *   Responsável, Prioridade). Sem a linha "N projetos no foco" do desktop (pedido de
	 *   07/12/2026): "Limpar" fica na folha de ajustes e, sem resultado, no
	 *   cartão de vazio.
	 * - Lista: um grupo por projeto, na ordem escolhida (do backend; o mais
	 *   atrasado primeiro é a padrão), com as etapas da janela por urgência e "+ N etapas fora do
	 *   escopo" (`PendentesProjetoMobile`). Rolagem infinita de 15 em 15 (a
	 *   paginação do desktop).
	 *
	 * Dados: `GET /api/projetos-pendentes` (SWR, `api/pendentes.ts`) com os
	 * filtros do desktop; a área é o escopo de área do app (`orgaoScope`, o
	 * mesmo do Início, Projetos e Tarefas). As escolhas e a lista ficam em
	 * memória até recarregar: abrir uma etapa (`/projetos/<id>?etapa=<id>`) e
	 * voltar devolve a mesma lista na mesma rolagem. O "+" é o "Novo projeto".
	 *
	 * Exemplo: `{#if $telaMobile}<PendentesMobile onNovoProjeto={abrir} recarga={n} />{:else}…{/if}`
	 */
	import { onDestroy, untrack } from 'svelte';
	import { base } from '$app/paths';
	import { goto } from '$app/navigation';
	import { fetchPendentes, peekPendentes } from '$lib/api/pendentes';
	import { fetchOrgaoScopeTree } from '$lib/api/orgaos';
	import { auth } from '$lib/stores/auth';
	import { orgaoScope, selectOrgaoScope } from '$lib/stores/orgaoScope';
	import { semSessao } from '$lib/utils/erroMobile';
	import { folhaDeAreaTemBusca, opcoesDaArvore } from '$lib/utils/orgaoEscopo';
	import { rotuloDaPilulaArea } from '$lib/utils/projetosMobile';
	import {
		OPCOES_PADRAO_DE_PENDENTES,
		PERIODO_PADRAO,
		alternarProjetoExpandido,
		chaveDePendentes,
		consultaDePendentes,
		contarFiltrosDePendentes,
		escolhasDePendentesLembradas,
		juntarProjetosPendentes,
		lembrarEscolhasDePendentes,
		lerProjetosExpandidos,
		opcoesDeResponsavel,
		opcoesDosPendentes,
		periodoValido,
		projetosDaPagina,
		trocarPrimeiraPaginaDePendentes,
		type ArmazenamentoDeChaves,
		type EtapaPendenteMobile,
		type FiltrosDePendentes
	} from '$lib/utils/pendentesMobile';
	import { ordemDePendentesValida } from '$lib/utils/pendentesOrdem';
	import type { PendingData, PendingOrdem, PendingPeriodo } from '$lib/types/pendentes';
	import type { OrgaoSelectOption } from '$lib/types/orgaoTreeSelect';
	import BarraAbasMobile from '$lib/components/mobile/BarraAbasMobile.svelte';
	import TopoMobile from '$lib/components/mobile/TopoMobile.svelte';
	import CampoBuscaMobile from '$lib/components/mobile/CampoBuscaMobile.svelte';
	import CartaoVazio from '$lib/components/mobile/CartaoVazio.svelte';
	import InicioFolhaArea from '$lib/components/inicio/InicioFolhaArea.svelte';
	import FolhaEscolhaLista from '$lib/components/novo-projeto-mobile/FolhaEscolhaLista.svelte';
	import PendentesEsqueleto from './PendentesEsqueleto.svelte';
	import PendentesFiltrosLinha from './PendentesFiltrosLinha.svelte';
	import PendentesFolhaFiltros from './PendentesFolhaFiltros.svelte';
	import PendentesFolhaOrdem from './PendentesFolhaOrdem.svelte';
	import PendentesFolhaPeriodo from './PendentesFolhaPeriodo.svelte';
	import PendentesMaisPaginas from './PendentesMaisPaginas.svelte';
	import PendentesProjetoMobile from './PendentesProjetoMobile.svelte';

	interface Props {
		onNovoProjeto: () => void;
		abrindoNovoProjeto?: boolean;
		/** Muda quando a lista deve recarregar (ex.: projeto criado sem sair da tela). */
		recarga: number;
	}

	let { onNovoProjeto, abrindoNovoProjeto = false, recarga }: Props = $props();

	type Estado = 'carregando' | 'pronto' | 'erro';
	type Folha = 'filtros' | 'ordem' | 'periodo' | 'area' | 'responsavel' | null;

	/** Mesma espera da busca do desktop (300 ms). */
	const ATRASO_DA_BUSCA_MS = 300;
	/** Lista longa de siglas: a folha de responsável ganha busca. */
	const RESPONSAVEIS_SEM_BUSCA = 8;

	// --- Escolhas da tela (lembradas na sessão); a área é o escopo do app ---
	const lembradas = escolhasDePendentesLembradas();
	let periodo = $state<PendingPeriodo>(periodoValido(lembradas.periodo));
	let responsavel = $state(lembradas.responsavel);
	let prioridade = $state(lembradas.prioridade);
	let busca = $state(lembradas.busca);
	let buscaAplicada = $state(lembradas.busca.trim());
	let ordem = $state<PendingOrdem>(ordemDePendentesValida(lembradas.ordem));

	const area = $derived($orgaoScope.selectedId);
	const filtros = $derived<FiltrosDePendentes>({ periodo, responsavel, prioridade, area });
	const chave = $derived(chaveDePendentes(filtros, buscaAplicada, ordem));

	// --- Lista (reabre da memória se for a mesma consulta) ---
	const restaurada = untrack(() => (memoria?.chave === chave ? memoria : null));
	let projetos = $state.raw<ProjetoPendenteMobile[]>(restaurada?.projetos ?? []);
	let pagina = $state(restaurada?.pagina ?? 0);
	let totalDePaginas = $state(restaurada?.totalDePaginas ?? 0);
	let porPagina = $state(restaurada?.porPagina ?? 15);
	let opcoes = $state.raw<OpcoesDePendentes>(restaurada?.opcoes ?? OPCOES_PADRAO_DE_PENDENTES);
	let estado = $state<Estado>(restaurada ? 'pronto' : 'carregando');
	let carregandoMais = $state(false);
	let erroAoCarregarMais = $state(false);
	let chaveCarregada = restaurada?.chave ?? '';
	let controleLista: AbortController | null = null;
	let controleMais: AbortController | null = null;

	// --- Áreas (a árvore do escopo, a mesma do Início) e folhas ---
	let opcoesDeArea = $state.raw<OrgaoSelectOption[]>([]);
	let arvoreCarregada = $state(false);
	let folha = $state<Folha>(null);
	let sentinela = $state<HTMLElement | null>(null);
	let expandidos = $state.raw<Set<number>>(lerProjetosExpandidos(armazenamento()));

	const selo = $derived(contarFiltrosDePendentes(filtros));
	const comFiltro = $derived(selo > 0 || buscaAplicada !== '');
	const temMais = $derived(pagina > 0 && pagina < totalDePaginas);
	const mostrarArea = $derived(!arvoreCarregada || opcoesDeArea.length > 0);
	const pilulaArea = $derived(
		mostrarArea
			? { rotulo: rotuloDaPilulaArea(area, $orgaoScope.selectedSigla, opcoesDeArea), ativa: area !== null }
			: null
	);
	const comBuscaNaArea = $derived(folhaDeAreaTemBusca(opcoesDeArea.length, $auth.user?.is_admin ?? false));

	/** `localStorage` quando existe (modo privado do Safari pode bloquear). */
	function armazenamento(): ArmazenamentoDeChaves | null {
		try {
			return typeof window === 'undefined' ? null : window.localStorage;
		} catch {
			return null;
		}
	}

	function guardarNaMemoria(): void {
		if (estado !== 'pronto') return;
		memoria = { chave: chaveCarregada, projetos, pagina, totalDePaginas, porPagina, opcoes };
	}

	function aplicarPrimeiraPagina(dados: PendingData, revalidando: boolean): void {
		const primeira = projetosDaPagina(dados);
		projetos = revalidando ? trocarPrimeiraPaginaDePendentes(projetos, primeira, porPagina) : primeira;
		pagina = revalidando ? Math.max(pagina, 1) : dados.pagination.page;
		totalDePaginas = dados.pagination.total_pages;
		porPagina = dados.pagination.per_page;
		opcoes = opcoesDosPendentes(dados);
	}

	/** Nova consulta: o que houver no cache aparece já; senão, os cartões cinza. */
	function zerarLista(): void {
		controleMais?.abort();
		carregandoMais = false;
		erroAoCarregarMais = false;
		const doCache = peekPendentes(consultaDePendentes(filtros, buscaAplicada, 1, ordem));
		if (doCache) aplicarPrimeiraPagina(doCache, false);
		else {
			projetos = [];
			pagina = 0;
		}
		estado = doCache ? 'pronto' : 'carregando';
	}

	async function carregarLista(novaChave: string, forcar = false): Promise<void> {
		controleLista?.abort();
		const controle = new AbortController();
		controleLista = controle;
		const revalidando = !forcar && novaChave === chaveCarregada && projetos.length > 0;
		const trocouFiltro = chaveCarregada !== '' && novaChave !== chaveCarregada;
		if (!revalidando) zerarLista();
		if (trocouFiltro && window.scrollY > 0) window.scrollTo(0, 0);
		chaveCarregada = novaChave;
		try {
			const dados = await fetchPendentes(
				consultaDePendentes(filtros, buscaAplicada, 1, ordem),
				controle.signal
			);
			if (controle.signal.aborted) return;
			aplicarPrimeiraPagina(dados, revalidando);
			estado = 'pronto';
			guardarNaMemoria();
		} catch (falha) {
			if (controle.signal.aborted || semSessao(falha)) return;
			// Com lista na tela (cache/revalidação), fica a lista; sem ela, o erro.
			if (projetos.length === 0) estado = 'erro';
		}
	}

	async function carregarMais(): Promise<void> {
		if (carregandoMais || estado !== 'pronto' || !temMais) return;
		const controle = new AbortController();
		controleMais = controle;
		carregandoMais = true;
		erroAoCarregarMais = false;
		try {
			const dados = await fetchPendentes(
				consultaDePendentes(filtros, buscaAplicada, pagina + 1, ordem),
				controle.signal
			);
			if (controle.signal.aborted) return;
			projetos = juntarProjetosPendentes(projetos, projetosDaPagina(dados));
			pagina = dados.pagination.page;
			totalDePaginas = dados.pagination.total_pages;
			guardarNaMemoria();
		} catch (falha) {
			if (controle.signal.aborted || semSessao(falha)) return;
			erroAoCarregarMais = true;
		} finally {
			if (controleMais === controle) carregandoMais = false;
		}
	}

	// A lista segue a consulta (janela, filtros, busca, ordem e a área do escopo).
	$effect(() => {
		const novaChave = chave;
		untrack(() => void carregarLista(novaChave));
	});

	// Projeto criado sem sair da tela: recarrega do começo.
	let recargaAplicada = untrack(() => recarga);
	$effect(() => {
		const pedida = recarga;
		if (pedida === recargaAplicada) return;
		recargaAplicada = pedida;
		untrack(() => void carregarLista(chave, true));
	});

	// Fim da lista à vista: próxima página. Recriar o observador a cada página
	// refaz a checagem (lista curta deixa a sentinela visível sem novo evento).
	$effect(() => {
		const alvo = sentinela;
		void projetos.length;
		if (!alvo || typeof IntersectionObserver === 'undefined') return;
		const observador = new IntersectionObserver(
			(entradas) => {
				if (entradas.some((entrada) => entrada.isIntersecting)) untrack(() => void carregarMais());
			},
			{ rootMargin: '0px 0px 600px 0px' }
		);
		observador.observe(alvo);
		return () => observador.disconnect();
	});

	// Busca com a mesma espera do desktop; Enter só fecha o teclado.
	$effect(() => {
		const termo = busca.trim();
		const temporizador = setTimeout(() => (buscaAplicada = termo), ATRASO_DA_BUSCA_MS);
		return () => clearTimeout(temporizador);
	});

	// As escolhas valem até recarregar a página (voltar de uma etapa as mantém).
	$effect(() => {
		lembrarEscolhasDePendentes({ periodo, responsavel, prioridade, busca: buscaAplicada, ordem });
	});

	$effect(() => {
		const controle = new AbortController();
		fetchOrgaoScopeTree(controle.signal)
			.then((arvore) => (opcoesDeArea = opcoesDaArvore(arvore)))
			.catch(() => (opcoesDeArea = []))
			.finally(() => {
				if (!controle.signal.aborted) arvoreCarregada = true;
			});
		return () => controle.abort();
	});

	onDestroy(() => {
		controleLista?.abort();
		controleMais?.abort();
	});

	// --- Filtros ---
	/** Trocar a área no celular troca o escopo de área do app (o mesmo do Início). */
	function trocarArea(novaArea: number | null, sigla: string | null): void {
		if (novaArea !== area) selectOrgaoScope(novaArea, sigla);
	}

	function escolherArea(opcao: OrgaoSelectOption | null): void {
		folha = null;
		trocarArea(opcao === null ? null : opcao.value, opcao ? (opcao.sigla ?? opcao.nome) : null);
	}

	function escolherPeriodo(novo: PendingPeriodo): void {
		folha = null;
		periodo = novo;
	}

	function escolherOrdem(nova: PendingOrdem): void {
		folha = null;
		ordem = nova;
	}

	function aplicarFolha(novos: FiltrosDePendentes, sigla: string | null): void {
		folha = null;
		periodo = novos.periodo;
		responsavel = novos.responsavel;
		prioridade = novos.prioridade;
		trocarArea(novos.area, sigla);
	}

	/** O "Limpar filtros" do desktop: janela Atrasados, sem busca nem filtros (a ordem fica). */
	function limpar(): void {
		busca = '';
		buscaAplicada = '';
		periodo = PERIODO_PADRAO;
		responsavel = '';
		prioridade = '';
		trocarArea(null, null);
	}

	function alternarOutras(projetoId: number): void {
		expandidos = alternarProjetoExpandido(armazenamento(), expandidos, projetoId);
	}

	function abrirEtapa(etapa: EtapaPendenteMobile): void {
		// `interno`: o "voltar" do detalhe usa o histórico e cai de novo aqui.
		void goto(`${base}/projetos/${etapa.projetoId}?etapa=${etapa.id}`, {
			state: { interno: true } as App.PageState
		});
	}

	function fecharFolha(): void {
		folha = null;
	}
</script>

<div class="tela">
	<header class="topo">
		<TopoMobile titulo="Projetos pendentes" voltar={{ rotulo: 'Voltar para o Início', href: `${base}/dashboard` }} />
		<CampoBuscaMobile bind:valor={busca} placeholder="Buscar projetos" />
		<PendentesFiltrosLinha
			{selo}
			{ordem}
			janela={opcoes.janelas[periodo]}
			janelaAtiva={periodo !== PERIODO_PADRAO}
			area={pilulaArea}
			{responsavel}
			{prioridade}
			onAjustes={() => (folha = 'filtros')}
			onOrdem={() => (folha = 'ordem')}
			onPeriodo={() => (folha = 'periodo')}
			onArea={() => (folha = 'area')}
			onResponsavel={() => (folha = 'responsavel')}
		/>
	</header>

	<main class="conteudo" aria-busy={estado === 'carregando'}>
		{#if estado === 'carregando'}
			<PendentesEsqueleto />
		{:else if estado === 'erro'}
			<div class="aviso" role="alert">
				<span>Não foi possível carregar os projetos pendentes.</span>
				<button type="button" class="tentar" onclick={() => void carregarLista(chave, true)}>
					Tentar de novo
				</button>
			</div>
		{:else if projetos.length === 0 && comFiltro}
			<!-- Filtro ou busca sem resultado: o vazio leve com "Limpar filtros",
				 como na página Tarefas (o "· Limpar" da linha de contagem saiu). -->
			<CartaoVazio
				leve
				icone="check"
				texto="Nenhum projeto pendente para os filtros selecionados."
				acao={{ rotulo: 'Limpar filtros', aoTocar: limpar }}
			/>
		{:else if projetos.length === 0}
			<!-- Os dois textos do vazio do desktop: título e a frase de ajuda. Sem
				 ação (no cheio ela ganharia "+", de criar) e nada a limpar. -->
			<CartaoVazio
				icone="check"
				titulo="Nenhum projeto pendente para os filtros selecionados."
				texto="Ajuste os filtros para explorar outras frentes de acompanhamento."
			/>
		{:else}
			<div class="lista">
				{#each projetos as projeto (projeto.id)}
					<PendentesProjetoMobile
						{projeto}
						outrasAbertas={expandidos.has(projeto.id)}
						onAlternarOutras={() => alternarOutras(projeto.id)}
						onAbrirEtapa={abrirEtapa}
					/>
				{/each}
			</div>
			{#if temMais}
				<PendentesMaisPaginas bind:sentinela falhou={erroAoCarregarMais} onTentar={() => void carregarMais()} />
			{/if}
		{/if}
	</main>

	<BarraAbasMobile
		ativa="inicio"
		rotuloMais="Novo projeto"
		maisOcupado={abrindoNovoProjeto}
		onMais={onNovoProjeto}
	/>
</div>

<PendentesFolhaFiltros
	open={folha === 'filtros'}
	aplicados={filtros}
	busca={buscaAplicada}
	{ordem}
	{opcoes}
	areas={opcoesDeArea}
	{mostrarArea}
	siglaGuardada={$orgaoScope.selectedSigla}
	{comBuscaNaArea}
	onAplicar={aplicarFolha}
	onFechar={fecharFolha}
/>

<PendentesFolhaOrdem
	open={folha === 'ordem'}
	valor={ordem}
	onEscolher={escolherOrdem}
	onFechar={fecharFolha}
/>

<PendentesFolhaPeriodo
	open={folha === 'periodo'}
	valor={periodo}
	periodos={opcoes.periodos}
	onEscolher={escolherPeriodo}
	onFechar={fecharFolha}
/>

<InicioFolhaArea
	open={folha === 'area'}
	opcoes={opcoesDeArea}
	valor={area}
	comBusca={comBuscaNaArea}
	onEscolher={escolherArea}
	onFechar={fecharFolha}
/>

<FolhaEscolhaLista
	open={folha === 'responsavel'}
	titulo="Responsável"
	opcoes={opcoesDeResponsavel(opcoes.responsaveis)}
	valor={responsavel}
	comBusca={opcoes.responsaveis.length > RESPONSAVEIS_SEM_BUSCA}
	onEscolher={(valor) => (responsavel = valor)}
	onFechar={fecharFolha}
/>

<style>
	.tela {
		max-width: 480px;
		margin: 0 auto;
		padding: var(--topo-titulo-mobile) 20px calc(var(--menu-base, 12px) + 82px + 16px);
		color: var(--ds-color-neutral-900);
	}
	.conteudo {
		margin-top: 16px;
	}
	.lista {
		display: flex;
		flex-direction: column;
		gap: 24px;
	}
	.aviso {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		min-height: 76px;
		padding: 0 12px 0 16px;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.tentar {
		flex: none;
		min-height: 44px;
		padding: 0 18px;
		border: 1px solid var(--ds-color-neutral-200);
		border-radius: 22px;
		background: var(--ds-color-neutral-0);
		color: var(--ds-color-primary-600);
		font: inherit;
		font-size: 15px;
		font-weight: 600;
	}
	.tentar:active {
		background: var(--ds-color-neutral-100);
	}
	.tentar:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
		border-radius: 22px;
	}
</style>
