<script lang="ts">
	/**
	 * Histórico do projeto no celular (`/projetos/<id>/historico`, até 767px):
	 * o drawer de histórico do desktop (`ProjectHistoryDrawer`) com o MESMO
	 * conteúdo e os MESMOS textos, como página própria na linguagem mobile.
	 *
	 * - Topo: voltar ao detalhe do projeto, o nome do projeto e o título
	 *   "Histórico do projeto"; com eventos, a busca "Buscar no histórico…", as
	 *   pílulas "Tipo de evento" e "Período" (folhas com as opções dos selects
	 *   do desktop) e a contagem "N eventos".
	 * - Lista: agrupada por dia (Hoje/Ontem/data), um cartão por dia
	 *   (`HistoricoListaMobile`); cresce ao rolar.
	 * - Sem barra de abas: é um detalhe dentro do projeto, como os da etapa e
	 *   da tarefa, e não há o que criar daqui.
	 *
	 * Dados: `GET /api/projetos/<id>/historico` (tudo de uma vez, como no
	 * desktop); os filtros são client-side, com as regras de
	 * `$lib/utils/historicoMobile`.
	 *
	 * Exemplo: `{#if $telaMobile}<HistoricoMobile projetoId={7} />{/if}`
	 */
	import { onDestroy } from 'svelte';
	import { afterNavigate, goto } from '$app/navigation';
	import { base } from '$app/paths';
	import { fetchProjectHistory } from '$lib/api/history';
	import { semSessao } from '$lib/utils/erroMobile';
	import {
		EVENTOS_POR_VEZ,
		FILTROS_SEM_ESCOLHA,
		OPCOES_DE_PERIODO,
		OPCOES_DE_TIPO,
		agruparEventosPorDia,
		erroDoHistorico,
		filtrarEventos,
		proximoLimiteDeEventos,
		rotuloDaPilulaDePeriodo,
		rotuloDaPilulaDeTipo,
		textoDaContagemDeEventos,
		voltaPeloHistorico,
		type ErroDoHistorico,
		type PeriodoDoFiltro,
		type TipoDoFiltro
	} from '$lib/utils/historicoMobile';
	import type { HistoryEntry } from '$lib/types/history';
	import BotaoIconeMobile from '$lib/components/mobile/BotaoIconeMobile.svelte';
	import CampoBuscaMobile from '$lib/components/mobile/CampoBuscaMobile.svelte';
	import CartaoVazio from '$lib/components/mobile/CartaoVazio.svelte';
	import PilulaFiltro from '$lib/components/mobile/PilulaFiltro.svelte';
	import HistoricoEsqueleto from './HistoricoEsqueleto.svelte';
	import HistoricoFolhaEscolha from './HistoricoFolhaEscolha.svelte';
	import HistoricoListaMobile from './HistoricoListaMobile.svelte';

	interface Props {
		projetoId: number;
	}

	let { projetoId }: Props = $props();

	type Estado = 'carregando' | 'pronto' | 'erro';

	let estado = $state<Estado>('carregando');
	let historico = $state.raw<HistoryEntry[]>([]);
	let tituloDoProjeto = $state<string | null>(null);
	let erro = $state<ErroDoHistorico | null>(null);
	/** "Agora" do carregamento: base de Hoje/Ontem e da janela do período. */
	let agora = $state(new Date());
	let controle: AbortController | null = null;

	let busca = $state(FILTROS_SEM_ESCOLHA.busca);
	let tipo = $state<TipoDoFiltro>(FILTROS_SEM_ESCOLHA.tipo);
	let periodo = $state<PeriodoDoFiltro>(FILTROS_SEM_ESCOLHA.periodo);
	let folha = $state<'tipo' | 'periodo' | null>(null);
	let limite = $state(EVENTOS_POR_VEZ);

	const filtrados = $derived(filtrarEventos(historico, { busca, tipo, periodo }, agora));
	const grupos = $derived(agruparEventosPorDia(filtrados.slice(0, limite), agora));
	const comEventos = $derived(estado === 'pronto' && historico.length > 0);
	/** Busca e pílulas já no carregando (a lista não pula quando chega); somem no vazio e no erro, como no desktop. */
	const mostrarFiltros = $derived(estado === 'carregando' || comEventos);

	async function carregar(): Promise<void> {
		controle?.abort();
		const atual = new AbortController();
		controle = atual;
		estado = 'carregando';
		erro = null;
		try {
			const dados = await fetchProjectHistory(projetoId, atual.signal);
			if (atual.signal.aborted) return;
			agora = new Date();
			historico = dados.history;
			tituloDoProjeto = dados.project.titulo;
			estado = 'pronto';
		} catch (falha) {
			if (atual.signal.aborted || semSessao(falha)) return;
			erro = erroDoHistorico(falha);
			estado = 'erro';
		}
	}

	void carregar();
	onDestroy(() => controle?.abort());

	// Veio do detalhe deste projeto (o "⋯" de lá)? Então o voltar usa o
	// histórico do navegador e devolve a mesma aba e rolagem.
	let voltarPelaPilha = false;
	let origemDefinida = false;
	afterNavigate(({ from, type }) => {
		if (origemDefinida) return;
		origemDefinida = true;
		voltarPelaPilha = voltaPeloHistorico(from?.url.pathname ?? null, type, projetoId, base);
	});

	function voltar(): void {
		if (voltarPelaPilha) {
			history.back();
			return;
		}
		void goto(`${base}/projetos/${projetoId}`, { replaceState: true });
	}

	// Filtro novo recomeça a lista do primeiro lote.
	function escolherTipo(novo: TipoDoFiltro): void {
		folha = null;
		tipo = novo;
		limite = EVENTOS_POR_VEZ;
	}

	function escolherPeriodo(novo: PeriodoDoFiltro): void {
		folha = null;
		periodo = novo;
		limite = EVENTOS_POR_VEZ;
	}

	/** O "Limpar filtros" do desktop: sem busca, todos os tipos, todo período. */
	function limparFiltros(): void {
		busca = FILTROS_SEM_ESCOLHA.busca;
		tipo = FILTROS_SEM_ESCOLHA.tipo;
		periodo = FILTROS_SEM_ESCOLHA.periodo;
		limite = EVENTOS_POR_VEZ;
	}

	function mostrarMais(): void {
		limite = proximoLimiteDeEventos(limite, filtrados.length);
	}
</script>

<div class="tela">
	<header class="topo">
		<BotaoIconeMobile icone="voltar" rotulo="Voltar para o projeto" onToque={voltar} />
		<!-- A linha do nome fica mesmo vazia (erro): o título não cola no voltar. -->
		{#if tituloDoProjeto}
			<p class="contexto">{tituloDoProjeto}</p>
		{:else}
			<p class="contexto" aria-hidden="true">
				{#if estado === 'carregando'}<span class="contexto-cinza"></span>{/if}
			</p>
		{/if}
		<h1 class="titulo">Histórico do projeto</h1>
		{#if mostrarFiltros}
			<CampoBuscaMobile
				bind:valor={busca}
				placeholder="Buscar no histórico…"
				rotulo="Buscar no histórico"
				onDigitar={() => (limite = EVENTOS_POR_VEZ)}
			/>
			<div class="fileira" role="group" aria-label="Filtros do histórico">
				<PilulaFiltro
					rotulo={rotuloDaPilulaDeTipo(tipo)}
					ativa={tipo !== 'all'}
					onAbrir={() => (folha = 'tipo')}
					rotuloAcessivel={`Tipo de evento: ${tipo === 'all' ? 'Todos' : rotuloDaPilulaDeTipo(tipo)}`}
				/>
				<PilulaFiltro
					rotulo={rotuloDaPilulaDePeriodo(periodo)}
					ativa={periodo !== 'all'}
					onAbrir={() => (folha = 'periodo')}
					rotuloAcessivel={`Período: ${periodo === 'all' ? 'Todo período' : rotuloDaPilulaDePeriodo(periodo)}`}
				/>
			</div>
			<p class="contagem" role="status" aria-live="polite">
				{comEventos ? textoDaContagemDeEventos(filtrados.length) : ''}
			</p>
		{/if}
	</header>

	<main class="conteudo" aria-busy={estado === 'carregando'}>
		{#if estado === 'carregando'}
			<HistoricoEsqueleto />
		{:else if estado === 'erro' && erro}
			<div class="aviso" role="alert">
				<span>{erro.mensagem}</span>
				{#if erro.podeTentar}
					<button type="button" class="tentar" onclick={() => void carregar()}>Tentar novamente</button>
				{/if}
			</div>
		{:else if historico.length === 0}
			<CartaoVazio
				icone="documento"
				titulo="Nenhuma ação registrada ainda."
				texto="O histórico será exibido aqui à medida que o projeto for atualizado."
			/>
		{:else if filtrados.length === 0}
			<CartaoVazio
				leve
				icone="filtro"
				texto="Nenhum evento encontrado para os filtros selecionados."
				acao={{ rotulo: 'Limpar filtros', aoTocar: limparFiltros }}
			/>
		{:else}
			<HistoricoListaMobile {grupos} temMais={limite < filtrados.length} onMais={mostrarMais} />
		{/if}
	</main>
</div>

<HistoricoFolhaEscolha
	open={folha === 'tipo'}
	titulo="Tipo de evento"
	opcoes={OPCOES_DE_TIPO}
	valor={tipo}
	onEscolher={escolherTipo}
	onFechar={() => (folha = null)}
/>

<HistoricoFolhaEscolha
	open={folha === 'periodo'}
	titulo="Período"
	opcoes={OPCOES_DE_PERIODO}
	valor={periodo}
	onEscolher={escolherPeriodo}
	onFechar={() => (folha = null)}
/>

<style>
	/* A página rola o documento (shell mobile). Sem barra de abas: o fim só
	   respeita a área segura do aparelho. */
	.tela {
		max-width: 480px;
		margin: 0 auto;
		padding: calc(env(safe-area-inset-top) + 10px) 20px calc(env(safe-area-inset-bottom) + 32px);
		color: var(--ds-color-neutral-900);
	}
	.contexto {
		min-height: 20px;
		margin: 16px 0 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
		overflow-wrap: anywhere;
	}
	/* Cinza na mesma linha de 20 do nome: o título não pula quando ele chega. */
	.contexto-cinza {
		display: inline-block;
		width: 55%;
		height: 15px;
		vertical-align: middle;
		border-radius: 4px;
		background: var(--ds-color-neutral-200);
	}
	.titulo {
		margin: 4px 0 0;
		font-size: 28px;
		line-height: 34px;
		font-weight: 700;
		letter-spacing: 0;
	}
	/* Pílulas a 6 da busca e do texto, como a fileira de Pendentes. */
	.fileira {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 6px 0;
	}
	.contagem {
		min-height: 20px;
		margin: 10px 0 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
		font-variant-numeric: tabular-nums;
	}
	.conteudo {
		margin-top: 16px;
	}
	/* Mensagem e, embaixo, "Tentar novamente" (a ordem do painel do desktop). */
	.aviso {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 12px;
		padding: 16px;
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
	}
</style>
