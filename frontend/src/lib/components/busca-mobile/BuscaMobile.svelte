<script lang="ts">
	/**
	 * Busca Global no celular (até 767px), aberta pela lupa do topo do Início.
	 * O MESMO comportamento e os MESMOS textos da `/busca` do desktop, na forma
	 * de busca do iOS (Mobbin: ClickUp, Linktree, Manus, Todoist): campo no topo
	 * com "Cancelar" ao lado, SEM barra de abas (a busca é uma tarefa de
	 * passagem, não uma aba), o filtro de tipos numa pílula e os resultados em
	 * grupos (Projetos, Etapas, Tarefas, Eventos).
	 *
	 * Comportamento (o do desktop): `GET /api/busca` com espera de 300ms depois
	 * da última tecla, Enter busca na hora, cancela o pedido anterior, termo com
	 * menos de 2 caracteres não busca, respeita o escopo de área (`?orgao=`) e
	 * refaz a busca se ele mudar, reabre com o último resultado (SWR) e guarda
	 * `?q=`/`?types=` na URL (voltar de um resultado reabre a mesma busca). No
	 * lugar dos números de página, rolagem infinita (como a lista de Projetos).
	 * Único texto mais curto: o placeholder ("Buscar"), porque o do desktop não
	 * cabe ao lado do "Cancelar" — a frase inteira segue como nome acessível do
	 * campo e no cartão de antes de digitar.
	 *
	 * Chegando sem termo (a lupa), o campo já vem focado com o teclado de pé
	 * (`tecladoAntecipado`); voltando de um resultado, não — o teclado cobriria
	 * a lista. "Cancelar" volta pelo histórico quando a busca foi aberta por
	 * dentro do app (`interno`); senão, vai ao Início.
	 *
	 * Exemplo: `{#if $telaMobile}<BuscaMobile />{:else}…desktop…{/if}`
	 */
	import { onDestroy, untrack } from 'svelte';
	import { get } from 'svelte/store';
	import { goto, replaceState } from '$app/navigation';
	import { base } from '$app/paths';
	import { page } from '$app/state';
	import CampoBuscaMobile from '$lib/components/mobile/CampoBuscaMobile.svelte';
	import CartaoVazio from '$lib/components/mobile/CartaoVazio.svelte';
	import PilulaFiltro from '$lib/components/mobile/PilulaFiltro.svelte';
	import BuscaResultadosMobile from './BuscaResultadosMobile.svelte';
	import BuscaFolhaTipos from './BuscaFolhaTipos.svelte';
	import { entregarFocoAoCampo } from '$lib/actions/tecladoAntecipado';
	import { sombraAoRolar } from '$lib/actions/sombraAoRolar';
	import { fetchGlobalSearch, peekGlobalSearch, type GlobalSearchParams } from '$lib/api/search';
	import { getTaskDetail } from '$lib/api/taskDrawer';
	import { flash } from '$lib/stores/flash';
	import { orgaoScopeQuery } from '$lib/stores/orgaoScope';
	import {
		alternarTipoDaBusca,
		ESPERA_DA_DIGITACAO_MS,
		ITENS_POR_PAGINA_DA_BUSCA,
		rotuloDosTiposEscolhidos,
		termoBuscavel,
		textoDeReferencias,
		TIPOS_DA_BUSCA,
		tiposParaAConsulta
	} from '$lib/utils/buscaGlobal';
	import {
		buscaDaChegada,
		hrefDaBusca,
		juntarPaginasDaBusca,
		temMaisResultados,
		type DestinoDoResultado
	} from '$lib/utils/buscaMobile';
	import { mensagemDoErro, semSessao } from '$lib/utils/erroMobile';
	import { hrefDaTarefa } from '$lib/utils/tarefasPaginaMobile';
	import type { GlobalSearchData, SearchResultItem, SearchTypeKey } from '$lib/types/search';

	type EstadoDaBusca = 'ocioso' | 'buscando' | 'pronto' | 'erro';

	const ESTADO_INTERNO = { interno: true } as App.PageState;

	/** Consulta da API para o termo, os tipos e a página (com o escopo de área atual). */
	function consultaDa(termo: string, tipos: readonly SearchTypeKey[], pagina: number): GlobalSearchParams {
		return {
			q: termo.trim(),
			page: pagina,
			perPage: ITENS_POR_PAGINA_DA_BUSCA,
			types: tiposParaAConsulta(tipos),
			orgaoQuery: get(orgaoScopeQuery)
		};
	}

	// Termo e tipos da chegada pelo `location` (ver `buscaDaChegada`: ao voltar, o
	// `page.url` é o de antes do `replaceState`). Reabre com o último resultado
	// (SWR): voltar de um resultado não pisca o esqueleto.
	const { termo: termoInicial, tipos: tiposIniciais } = buscaDaChegada(
		new URLSearchParams(window.location.search)
	);
	const dadosIniciais = termoBuscavel(termoInicial)
		? peekGlobalSearch(consultaDa(termoInicial, tiposIniciais, 1))
		: null;

	let termo = $state(termoInicial);
	let tipos = $state<SearchTypeKey[]>(tiposIniciais);
	let dados = $state.raw<GlobalSearchData | null>(dadosIniciais);
	let estado = $state<EstadoDaBusca>(
		!termoBuscavel(termoInicial) ? 'ocioso' : dadosIniciais ? 'pronto' : 'buscando'
	);
	let mensagemDeErro = $state('');
	let folhaDeTipos = $state(false);
	let campo = $state<HTMLInputElement | null>(null);
	let carregandoMais = $state(false);
	let erroAoCarregarMais = $state(false);
	let tarefaAbrindo = $state<number | null>(null);
	let sentinela = $state<HTMLElement | null>(null);

	let espera: ReturnType<typeof setTimeout> | null = null;
	let pedido: AbortController | null = null;
	let pedidoDeMais: AbortController | null = null;
	/** Só a chegada sem termo foca o campo (com termo, a pessoa voltou para a lista). */
	let focarAoAbrir = !termoBuscavel(termoInicial);

	const termoMostrado = $derived(dados?.query ?? termo.trim());
	const total = $derived(estado === 'pronto' && dados ? dados.counts.total : null);
	const temMais = $derived(estado === 'pronto' && temMaisResultados(dados));

	// --- Busca (as regras do desktop) ------------------------------------------

	function pararEspera(): void {
		if (espera) clearTimeout(espera);
		espera = null;
	}

	function cancelarPedidos(): void {
		pedido?.abort();
		pedido = null;
		pedidoDeMais?.abort();
		pedidoDeMais = null;
		carregandoMais = false;
	}

	function zerar(): void {
		cancelarPedidos();
		estado = 'ocioso';
		dados = null;
		mensagemDeErro = '';
	}

	async function buscar(termoBruto: string): Promise<void> {
		pararEspera();
		if (!termoBuscavel(termoBruto)) {
			zerar();
			sincronizarUrl();
			return;
		}
		cancelarPedidos();
		const controle = new AbortController();
		pedido = controle;
		mensagemDeErro = '';
		erroAoCarregarMais = false;
		const consulta = consultaDa(termoBruto, tipos, 1);
		// Com cache da mesma consulta, mostra já e revalida em silêncio; sem, esqueleto.
		const emCache = peekGlobalSearch(consulta);
		if (emCache) dados = emCache;
		estado = emCache ? 'pronto' : 'buscando';
		try {
			const resposta = await fetchGlobalSearch(consulta, controle.signal);
			if (controle.signal.aborted) return;
			dados = resposta;
			estado = 'pronto';
			sincronizarUrl();
		} catch (falha) {
			if (controle.signal.aborted || semSessao(falha)) return;
			tratarFalhaDaBusca(mensagemDoErro(falha, 'Falha ao realizar a busca.'), emCache !== null);
		} finally {
			if (pedido === controle) pedido = null;
		}
	}

	/**
	 * Revalidação que falhou (a lista na tela é desta consulta): fica a lista e o
	 * aviso. Busca nova que falhou: o erro — a lista do termo anterior enganaria.
	 */
	function tratarFalhaDaBusca(mensagem: string, revalidando: boolean): void {
		if (revalidando && dados) {
			flash.danger(mensagem);
			estado = 'pronto';
			return;
		}
		dados = null;
		mensagemDeErro = mensagem;
		estado = 'erro';
	}

	/** A cada tecla: termo curto sai dos resultados na hora; senão, espera a digitação parar. */
	function aoDigitar(valor: string): void {
		pararEspera();
		if (!termoBuscavel(valor)) {
			zerar();
			sincronizarUrl();
			return;
		}
		espera = setTimeout(() => void buscar(valor), ESPERA_DA_DIGITACAO_MS);
	}

	function alternarTipo(tipo: SearchTypeKey): void {
		tipos = alternarTipoDaBusca(tipos, tipo);
		if (termoBuscavel(termo)) void buscar(termo);
		else sincronizarUrl();
	}

	/** Próxima página da rolagem infinita, somada à lista. */
	async function carregarMais(): Promise<void> {
		const paginacao = dados?.meta.pagination;
		if (carregandoMais || !temMais || !dados || !paginacao) return;
		const controle = new AbortController();
		pedidoDeMais = controle;
		carregandoMais = true;
		erroAoCarregarMais = false;
		try {
			const proxima = await fetchGlobalSearch(consultaDa(termo, tipos, paginacao.page + 1), controle.signal);
			if (controle.signal.aborted || !dados) return;
			dados = juntarPaginasDaBusca(dados, proxima);
		} catch (falha) {
			if (controle.signal.aborted || semSessao(falha)) return;
			erroAoCarregarMais = true;
		} finally {
			if (pedidoDeMais === controle) {
				pedidoDeMais = null;
				carregandoMais = false;
			}
		}
	}

	/** Termo e tipos na URL (sem página: a volta reabre do começo, com o cache). */
	function sincronizarUrl(): void {
		try {
			// `page.state` mantém o `interno` da chegada (o "Cancelar" depende dele).
			replaceState(hrefDaBusca(base, termo, tipos), page.state);
		} catch {
			// replaceState exige o roteador pronto; sem ele a URL só fica para trás.
		}
	}

	// --- Abrir um resultado e sair ----------------------------------------------

	function abrirResultado(item: SearchResultItem, destino: DestinoDoResultado): void {
		if (destino.tipo === 'tarefa') void abrirTarefa(item, destino.tarefaId);
		else void goto(destino.href, { state: ESTADO_INTERNO });
	}

	/** A busca não traz o projeto da tarefa: pergunta à API e abre o detalhe mobile. */
	async function abrirTarefa(item: SearchResultItem, tarefaId: number): Promise<void> {
		if (tarefaAbrindo !== null) return;
		tarefaAbrindo = tarefaId;
		try {
			const { detail } = await getTaskDetail(tarefaId);
			const projetoId = detail.project?.id ?? detail.project_id;
			if (projetoId === null || projetoId === undefined) {
				window.location.assign(item.url);
				return;
			}
			await goto(hrefDaTarefa(base, projetoId, tarefaId), { state: ESTADO_INTERNO });
		} catch (falha) {
			// Sem acesso ou sumiu: o link do servidor resolve (redirecionamentos legados e aviso).
			if (!semSessao(falha)) window.location.assign(item.url);
		} finally {
			tarefaAbrindo = null;
		}
	}

	function cancelar(): void {
		if ((page.state as { interno?: boolean }).interno) {
			history.back();
			return;
		}
		void goto(`${base}/dashboard`);
	}

	// --- Efeitos -------------------------------------------------------------------

	// Chegada com termo (voltar de um resultado, link direto): revalida a busca.
	untrack(() => {
		if (termoBuscavel(termoInicial)) void buscar(termoInicial);
	});

	// Chegada sem termo: foco no campo (o teclado já subiu no toque da lupa).
	$effect(() => {
		if (!campo || !focarAoAbrir) return;
		focarAoAbrir = false;
		entregarFocoAoCampo(campo);
	});

	// O escopo de área MUDOU de fato: refaz a busca (a 1ª passada só guarda o valor).
	let escopoAnterior: string | null = null;
	$effect(() => {
		const escopo = $orgaoScopeQuery;
		const primeiraPassada = escopoAnterior === null;
		if (escopoAnterior === escopo) return;
		escopoAnterior = escopo;
		if (primeiraPassada) return;
		untrack(() => {
			if (termoBuscavel(termo)) void buscar(termo);
		});
	});

	// Fim da lista à vista: próxima página (o observador renasce a cada página).
	$effect(() => {
		const alvo = sentinela;
		void dados;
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

	onDestroy(() => {
		pararEspera();
		cancelarPedidos();
	});
</script>

<div class="busca-mobile">
	<header class="topo" use:sombraAoRolar={'sombra'}>
		<h1 class="sr-only">Busca Global</h1>
		<div class="linha">
			<CampoBuscaMobile
				bind:valor={termo}
				bind:campo
				semMargem
				placeholder="Buscar"
				rotulo="Buscar projetos, etapas, tarefas e eventos"
				descritoPor="busca-mobile-dica"
				onDigitar={aoDigitar}
				onEnviar={() => void buscar(termo)}
			/>
			<button type="button" class="cancelar" onclick={cancelar}>Cancelar</button>
		</div>
		<p id="busca-mobile-dica" class="sr-only">Digite ao menos dois caracteres para iniciar a busca.</p>
		<div class="filtros">
			<PilulaFiltro
				rotulo={rotuloDosTiposEscolhidos(tipos)}
				ativa={tipos.length < TIPOS_DA_BUSCA.length}
				onAbrir={() => (folhaDeTipos = true)}
			/>
			{#if total !== null && total > 0}
				<span class="contagem">{textoDeReferencias(total)}</span>
			{/if}
		</div>
	</header>

	<!-- Anuncia a contagem/estado para leitores de tela (os textos do desktop). -->
	<div class="sr-only" role="status" aria-live="polite">
		{#if total !== null && total > 0}
			{textoDeReferencias(total)} para "{termoMostrado}".
		{:else if estado === 'buscando'}
			Buscando…
		{/if}
	</div>

	<main class="conteudo" aria-busy={estado === 'buscando'}>
		{#if estado === 'ocioso'}
			<CartaoVazio
				icone="busca"
				titulo="Digite um termo para buscar"
				texto="Pesquise por projetos, etapas, tarefas e eventos — ao menos dois caracteres."
			/>
		{:else if estado === 'erro'}
			<div class="aviso" role="alert">
				<span>{mensagemDeErro}</span>
				<button type="button" class="botao-secundario" onclick={() => void buscar(termo)}>Tentar de novo</button>
			</div>
		{:else if estado === 'buscando' && !dados}
			<ul class="esqueletos" aria-hidden="true">
				{#each [0, 1, 2, 3, 4] as indice (indice)}
					<li><span class="cinza larga"></span><span class="cinza curta"></span></li>
				{/each}
			</ul>
		{:else if dados && dados.counts.total === 0}
			<CartaoVazio
				icone="busca"
				titulo="Nenhuma referência encontrada"
				texto={`Nada corresponde a “${termoMostrado}”. Ajuste o termo e tente novamente.`}
			/>
		{:else if dados}
			<div class="resultados" class:revalidando={estado === 'buscando'}>
				<BuscaResultadosMobile {dados} {tarefaAbrindo} onAbrir={abrirResultado} />
			</div>
			{#if temMais}
				{#if erroAoCarregarMais}
					<div class="mais">
						<button type="button" class="botao-secundario" onclick={() => void carregarMais()}>
							Tentar de novo
						</button>
					</div>
				{:else}
					<div class="mais" bind:this={sentinela}>
						<span class="giro" role="status" aria-label="Carregando mais referências"></span>
					</div>
				{/if}
			{/if}
		{/if}
	</main>
</div>

<BuscaFolhaTipos
	open={folhaDeTipos}
	escolhidos={tipos}
	contagens={dados?.meta.type_counts}
	onAlternar={alternarTipo}
	onFechar={() => (folhaDeTipos = false)}
/>

<style>
	.busca-mobile {
		max-width: 480px;
		margin: 0 auto;
		color: var(--ds-color-neutral-900);
	}
	/* Fixo no alto ao rolar a lista, como o topo do Início (fio/sombra só com rolagem). */
	.topo {
		position: sticky;
		top: 0;
		z-index: 20;
		padding: calc(env(safe-area-inset-top) + 12px) 20px 10px;
		background: var(--fundo-mobile);
		transition: box-shadow 0.2s ease;
	}
	.topo:global(.sombra) {
		box-shadow:
			0 var(--fio-largura) 0 var(--fio-mobile),
			0 6px 16px color-mix(in srgb, var(--ds-color-neutral-900) 6%, transparent);
	}
	.linha {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	/* "Cancelar" do iOS: texto 17 primary-600, alvo de 44. */
	.cancelar {
		flex: none;
		min-height: 44px;
		margin-right: -4px;
		padding: 0 4px;
		border: 0;
		background: transparent;
		color: var(--ds-color-primary-600);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
	}
	.cancelar:active {
		opacity: 0.5;
	}
	.cancelar:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 0;
		border-radius: 8px;
	}
	.filtros {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		min-height: 44px;
		padding-top: 6px;
	}
	.contagem {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	/* Sem barra de abas: o fundo só respeita a área segura. */
	.conteudo {
		padding: 10px 20px calc(env(safe-area-inset-bottom) + 28px);
	}
	/* Revalidando com a lista antiga na tela: apaga um pouco até chegar a nova. */
	.resultados {
		transition: opacity 0.15s ease;
	}
	.resultados.revalidando {
		opacity: 0.55;
	}
	.esqueletos {
		margin: 0;
		padding: 0;
		list-style: none;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
	}
	.esqueletos li {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 14px 16px;
	}
	.cinza {
		display: block;
		height: 14px;
		border-radius: 4px;
		background: var(--ds-color-neutral-100);
	}
	.cinza.larga {
		width: 78%;
		height: 17px;
	}
	.cinza.curta {
		width: 42%;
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
	.botao-secundario:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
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
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}
	@media (prefers-reduced-motion: reduce) {
		.topo,
		.resultados {
			transition: none;
		}
		.giro {
			animation-duration: 2.4s;
		}
	}
</style>
