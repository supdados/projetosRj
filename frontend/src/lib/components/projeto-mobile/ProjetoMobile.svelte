<script lang="ts">
	/**
	 * Detalhe do projeto no celular (até 767px), no desenho aprovado: cabeçalho
	 * (voltar, favorito, "⋯" das ações em `ProjetoAcoesMobile`, título, área), controle segmentado Resumo | Etapas N |
	 * Tarefas N (que também troca deslizando o conteúdo, `AbasDeslizantes`), o detalhe da etapa, o detalhe da tarefa, o menu do "+" e as
	 * folhas de Nova etapa, Nova tarefa e Importar modelo (`ImportarModeloFolha`).
	 *
	 * Estado na URL (`utils/projetoMobileVista.ts`): `?aba=`, `?etapa=<id>` e
	 * `?tarefa=<id>` — o voltar do navegador e o link direto funcionam. Abrir um
	 * detalhe empilha a URL; trocar de aba só substitui.
	 *
	 * Dados: o MESMO detalhe da página (`GET /api/projetos/<id>/detalhe`, com o
	 * cache SWR dela). As mutações chamam os endpoints do desktop e pedem
	 * `onRecarregar` (a cascata de datas e os derivados são do servidor).
	 * Sem cache, `ProjetoEsqueleto` guarda o lugar da tela até o detalhe chegar.
	 * Permissões: só quem edita (`permissions.can_edit`) e com o projeto fora de
	 * Finalizado vê as ações de criar e mudar (`projetoEditavel`, o inverso do
	 * `fieldsLocked` do desktop). Para os outros o "+" da barra nem aparece, como
	 * o desktop esconde "Adicionar nova etapa"; enquanto o detalhe carrega ele
	 * fica parado (`estadoDoMaisDoProjeto`).
	 *
	 * A Observação em tela cheia e o documento aberto são camadas: entram no
	 * histórico com a mesma URL (`pushState`, `page.state.camada`), e o voltar do
	 * aparelho fecha a camada em vez de sair do projeto.
	 */
	import { tick, untrack } from 'svelte';
	import { afterNavigate, goto, pushState } from '$app/navigation';
	import { base } from '$app/paths';
	import { page } from '$app/state';
	import BarraAbasMobile from '$lib/components/mobile/BarraAbasMobile.svelte';
	import TopoMobile from '$lib/components/mobile/TopoMobile.svelte';
	import ControleSegmentado from '$lib/components/mobile/ControleSegmentado.svelte';
	import AbasDeslizantes from '$lib/components/mobile/AbasDeslizantes.svelte';
	import ProjetoCabecalho from './ProjetoCabecalho.svelte';
	import ProjetoAcoesMobile from './ProjetoAcoesMobile.svelte';
	import ProjetoEsqueleto from './ProjetoEsqueleto.svelte';
	import ProjetoResumo from './ProjetoResumo.svelte';
	import ProjetoEtapasAba from './ProjetoEtapasAba.svelte';
	import EtapaMobile from './EtapaMobile.svelte';
	import MenuCriarProjeto from './MenuCriarProjeto.svelte';
	import NovaEtapaFolha from './NovaEtapaFolha.svelte';
	import ImportarModeloFolha from './ImportarModeloFolha.svelte';
	import ProjetoTarefasAba from './ProjetoTarefasAba.svelte';
	import TarefaMobile from './TarefaMobile.svelte';
	import NovaTarefaFolha from './NovaTarefaFolha.svelte';
	import ObservacaoTelaCheia from './ObservacaoTelaCheia.svelte';
	import DocumentoFolha from './DocumentoFolha.svelte';
	import { anteciparTeclado } from '$lib/actions/tecladoAntecipado';
	import {
		fetchColecaoProjetos,
		fetchColecoes,
		peekColecaoProjetos,
		peekColecoes,
		toggleFavorito
	} from '$lib/api/collections';
	import { avisoMobile } from '$lib/stores/avisoMobile';
	import { avisoDaImportacao } from '$lib/utils/previaImportarModelo';
	import { flash } from '$lib/stores/flash';
	import { hojeIsoUtc } from '$lib/utils/situacaoMobile';
	import { codigosDasEtapas, etapasDoFluxo, posicaoDaEtapa } from '$lib/utils/etapasMobile';
	import { codigoDaEtapaNoProjeto, etapasVizinhas } from '$lib/utils/topoDoDetalheMobile';
	import { etapasParaNovaTarefa } from '$lib/utils/tarefasPaginaMobile';
	import { estadoDoMaisDoProjeto, projetoEditavel } from '$lib/utils/permissaoDoProjetoMobile';
	import {
		buscaDaVista,
		lembrarOrigemDoVoltar,
		lerVista,
		origemDoVoltar,
		origemLembradaDoVoltar,
		telaSemDados,
		type AbaDoProjeto,
		type VistaDoProjeto
	} from '$lib/utils/projetoMobileVista';
	import { siglaDaAreaDoCartao } from '$lib/utils/projetosMobile';
	import { mensagemDoErro, semSessao } from '$lib/utils/erroMobile';
	import { DocumentosDoProjeto } from '$lib/documentos/documentosDoProjeto.svelte';
	import type { DocumentoDoProjeto } from '$lib/documentos/tipos';
	import { documentoVazio } from '$lib/observacao/documento';
	import { etapaDaMencao, itensDeMencao } from '$lib/observacao/itens';
	import { destacarMencao } from '$lib/observacao/mencoesNaTela';
	import { ObservacaoViva } from '$lib/observacao/observacaoViva.svelte';
	import type { ObservacaoSalva, RefDaMencao } from '$lib/observacao/tipos';
	import type { ProjectDetailData } from '$lib/types/projectDetail';

	interface Props {
		projetoId: number;
		/** Detalhe deste projeto; `null` enquanto carrega (ou se falhou sem cache). */
		dados: ProjectDetailData | null;
		estado: 'loading' | 'ready' | 'error';
		mensagemDeErro: string;
		onTentarDeNovo: () => void;
		/** Re-busca o detalhe depois de uma mutação. */
		onRecarregar: () => Promise<void>;
		/** A Observação foi gravada: a página guarda o texto novo. */
		onObservacaoSalva: (salva: ObservacaoSalva) => void;
		onDocumentosMudaram: (lista: DocumentoDoProjeto[]) => void;
	}

	let {
		projetoId,
		dados,
		estado,
		mensagemDeErro,
		onTentarDeNovo,
		onRecarregar,
		onObservacaoSalva,
		onDocumentosMudaram
	}: Props = $props();

	/** Quanto tempo a etapa recém-criada fica destacada (o aviso some em 4s). */
	const DESTAQUE_MS = 6000;
	const hojeIso = hojeIsoUtc();
	const ABAS = [
		{ valor: 'resumo', rotulo: 'Resumo' },
		{ valor: 'etapas', rotulo: 'Etapas' },
		{ valor: 'tarefas', rotulo: 'Tarefas' }
	] as const;

	const vista = $derived(lerVista(page.url.searchParams));
	const projeto = $derived(dados?.project ?? null);
	const podeEditar = $derived(dados !== null && projetoEditavel(dados));
	const estadoDoMais = $derived(estadoDoMaisDoProjeto(dados));
	const etapas = $derived(dados ? etapasDoFluxo(dados.etapas) : []);
	const etapaAberta = $derived(
		vista.etapaId === null || !dados ? null : (dados.etapas.find((e) => e.id === vista.etapaId) ?? null)
	);
	// A área responsável, como no cartão da lista (o texto antigo de órgão só sem ela).
	const area = $derived(projeto ? siglaDaAreaDoCartao(projeto) : '');
	// Código de cada etapa ("114.3"), contado sobre TODAS, como a tabela do desktop.
	const codigos = $derived(dados ? codigosDasEtapas(projetoId, dados.etapas) : new Map<number, string>());
	const etapasParaTarefa = $derived(dados ? etapasParaNovaTarefa(projetoId, dados.etapas) : []);
	// Setas ‹ › do detalhe da etapa: vizinhas entre as etapas de fluxo (a conta do "10 de 14").
	const vizinhasDaAberta = $derived.by(() => {
		if (!etapaAberta || !dados) return null;
		const vizinhas = etapasVizinhas(etapas, etapaAberta.id);
		if (!vizinhas) return null;
		const comCodigo = (alvo: { id: number } | null) =>
			alvo ? { id: alvo.id, codigo: codigoDaEtapaNoProjeto(projetoId, dados.etapas, alvo.id) } : null;
		return { anterior: comCodigo(vizinhas.anterior), proxima: comCodigo(vizinhas.proxima) };
	});

	let favorito = $state<boolean | null>(null);
	let favoritando = $state(false);
	let totalDeTarefas = $state<number | null>(null);
	let versaoTarefas = $state(0);
	let menuCriar = $state(false);
	let acoesAbertas = $state(false);
	let acoesDoProjeto = $state<ProjetoAcoesMobile>();
	let novaEtapaAberta = $state(false);
	let importarAberto = $state(false);
	let novaTarefa = $state<{ etapaId: number | null } | null>(null);
	let destaqueId = $state<number | null>(null);
	let destaqueTimer: ReturnType<typeof setTimeout> | null = null;

	// --- Navegação (a URL é a fonte do que está na tela) --------------------

	function irPara(mudancas: Partial<VistaDoProjeto>, substituir = false): Promise<void> {
		const url = `${page.url.pathname}${buscaDaVista(page.url.searchParams, mudancas)}`;
		if (substituir) return goto(url, { replaceState: true, noScroll: true, keepFocus: true });
		// Marca a entrada como aberta daqui: o "voltar" do detalhe pode usar o histórico.
		return goto(url, { state: { interno: true } as App.PageState });
	}

	function escolherAba(aba: AbaDoProjeto): Promise<void> {
		return irPara({ aba }, true);
	}

	/** "Ver todas" do Resumo: a aba Etapas do alto, onde o mesmo grupo vem primeiro. */
	async function verTodasAsEtapas(): Promise<void> {
		await irPara({ aba: 'etapas' }, true);
		window.scrollTo(0, 0);
		// A linha tocada saiu da tela com o foco: ele segue na aba aberta.
		document.querySelector<HTMLElement>('[aria-controls="projeto-aba-etapas"]')?.focus({ preventScroll: true });
	}

	function abrirEtapa(etapaId: number): void {
		menuCriar = false;
		void irPara({ etapaId, tarefaId: null });
	}

	function abrirTarefa(tarefaId: number): void {
		menuCriar = false;
		void irPara({ tarefaId });
	}

	/**
	 * Setas ‹ › do detalhe da etapa: TROCA a entrada (não empilha), mantendo o
	 * estado dela — o voltar sai das etapas de uma vez, para onde a pessoa veio.
	 */
	function trocarDeEtapa(etapaId: number): void {
		const url = `${page.url.pathname}${buscaDaVista(page.url.searchParams, { etapaId, tarefaId: null })}`;
		void goto(url, { replaceState: true, state: page.state });
	}

	/** Pé do detalhe da tarefa sem etapa: o Resumo do projeto. */
	function abrirResumoDoProjeto(): void {
		void irPara({ aba: 'resumo', etapaId: null, tarefaId: null });
	}

	// Origem do "voltar" do cabeçalho: a 1ª navegação que montou esta tela diz de
	// onde a pessoa veio (coleção, Início, Tarefas…). Abas/etapa/tarefa e as
	// subpáginas do mesmo projeto (Histórico) não mudam a origem: a tela é montada
	// de novo ao voltar delas, então a origem fica lembrada por projeto. Sem
	// origem o voltar vai para a lista de Projetos.
	let origemDefinida = false;
	let voltarPara = $state<string | null>(null);
	afterNavigate(({ from, type }) => {
		if (origemDefinida) return;
		origemDefinida = true;
		const anterior = origemLembradaDoVoltar(projetoId);
		voltarPara = type === 'enter' ? null : origemDoVoltar(from?.url ?? null, projetoId, base, anterior);
		lembrarOrigemDoVoltar(projetoId, voltarPara);
	});
	const hrefDoVoltar = $derived(voltarPara ?? `${base}/projetos`);

	/** Volta do detalhe: pelo histórico quando veio daqui; senão, troca a URL (link direto). */
	function voltarDoDetalhe(): void {
		if ((page.state as { interno?: boolean }).interno) {
			history.back();
			return;
		}
		void irPara(vista.tarefaId !== null ? { tarefaId: null } : { etapaId: null }, true);
	}

	// --- Observação e Documentos ------------------------------------------------

	/** Tempo do "Desfazer" depois de excluir um documento. */
	const DESFAZER_MS = 7000;

	/** O recado sem "Desfazer" é sempre uma recusa ou falha: vai para o aviso de erro. */
	function avisar(texto: string, desfazer?: () => void): void {
		if (!desfazer) {
			flash.danger(texto);
			return;
		}
		avisoMobile.mostrar({ texto, acao: { rotulo: 'Desfazer', aoTocar: desfazer }, duracaoMs: DESFAZER_MS });
	}

	/** Uma gravação que termina depois de trocar de projeto não pode cair no novo. */
	function criarConteudo(id: number): { id: number; viva: ObservacaoViva; documentos: DocumentosDoProjeto } {
		const seForEste = <T,>(entregar: (valor: T) => void) => (valor: T): void => {
			if (id === projetoId) entregar(valor);
		};
		return {
			id,
			viva: new ObservacaoViva({ projetoId: id, aoSalvar: seForEste((salva) => onObservacaoSalva(salva)) }),
			documentos: new DocumentosDoProjeto({
				projetoId: id,
				avisar,
				aoMudar: seForEste((lista) => onDocumentosMudaram(lista))
			})
		};
	}

	let conteudo = $state.raw(untrack(() => criarConteudo(projetoId)));
	const itens = $derived(dados ? itensDeMencao(dados) : []);

	$effect.pre(() => {
		const id = projetoId;
		const atual = dados;
		untrack(() => {
			if (conteudo.id !== id) {
				conteudo.viva.destruir();
				conteudo = criarConteudo(id);
			}
			if (atual?.project.id !== id) return;
			conteudo.viva.receber(atual.project);
			conteudo.documentos.receber(atual.documentos ?? []);
		});
	});

	$effect(() => () => conteudo.viva.destruir());

	// --- Camadas: Observação em tela cheia e documento aberto ---------------------

	interface EstadoDaCamada {
		camada?: 'observacao' | 'documento';
		documentoId?: number;
	}

	const camada = $derived(page.state as EstadoDaCamada);
	const noResumoDoProjeto = $derived(dados !== null && vista.tarefaId === null && etapaAberta === null);
	const observacaoAberta = $derived(
		camada.camada === 'observacao' &&
			noResumoDoProjeto &&
			(podeEditar || !documentoVazio(conteudo.viva.doc))
	);
	const documentoAberto = $derived(
		camada.camada === 'documento'
			? (conteudo.documentos.lista.find((d) => d.id === camada.documentoId) ?? null)
			: null
	);

	let cobriu = $state(false);
	/** A tela cheia tapou tudo: a página de trás sai do layout. */
	const paginaCoberta = $derived(observacaoAberta && cobriu);
	/** O toque que abriu a tela cheia; `null` quando ela volta pelo histórico. */
	let abertura = $state.raw<{ comTeclado: boolean; quemAbriu: Element | null } | null>(null);

	function empilhar(nova: EstadoDaCamada): void {
		pushState('', { ...page.state, ...nova } as App.PageState);
	}

	function abrirObservacao(): void {
		if (camada.camada) return;
		const comTeclado = podeEditar && documentoVazio(conteudo.viva.doc);
		abertura = { comTeclado, quemAbriu: document.activeElement };
		avisoMobile.fechar();
		// O iPhone só abre o teclado dentro do toque, e o editor ainda vai chegar.
		if (comTeclado) anteciparTeclado();
		empilhar({ camada: 'observacao' });
	}

	function abrirDocumento(documentoId: number): void {
		if (!camada.camada) empilhar({ camada: 'documento', documentoId });
	}

	let fechando: Promise<void> | null = null;

	/** Fecha pelo histórico, como o gesto de voltar; resolve com a página de volta na tela. */
	function fecharCamada(): Promise<void> {
		if (!camada.camada) return Promise.resolve();
		fechando ??= new Promise<void>((resolver) => {
			window.addEventListener('popstate', () => resolver(), { once: true });
			history.back();
		})
			.then(tick)
			.finally(() => (fechando = null));
		return fechando;
	}

	// A página some atrás da tela cheia e volta à mesma rolagem quando ela fecha.
	$effect(() => {
		if (!observacaoAberta) return;
		const rolagem = window.scrollY;
		return () => {
			const quemAbriu = untrack(() => abertura?.quemAbriu);
			cobriu = false;
			abertura = null;
			// Depois de a página voltar ao layout: antes disso não há para onde rolar.
			void tick().then(() => {
				window.scrollTo({ top: rolagem, behavior: 'instant' });
				if (!(quemAbriu instanceof HTMLElement) || quemAbriu === document.body) return;
				quemAbriu.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
			});
		};
	});

	async function excluirDocumento(documento: DocumentoDoProjeto): Promise<void> {
		await fecharCamada();
		await conteudo.documentos.excluir(documento);
	}

	/**
	 * Toque numa menção: documento e tarefa abrem; etapa, e data ou responsável dela, abrem a etapa (a
	 * concluída fica num grupo recolhido); o resto é destacado no Resumo.
	 */
	async function irParaMencao(ref: RefDaMencao): Promise<void> {
		await fecharCamada();
		if (!dados) return;
		if (ref.tipo === 'documento') return abrirDocumento(Number(ref.id));
		if (ref.tipo === 'tarefa') return abrirTarefa(Number(ref.id));
		const etapaId = etapaDaMencao(dados, ref);
		if (etapaId !== null) return abrirEtapa(etapaId);
		destacarMencao(document, ref);
	}

	// --- Favorito (coleção de sistema "Favoritos") ----------------------------

	async function carregarFavorito(id: number): Promise<void> {
		const colecoes = peekColecoes() ?? (await fetchColecoes());
		const favoritos = colecoes.find((colecao) => colecao.tipo === 'favoritos');
		if (!favoritos || favoritos.projetos === 0) {
			favorito = false;
			return;
		}
		const emCache = peekColecaoProjetos(favoritos.id);
		if (emCache) favorito = emCache.projetos.some((linha) => linha.id === id);
		const atual = await fetchColecaoProjetos(favoritos.id);
		favorito = atual.projetos.some((linha) => linha.id === id);
	}

	$effect(() => {
		const id = projetoId;
		favorito = null;
		// Sem o estado real a estrela fica desativada (alternar às cegas inverteria errado).
		carregarFavorito(id).catch(() => undefined);
	});

	async function alternarFavorito(): Promise<void> {
		if (favorito === null || favoritando) return;
		const antes = favorito;
		favorito = !antes;
		favoritando = true;
		try {
			favorito = await toggleFavorito(projetoId);
		} catch (falha) {
			favorito = antes;
			if (!semSessao(falha)) flash.danger(mensagemDoErro(falha, 'Falha ao atualizar o favorito.'));
		} finally {
			favoritando = false;
		}
	}

	// --- Criar (menu do "+", Nova etapa, Nova tarefa) -------------------------

	function alternarMenuCriar(): void {
		menuCriar = !menuCriar;
	}

	function abrirNovaEtapa(): void {
		menuCriar = false;
		if (podeEditar) novaEtapaAberta = true;
	}

	/** "Importar modelo" do "⋯" e do vazio da aba Etapas (no desktop, o botão da seção Etapas). */
	function abrirImportarModelo(): void {
		if (podeEditar) importarAberto = true;
	}

	/** Como o desktop: fecha, recarrega e conta as etapas criadas; daqui vai para elas. */
	async function aoImportarModelo(criadas: number): Promise<void> {
		importarAberto = false;
		await onRecarregar();
		if (vista.aba !== 'etapas') await irPara({ aba: 'etapas' }, true);
		avisoMobile.mostrar({ texto: avisoDaImportacao(criadas) });
	}

	function abrirNovaTarefa(etapaId: number | null): void {
		menuCriar = false;
		if (podeEditar) novaTarefa = { etapaId };
	}

	function destacar(etapaId: number): void {
		destaqueId = etapaId;
		if (destaqueTimer) clearTimeout(destaqueTimer);
		destaqueTimer = setTimeout(() => (destaqueId = null), DESTAQUE_MS);
		void tick().then(() => {
			const linha = document.querySelector(`[data-etapa-id="${etapaId}"]`);
			const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			linha?.scrollIntoView({ block: 'center', behavior: suave ? 'smooth' : 'auto' });
		});
	}

	async function aoCriarEtapa(etapaId: number): Promise<void> {
		novaEtapaAberta = false;
		await onRecarregar();
		await irPara({ aba: 'etapas', etapaId: null, tarefaId: null }, true);
		destacar(etapaId);
		avisoMobile.mostrar({
			texto: 'Etapa adicionada',
			acao: { rotulo: 'Ver', aoTocar: () => abrirEtapa(etapaId) }
		});
	}

	/** O aviso "Tarefa adicionada" sai da própria `NovaTarefaFolha`. */
	function aoCriarTarefa(): void {
		novaTarefa = null;
		versaoTarefas += 1;
		void onRecarregar();
	}

	function aoMudarTarefa(): void {
		versaoTarefas += 1;
		void onRecarregar();
	}

	$effect(() => () => {
		if (destaqueTimer) clearTimeout(destaqueTimer);
	});
</script>

{#if !dados && telaSemDados(vista, estado) === 'projeto'}
	<div class="tela">
		<ProjetoEsqueleto {projetoId} aba={vista.aba} {hrefDoVoltar} />
	</div>
{:else if !dados}
	<!-- Falha, ou link que abre direto numa etapa ou tarefa: o formato do Resumo não serve. -->
	<div class="tela">
		<TopoMobile titulo={estado === 'error' ? 'Projeto' : null} voltar={{ rotulo: 'Voltar', href: hrefDoVoltar }} />
		{#if estado === 'error'}
			<div class="falha" role="alert">
				<p>{mensagemDeErro || 'Não foi possível carregar o projeto.'}</p>
				<button type="button" class="tentar" onclick={onTentarDeNovo}>Tentar de novo</button>
			</div>
		{:else}
			<p class="sr-only" role="status">Carregando projeto…</p>
		{/if}
	</div>
{:else if vista.tarefaId !== null}
	<TarefaMobile
		tarefaId={vista.tarefaId}
		{projetoId}
		projetoTitulo={dados.project.titulo}
		etapasDoProjeto={dados.etapas}
		onVoltar={voltarDoDetalhe}
		onMudou={aoMudarTarefa}
		onAbrirEtapa={abrirEtapa}
		onAbrirProjeto={abrirResumoDoProjeto}
	/>
{:else if etapaAberta}
	<div class="tela">
		{#key etapaAberta.id}
			<EtapaMobile
				{projetoId}
				projetoTitulo={dados.project.titulo}
				etapa={etapaAberta}
				posicao={posicaoDaEtapa(dados.etapas, etapaAberta.id)}
				codigo={codigoDaEtapaNoProjeto(projetoId, dados.etapas, etapaAberta.id)}
				vizinhas={vizinhasDaAberta}
				{hojeIso}
				{podeEditar}
				{versaoTarefas}
				onVoltar={voltarDoDetalhe}
				onAbrirTarefa={abrirTarefa}
				onNovaTarefa={abrirNovaTarefa}
				{onRecarregar}
				onTrocarDeEtapa={trocarDeEtapa}
			/>
		{/key}
	</div>
{:else}
	<section class="tela" aria-labelledby="projeto-mobile-titulo" hidden={paginaCoberta}>
		<ProjetoCabecalho
			{projetoId}
			titulo={dados.project.titulo}
			{area}
			{favorito}
			voltarPara={hrefDoVoltar}
			onFavoritar={alternarFavorito}
			onAcoes={() => (acoesAbertas = true)}
		/>
		<div class="segmentos">
			<ControleSegmentado
				rotulo="Seções do projeto"
				controla="projeto-aba"
				valor={vista.aba}
				onEscolher={escolherAba}
				itens={[
					ABAS[0],
					{ ...ABAS[1], contagem: etapas.length },
					{ ...ABAS[2], contagem: totalDeTarefas }
				]}
			/>
		</div>

		<AbasDeslizantes controla="projeto-aba" abas={ABAS} valor={vista.aba} onEscolher={escolherAba}>
			{#snippet painel(aba, montada)}
				{#if aba === 'tarefas'}
					<!-- Sempre montada (escondida fora da aba) para o número "Tarefas N" chegar. -->
					<ProjetoTarefasAba
						{projetoId}
						onAbrirTarefa={abrirTarefa}
						onNovaTarefa={() => abrirNovaTarefa(null)}
						podeCriar={podeEditar}
						versao={versaoTarefas}
						onContagem={(_abertas, total) => (totalDeTarefas = total)}
						{codigos}
					/>
				{:else if montada && aba === 'resumo'}
					<ProjetoResumo
						{dados}
						{codigos}
						{hojeIso}
						onAbrirEtapa={abrirEtapa}
						onVerTodas={() => void verTodasAsEtapas()}
						onRelacionados={() => acoesDoProjeto?.abrirRelacionados()}
						{podeEditar}
						viva={conteudo.viva}
						documentos={conteudo.documentos}
						{itens}
						coberto={paginaCoberta}
						onAbrirObservacao={abrirObservacao}
						onAbrirDocumento={abrirDocumento}
						onMencao={(ref) => void irParaMencao(ref)}
					/>
				{:else if montada}
					<ProjetoEtapasAba
						etapas={dados.etapas}
						{codigos}
						{hojeIso}
						podeCriar={podeEditar}
						{destaqueId}
						onNovaEtapa={abrirNovaEtapa}
						onAbrirEtapa={abrirEtapa}
						onImportarModelo={abrirImportarModelo}
					/>
				{/if}
			{/snippet}
		</AbasDeslizantes>
	</section>
{/if}

<!-- Some nos detalhes da etapa e da tarefa: o rodapé é do botão do próximo
     passo (desenho 1C). Sem permissão de criar, sem "+" (como no desktop). -->
<BarraAbasMobile
	ativa="projetos"
	rotuloMais="Criar no projeto"
	oculta={paginaCoberta || (dados !== null && (vista.tarefaId !== null || etapaAberta !== null))}
	maisAberto={menuCriar}
	maisOcupado={estadoDoMais === 'carregando'}
	onMais={estadoDoMais === 'escondido' ? undefined : alternarMenuCriar}
/>

<MenuCriarProjeto
	aberto={menuCriar}
	podeNovaTarefa={podeEditar}
	podeNovaEtapa={podeEditar}
	onNovaTarefa={() => abrirNovaTarefa(etapaAberta && !etapaAberta.done ? etapaAberta.id : null)}
	onNovaEtapa={abrirNovaEtapa}
	onFechar={() => (menuCriar = false)}
/>

{#if dados}
	<NovaEtapaFolha
		open={novaEtapaAberta}
		{projetoId}
		projetoTitulo={dados.project.titulo}
		{etapas}
		{codigos}
		onFechar={() => (novaEtapaAberta = false)}
		onCriada={aoCriarEtapa}
	/>
	<ImportarModeloFolha
		open={importarAberto}
		{projetoId}
		projetoTitulo={dados.project.titulo}
		onFechar={() => (importarAberto = false)}
		onImportado={aoImportarModelo}
	/>
	<ProjetoAcoesMobile
		bind:this={acoesDoProjeto}
		aberta={acoesAbertas}
		{projetoId}
		{dados}
		onFechar={() => (acoesAbertas = false)}
		{onRecarregar}
		gravarObservacao={() => conteudo.viva.tentarDeNovo()}
		onImportarModelo={abrirImportarModelo}
	/>
	<NovaTarefaFolha
		open={novaTarefa !== null}
		{projetoId}
		projetoTitulo={dados.project.titulo}
		etapaId={novaTarefa?.etapaId ?? null}
		etapas={etapasParaTarefa}
		onFechar={() => (novaTarefa = null)}
		onCriada={aoCriarTarefa}
	/>
	<DocumentoFolha
		documento={documentoAberto}
		onFechar={() => void fecharCamada()}
		onExcluir={(documento) => void excluirDocumento(documento)}
	/>
	{#if observacaoAberta}
		<ObservacaoTelaCheia
			viva={conteudo.viva}
			{itens}
			{podeEditar}
			comTeclado={abertura?.comTeclado ?? false}
			animar={abertura !== null}
			onCobriu={() => (cobriu = true)}
			onFechar={() => void fecharCamada()}
			onMencao={(ref) => void irParaMencao(ref)}
		/>
	{/if}
{/if}

<style>
	/* A página rola o documento (shell mobile); o fim fica livre da barra de abas. */
	.tela {
		max-width: 480px;
		margin: 0 auto;
		padding: var(--topo-titulo-mobile) 20px calc(var(--menu-base, 12px) + 82px + 16px);
		color: var(--ds-color-neutral-900);
	}
	.segmentos {
		margin: 16px 0;
	}
	.falha {
		margin-top: 32px;
		text-align: center;
	}
	.falha p {
		margin: 0;
		font-size: 17px;
		line-height: 22px;
		color: var(--ds-color-neutral-600);
	}
	.tentar {
		min-height: 44px;
		margin-top: 12px;
		padding: 0 16px;
		border: 0;
		border-radius: 22px;
		background: var(--ds-color-primary-600);
		color: var(--ds-color-neutral-0);
		font: inherit;
		font-size: 17px;
		font-weight: 600;
	}
	.tentar:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
</style>
