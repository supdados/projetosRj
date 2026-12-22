<script module lang="ts">
	import type { Project } from '$lib/types/entities';
	import type { ProjectsListPagination } from '$lib/types/projects';
	import type { MapaDeAtraso } from '$lib/utils/atrasoDosCartoes';

	/** Última lista vista: o "voltar" do detalhe reabre nela (e na mesma rolagem). */
	interface MemoriaDaLista {
		chave: string;
		projetos: Project[];
		paginacao: ProjectsListPagination;
		mapa: MapaDeAtraso;
	}

	let memoria: MemoriaDaLista | null = null;
</script>

<script lang="ts">
	/**
	 * Projetos no celular (até 767px), porte do desenho aprovado: título grande,
	 * busca, fileira de filtros (ajustes com selo + Área, Situação, Prioridade e,
	 * com filtros do desktop vindos pela URL, "+N filtros"), "N projetos" e um
	 * cartão por projeto, com rolagem infinita.
	 *
	 * Tudo vem de `GET /api/projetos` (40 por página, na ordem da API — por id;
	 * a API não ordena). Filtros = os da API: busca (`?q`), área (`?orgao`, o
	 * escopo de área do app, o mesmo do Início), situação (`?atraso`) e
	 * prioridade (`?prioridade`, uma só). A URL guarda os filtros com os nomes do
	 * desktop (o Início abre `/projetos?atraso=atrasado`).
	 *
	 * O atraso de cada cartão sai da lista de atrasados com os mesmos filtros
	 * (`utils/atrasoDosCartoes.ts`): a API da lista não traz etapas vencidas.
	 */
	import { onDestroy, untrack } from 'svelte';
	import { base } from '$app/paths';
	import { replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import { get } from 'svelte/store';
	import { ApiClientError } from '$lib/api/client';
	import { fetchProjects, peekProjects } from '$lib/api/projects';
	import { fetchOrgaoScopeTree } from '$lib/api/orgaos';
	import { auth } from '$lib/stores/auth';
	import { orgaoScope, selectOrgaoScope } from '$lib/stores/orgaoScope';
	import { projectsRevision } from '$lib/stores/projectsRevision';
	import type { ProjectsListOptions } from '$lib/types/projects';
	import type { OrgaoSelectOption } from '$lib/types/orgaoTreeSelect';
	import { folhaDeAreaTemBusca, opcoesDaArvore } from '$lib/utils/orgaoEscopo';
	import {
		MAPA_VAZIO,
		atrasoDoProjeto,
		faltaLerAtrasados,
		somarPaginaDeAtrasados
	} from '$lib/utils/atrasoDosCartoes';
	import {
		buscaDaUrl,
		chaveDaConsulta,
		consultaDaLista,
		contarFiltrosAtivos,
		juntarProjetos,
		lerFiltrosDaUrl,
		prioridadesDaFolha,
		rotuloDaPilulaArea,
		siglaDaAreaEscolhida,
		textoDeProjetos,
		trocarPrimeiraPagina,
		type ConsultaDosProjetos,
		type FiltrosDaFolha,
		type FiltrosDeFora,
		type SituacaoDoFiltro
	} from '$lib/utils/projetosMobile';
	import { contarFiltrosDeFora, semFiltrosDeFora } from '$lib/utils/projetosFiltrosDeFora';
	import TopoMobile from '$lib/components/mobile/TopoMobile.svelte';
	import BarraAbasMobile from '$lib/components/mobile/BarraAbasMobile.svelte';
	import InicioFolhaArea from '$lib/components/inicio/InicioFolhaArea.svelte';
	import ProjetosFiltrosLinha from './ProjetosFiltrosLinha.svelte';
	import ProjetosFolhaFiltros from './ProjetosFolhaFiltros.svelte';
	import ProjetosFolhaMaisFiltros from './ProjetosFolhaMaisFiltros.svelte';
	import ProjetosEsqueletoMobile from './ProjetosEsqueletoMobile.svelte';
	import ProjetoCartaoMobile from './ProjetoCartaoMobile.svelte';

	interface Props {
		onNovoProjeto: () => void;
		abrindoNovoProjeto?: boolean;
		/** Muda quando a lista deve recarregar (ex.: projeto criado sem sair da tela). */
		recarga: number;
		/** Opções do último payload: o "Novo projeto" usa as mesmas do desktop. */
		onOpcoes: (opcoes: ProjectsListOptions) => void;
	}

	let { onNovoProjeto, abrindoNovoProjeto = false, recarga, onOpcoes }: Props = $props();

	type Estado = 'carregando' | 'pronto' | 'erro';
	type Folha = 'filtros' | 'area' | 'mais' | null;

	const ATRASO_DA_BUSCA_MS = 300;
	/** O máximo da API: poucas chamadas cobrem os atrasados de muitas páginas. */
	const ATRASADOS_POR_PAGINA = 100;

	// --- Filtros: lidos da URL uma vez; depois a tela manda neles. ---
	const daUrl = lerFiltrosDaUrl(page.url.searchParams);
	let busca = $state(daUrl.busca);
	let buscaAplicada = $state(daUrl.busca.trim());
	let situacao = $state<SituacaoDoFiltro>(daUrl.situacao);
	let prioridade = $state(daUrl.prioridade);
	/** `?orgao=` de um link: vale por cima do escopo até o usuário trocar a área. */
	let orgaoDaUrl = $state<number | null>(daUrl.orgao);
	let deFora = $state.raw<FiltrosDeFora>(daUrl.deFora);

	const area = $derived(orgaoDaUrl ?? $orgaoScope.selectedId);
	const folha = $derived<FiltrosDaFolha>({ situacao, prioridade, area });
	const consulta = $derived<ConsultaDosProjetos>({ busca: buscaAplicada, folha, deFora });
	const chave = $derived(chaveDaConsulta(consulta));

	// --- Lista (reabre da memória se for a mesma consulta) ---
	const restaurada = untrack(() => (memoria?.chave === chave ? memoria : null));
	let projetos = $state.raw<Project[]>(restaurada?.projetos ?? []);
	let paginacao = $state.raw<ProjectsListPagination | null>(restaurada?.paginacao ?? null);
	let mapa = $state.raw<MapaDeAtraso>(restaurada?.mapa ?? MAPA_VAZIO);
	let estado = $state<Estado>(restaurada ? 'pronto' : 'carregando');
	let carregandoMais = $state(false);
	let erroAoCarregarMais = $state(false);
	let opcoes = $state.raw<ProjectsListOptions | null>(null);
	let chaveCarregada = restaurada?.chave ?? '';

	let controleLista: AbortController | null = null;
	let controleMais: AbortController | null = null;
	let controleAtraso: AbortController | null = null;
	let lendoAtrasados = false;
	let temporizadorDaBusca: ReturnType<typeof setTimeout> | null = null;

	// --- Áreas (a árvore do escopo, a mesma do Início) e folhas ---
	let opcoesDeArea = $state.raw<OrgaoSelectOption[]>([]);
	let arvoreCarregada = $state(false);
	let folhaAberta = $state<Folha>(null);
	let campoDeBusca = $state<HTMLInputElement | null>(null);
	let sentinela = $state<HTMLElement | null>(null);

	const usuario = $derived($auth.user);
	const mostrarArea = $derived(!arvoreCarregada || opcoesDeArea.length > 0);
	const siglaGuardada = $derived(orgaoDaUrl === null ? $orgaoScope.selectedSigla : null);
	const pilulaArea = $derived(
		mostrarArea
			? { rotulo: rotuloDaPilulaArea(area, siglaGuardada, opcoesDeArea), ativa: area !== null }
			: null
	);
	const selo = $derived(contarFiltrosAtivos(folha));
	const totalDeFora = $derived(contarFiltrosDeFora(deFora, area));
	const total = $derived(estado === 'pronto' ? (paginacao?.total ?? null) : null);
	const temMais = $derived(paginacao !== null && paginacao.page < paginacao.total_pages);
	const prioridades = $derived(prioridadesDaFolha(opcoes?.priorities));
	const comBuscaNaArea = $derived(
		folhaDeAreaTemBusca(opcoesDeArea.length, usuario?.is_admin ?? false)
	);

	function naoAutenticado(erro: unknown): boolean {
		return erro instanceof ApiClientError && erro.code === 'unauthenticated';
	}

	function maiorIdNaTela(): number {
		return projetos.reduce((maior, projeto) => Math.max(maior, projeto.id), 0);
	}

	/** Só há o que descobrir com a Situação em "Todos" e algum vigente na tela. */
	function precisaDoMapa(): boolean {
		return situacao === '' && projetos.some((projeto) => projeto.status === 'Vigente');
	}

	function guardarNaMemoria(): void {
		if (estado !== 'pronto' || paginacao === null) return;
		memoria = { chave: chaveCarregada, projetos, paginacao, mapa };
	}

	/**
	 * Lê a próxima página de atrasados até cobrir os cartões carregados.
	 * `doZero` relê desde a 1ª (volta do detalhe) sem apagar o que está na tela.
	 */
	async function completarAtraso(doZero = false): Promise<void> {
		if (!precisaDoMapa()) return;
		const ponto = doZero ? MAPA_VAZIO : mapa;
		if (!doZero && (lendoAtrasados || !faltaLerAtrasados(ponto, maiorIdNaTela()))) return;
		controleAtraso?.abort();
		const controle = new AbortController();
		controleAtraso = controle;
		lendoAtrasados = true;
		const atrasados = { ...consulta, folha: { ...folha, situacao: 'atrasado' as const } };
		try {
			const dados = await fetchProjects(
				consultaDaLista(atrasados, ponto.pagina + 1, ATRASADOS_POR_PAGINA),
				controle.signal
			);
			if (controle.signal.aborted) return;
			mapa = somarPaginaDeAtrasados(ponto, dados.projetos, dados.pagination);
			guardarNaMemoria();
		} catch {
			// Sem a lista de atrasados os cartões só ficam sem a legenda da direita.
			return;
		} finally {
			if (controleAtraso === controle) lendoAtrasados = false;
		}
		void completarAtraso();
	}

	function zerarLista(): void {
		controleMais?.abort();
		controleAtraso?.abort();
		carregandoMais = false;
		lendoAtrasados = false;
		erroAoCarregarMais = false;
		const query = consultaDaLista(consulta, 1);
		const doCache = peekProjects(query);
		projetos = doCache?.projetos ?? [];
		paginacao = doCache?.pagination ?? null;
		mapa = MAPA_VAZIO;
		estado = doCache ? 'pronto' : 'carregando';
	}

	/** Mesma consulta já na tela (voltou do detalhe): só atualiza a 1ª página. */
	function aplicarRevalidacao(primeira: Project[], nova: ProjectsListPagination): boolean {
		const junto = trocarPrimeiraPagina(projetos, primeira, nova.total_pages <= 1);
		if (junto === null || paginacao === null) return false;
		projetos = junto;
		paginacao = { ...nova, page: Math.min(paginacao.page, Math.max(1, nova.total_pages)) };
		return true;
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
			const dados = await fetchProjects(consultaDaLista(consulta, 1), controle.signal);
			if (controle.signal.aborted) return;
			opcoes = dados.options;
			onOpcoes(dados.options);
			if (!revalidando || !aplicarRevalidacao(dados.projetos, dados.pagination)) {
				projetos = dados.projetos;
				paginacao = dados.pagination;
				mapa = MAPA_VAZIO;
			}
			estado = 'pronto';
			guardarNaMemoria();
			void completarAtraso(revalidando);
		} catch (erro) {
			if (controle.signal.aborted || naoAutenticado(erro)) return;
			// Com lista na tela (revalidação), fica a lista; sem ela, o erro.
			if (projetos.length === 0) estado = 'erro';
		}
	}

	async function carregarMais(): Promise<void> {
		if (carregandoMais || estado !== 'pronto' || !temMais || paginacao === null) return;
		const controle = new AbortController();
		controleMais = controle;
		carregandoMais = true;
		erroAoCarregarMais = false;
		try {
			const dados = await fetchProjects(
				consultaDaLista(consulta, paginacao.page + 1),
				controle.signal
			);
			if (controle.signal.aborted) return;
			projetos = juntarProjetos(projetos, dados.projetos);
			paginacao = dados.pagination;
			guardarNaMemoria();
			void completarAtraso();
		} catch (erro) {
			if (controle.signal.aborted || naoAutenticado(erro)) return;
			erroAoCarregarMais = true;
		} finally {
			if (controleMais === controle) carregandoMais = false;
		}
	}

	// A lista segue a consulta (filtros + busca + área do escopo).
	$effect(() => {
		const novaChave = chave;
		untrack(() => void carregarLista(novaChave));
	});

	// Projeto criado sem sair da tela, ou importação: recarrega do começo.
	let recargaAplicada = untrack(() => recarga);
	let revisaoAplicada = get(projectsRevision);
	$effect(() => {
		const pedida = recarga;
		const revisao = $projectsRevision;
		if (pedida === recargaAplicada && revisao === revisaoAplicada) return;
		recargaAplicada = pedida;
		revisaoAplicada = revisao;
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

	// A barra de endereço acompanha os filtros (recarregar/voltar/compartilhar).
	// A 1ª passada não mexe: a URL de entrada já é a dos filtros (e o `?new=1`
	// do "Novo projeto" é tratado pela página).
	let primeiraSincronia = true;
	$effect(() => {
		const qs = buscaDaUrl(consulta, orgaoDaUrl);
		if (primeiraSincronia) {
			primeiraSincronia = false;
			return;
		}
		untrack(() => {
			try {
				replaceState(`${base}/projetos${qs}`, page.state);
			} catch {
				// replaceState exige o roteador pronto; sem ele a URL só fica para trás.
			}
		});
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
		if (temporizadorDaBusca) clearTimeout(temporizadorDaBusca);
		controleLista?.abort();
		controleMais?.abort();
		controleAtraso?.abort();
	});

	// --- Busca ---
	function aoDigitar(): void {
		if (temporizadorDaBusca) clearTimeout(temporizadorDaBusca);
		temporizadorDaBusca = setTimeout(() => (buscaAplicada = busca.trim()), ATRASO_DA_BUSCA_MS);
	}

	function aoEnviarBusca(evento: SubmitEvent): void {
		evento.preventDefault();
		if (temporizadorDaBusca) clearTimeout(temporizadorDaBusca);
		buscaAplicada = busca.trim();
		campoDeBusca?.blur();
	}

	function limparBusca(): void {
		if (temporizadorDaBusca) clearTimeout(temporizadorDaBusca);
		busca = '';
		buscaAplicada = '';
		campoDeBusca?.focus();
	}

	// --- Filtros ---
	/** Trocar a área no celular troca o escopo de área do app (o mesmo do Início). */
	function trocarArea(novaArea: number | null): void {
		if (novaArea === area) return;
		const semApenas = { ...deFora };
		delete semApenas.apenas_orgao;
		deFora = semApenas;
		orgaoDaUrl = null;
		const opcao = opcoesDeArea.find((item) => item.value === novaArea);
		selectOrgaoScope(novaArea, opcao?.sigla ?? opcao?.nome ?? null);
	}

	function escolherArea(opcao: OrgaoSelectOption | null): void {
		folhaAberta = null;
		trocarArea(opcao === null ? null : opcao.value);
	}

	function aplicarFolha(escolha: FiltrosDaFolha): void {
		folhaAberta = null;
		situacao = escolha.situacao;
		prioridade = escolha.prioridade;
		trocarArea(escolha.area);
	}

	/** "Limpar" da folha "Mais filtros": só os do desktop (Área, Situação e Prioridade ficam). */
	function limparFiltrosDeFora(): void {
		folhaAberta = null;
		deFora = semFiltrosDeFora(deFora, area);
	}

	function limparTudo(): void {
		busca = '';
		buscaAplicada = '';
		deFora = {};
		aplicarFolha({ situacao: '', prioridade: '', area: null });
	}

	function fecharFolha(): void {
		folhaAberta = null;
	}
</script>

<div class="projetos">
	<header class="topo">
		<TopoMobile titulo="Projetos" voltar={{ rotulo: 'Voltar para o Início', href: `${base}/dashboard` }} />
		<form class="busca" role="search" onsubmit={aoEnviarBusca}>
			<svg class="lupa" viewBox="0 0 20 20" width="17" height="17" aria-hidden="true">
				<circle cx="8.5" cy="8.5" r="6.2" fill="none" stroke="currentColor" stroke-width="2" />
				<path d="m13.2 13.2 4.6 4.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
			</svg>
			<input
				bind:this={campoDeBusca}
				bind:value={busca}
				oninput={aoDigitar}
				type="search"
				autocomplete="off"
				enterkeyhint="search"
				placeholder="Buscar projetos"
				aria-label="Buscar projetos"
			/>
			{#if busca}
				<button type="button" class="limpar-busca" aria-label="Limpar busca" onclick={limparBusca}>
					<svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true">
						<circle cx="10" cy="10" r="9" fill="currentColor" />
						<path
							d="m7 7 6 6m0-6-6 6"
							fill="none"
							stroke="var(--ds-color-neutral-0)"
							stroke-width="1.8"
							stroke-linecap="round"
						/>
					</svg>
				</button>
			{/if}
		</form>
		<ProjetosFiltrosLinha
			{selo}
			deFora={totalDeFora}
			area={pilulaArea}
			{situacao}
			{prioridade}
			onAjustes={() => (folhaAberta = 'filtros')}
			onDeFora={() => (folhaAberta = 'mais')}
			onArea={() => (folhaAberta = 'area')}
			onSituacao={() => (folhaAberta = 'filtros')}
			onPrioridade={() => (folhaAberta = 'filtros')}
		/>
	</header>

	<main class="conteudo">
		<p class="contagem" role="status">{total === null ? '' : textoDeProjetos(total)}</p>

		{#if estado === 'carregando'}
			<ProjetosEsqueletoMobile />
		{:else if estado === 'erro'}
			<div class="aviso" role="alert">
				<span>Não foi possível carregar os projetos.</span>
				<button type="button" class="botao-secundario" onclick={() => void carregarLista(chave, true)}>
					Tentar de novo
				</button>
			</div>
		{:else if projetos.length === 0}
			<div class="vazio">
				<p class="vazio-titulo">Nenhum projeto encontrado</p>
				{#if selo > 0 || buscaAplicada !== '' || Object.keys(deFora).length > 0}
					<button type="button" class="botao-secundario" onclick={limparTudo}>Limpar filtros</button>
				{/if}
			</div>
		{:else}
			<ul class="lista">
				{#each projetos as projeto (projeto.id)}
					<li>
						<ProjetoCartaoMobile {projeto} atrasado={atrasoDoProjeto(projeto, situacao, mapa)} />
					</li>
				{/each}
			</ul>
			{#if temMais}
				{#if erroAoCarregarMais}
					<div class="mais">
						<button type="button" class="botao-secundario" onclick={() => void carregarMais()}>
							Tentar de novo
						</button>
					</div>
				{:else}
					<div class="mais" bind:this={sentinela}>
						<span class="giro" role="status" aria-label="Carregando mais projetos"></span>
					</div>
				{/if}
			{/if}
		{/if}
	</main>

	<BarraAbasMobile
		ativa="projetos"
		rotuloMais="Novo projeto"
		maisOcupado={abrindoNovoProjeto}
		onMais={onNovoProjeto}
	/>
</div>

<ProjetosFolhaFiltros
	open={folhaAberta === 'filtros'}
	aplicados={folha}
	busca={buscaAplicada}
	{deFora}
	{prioridades}
	areas={opcoesDeArea}
	{comBuscaNaArea}
	onAplicar={aplicarFolha}
	onFechar={fecharFolha}
/>

<ProjetosFolhaMaisFiltros
	open={folhaAberta === 'mais'}
	{deFora}
	{area}
	siglaDaArea={siglaDaAreaEscolhida(area, siglaGuardada, opcoesDeArea)}
	abep={opcoes?.abep_indicadores_options ?? []}
	onLimpar={limparFiltrosDeFora}
	onFechar={fecharFolha}
/>

<InicioFolhaArea
	open={folhaAberta === 'area'}
	opcoes={opcoesDeArea}
	valor={area}
	comBusca={comBuscaNaArea}
	onEscolher={escolherArea}
	onFechar={fecharFolha}
/>

<style>
	.projetos {
		max-width: 480px;
		margin: 0 auto;
		color: var(--ds-color-neutral-900);
	}
	/* Título abaixo do desfoque da barra de status (`--topo-titulo-mobile`, kit);
	   o mesmo de Tarefas, para a troca de aba não pular o título. */
	.topo {
		padding: var(--topo-titulo-mobile) 20px 0;
	}
	.busca {
		position: relative;
		margin: 13px 0 6px;
	}
	.lupa {
		position: absolute;
		left: 12px;
		top: 50%;
		transform: translateY(-50%);
		color: var(--ds-color-neutral-400);
		pointer-events: none;
	}
	.busca input {
		width: 100%;
		height: 40px;
		padding: 0 40px 0 38px;
		border: 0;
		border-radius: 12px;
		background: var(--campo-mobile);
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
		-webkit-appearance: none;
		appearance: none;
	}
	.busca input::placeholder {
		color: var(--ds-color-neutral-400);
	}
	.busca input::-webkit-search-cancel-button,
	.busca input::-webkit-search-decoration {
		-webkit-appearance: none;
		appearance: none;
	}
	.busca input:focus {
		outline: 2px solid var(--ds-color-focus-ring);
		outline-offset: 0;
	}
	.limpar-busca {
		position: absolute;
		right: 0;
		top: 50%;
		transform: translateY(-50%);
		width: 44px;
		height: 44px;
		display: flex;
		align-items: center;
		justify-content: center;
		border: 0;
		padding: 0;
		background: transparent;
		color: var(--ds-color-neutral-400);
	}
	/* Fundo reserva a barra de abas solta (62) + 20 de folga. */
	.conteudo {
		padding: 0 20px calc(var(--menu-base) + 82px);
	}
	.contagem {
		min-height: 20px;
		margin: 10px 0 10px;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
		font-variant-numeric: tabular-nums;
	}
	.lista {
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 10px;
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
	.vazio {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 16px;
		padding: 40px 0 8px;
		text-align: center;
	}
	.vazio-titulo {
		margin: 0;
		font-size: 17px;
		line-height: 22px;
		font-weight: 600;
	}
	.botao-secundario {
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
	.botao-secundario:active {
		background: var(--ds-color-neutral-100);
	}
	.mais {
		display: flex;
		justify-content: center;
		padding: 18px 0 4px;
	}
	.giro {
		width: 22px;
		height: 22px;
		border-radius: 50%;
		border: 2.5px solid var(--ds-color-neutral-200);
		border-top-color: var(--ds-color-primary-600);
		animation: girar 0.8s linear infinite;
	}
	@keyframes girar {
		to {
			transform: rotate(360deg);
		}
	}
	.limpar-busca:focus-visible,
	.botao-secundario:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
		border-radius: 22px;
	}
	@media (prefers-reduced-motion: reduce) {
		.giro {
			animation-duration: 2.4s;
		}
	}
</style>
