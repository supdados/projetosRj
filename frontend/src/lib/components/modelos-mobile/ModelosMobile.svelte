<script lang="ts">
	/**
	 * Admin › Modelos de Etapas no celular (opção B, 11/12/2026): busca no
	 * servidor, "Ordenar por: …", contagem e a lista com rolagem infinita. A linha
	 * abre a edição (`ModeloFolha`) e o "+" da barra de abas, a mesma folha vazia.
	 *
	 * Mesma API e mesmas regras do desktop. Enquanto uma busca nova anda, a lista
	 * anterior continua na tela; o esqueleto só aparece na 1ª carga sem cache.
	 *
	 * Exemplo: `{#if $telaMobile}<ModelosMobile />{:else}…{/if}`
	 */
	import { onDestroy, untrack } from 'svelte';
	import { base } from '$app/paths';
	import { fetchTemplateList, peekTemplateList } from '$lib/api/adminTemplates';
	import { avisoMobile } from '$lib/stores/avisoMobile';
	import { flash } from '$lib/stores/flash';
	import { mensagemDoErro, semSessao } from '$lib/utils/erroMobile';
	import {
		ESPERA_DA_BUSCA_DE_MODELOS_MS,
		ORDEM_PADRAO_DOS_MODELOS,
		ROTULOS_DAS_ORDENS,
		juntarModelos,
		numerosDoModelo,
		retomarEdicaoDeModelo,
		textoDaContagemDeModelos
	} from '$lib/utils/modelosMobile';
	import type { TemplateListMeta, TemplateListResult, TemplateOrder, TemplateRow } from '$lib/types/adminTemplates';
	import CampoBuscaMobile from '$lib/components/mobile/CampoBuscaMobile.svelte';
	import CartaoErroMobile from '$lib/components/mobile/CartaoErroMobile.svelte';
	import CartaoVazio from '$lib/components/mobile/CartaoVazio.svelte';
	import EsqueletoLinhas from '$lib/components/mobile/EsqueletoLinhas.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import PilulaFiltro from '$lib/components/mobile/PilulaFiltro.svelte';
	import SubpaginaMobile from '$lib/components/mobile/SubpaginaMobile.svelte';
	import ModeloFolha from './ModeloFolha.svelte';
	import ModelosFimDaLista from './ModelosFimDaLista.svelte';
	import ModelosOrdenarFolha from './ModelosOrdenarFolha.svelte';

	let busca = $state('');
	let buscaAplicada = $state('');
	let ordem = $state<TemplateOrder>(ORDEM_PADRAO_DOS_MODELOS);

	let modelos = $state.raw<TemplateRow[]>([]);
	/** Da última resposta aplicada; `null` = nada carregado ainda. */
	let meta = $state.raw<TemplateListMeta | null>(null);
	let erro = $state<string | null>(null);
	let buscando = $state(true);
	let falhouAoCarregarMais = $state(false);
	let controleLista: AbortController | null = null;
	let controleMais: AbortController | null = null;

	let ordenando = $state(false);
	/** Edição aberta na tela do desktop quando o aparelho foi girado. */
	let retomada = $state.raw(retomarEdicaoDeModelo());
	let folhaAberta = $state(untrack(() => retomada !== null));
	let modeloNaFolha = $state.raw<TemplateRow | null>(untrack(() => retomada?.modelo ?? null));

	const temMais = $derived(meta !== null && meta.page < meta.total_pages);

	function aplicar(paginas: readonly TemplateListResult[]): void {
		modelos = paginas.reduce<TemplateRow[]>((lista, pagina) => juntarModelos(lista, pagina.templates), []);
		meta = paginas[paginas.length - 1].meta;
		erro = null;
		falhouAoCarregarMais = false;
	}

	/** O que já se sabe dos filtros atuais, enquanto o servidor responde. */
	function mostrarDoCache(): void {
		const doCache = peekTemplateList({ q: buscaAplicada || undefined, order: ordem, page: 1 });
		if (doCache) aplicar([doCache]);
	}

	/**
	 * Busca a lista do começo até a página `ate` (voltar da folha não encolhe a
	 * rolagem). Sem passar pelo cache: depois de gravar ou apagar ele está velho e
	 * traria de volta o modelo apagado.
	 */
	async function carregarLista(ate = 1): Promise<void> {
		controleLista?.abort();
		controleMais?.abort();
		const controle = new AbortController();
		controleLista = controle;
		buscando = true;
		erro = null;
		const consulta = { q: buscaAplicada || undefined, order: ordem };
		try {
			const numeros = Array.from({ length: ate }, (_, indice) => indice + 1);
			const paginas = await Promise.all(
				numeros.map((page) => fetchTemplateList({ ...consulta, page }, controle.signal))
			);
			if (!controle.signal.aborted) aplicar(paginas);
		} catch (falha) {
			if (controle.signal.aborted || semSessao(falha)) return;
			mostrarFalha(mensagemDoErro(falha, 'Falha ao carregar os modelos.'));
		} finally {
			if (controleLista === controle) buscando = false;
		}
	}

	/** Com lista na tela ela fica, e o erro vira aviso (como no desktop). */
	function mostrarFalha(mensagem: string): void {
		if (meta) flash.danger(mensagem);
		else erro = mensagem;
	}

	async function carregarMais(): Promise<void> {
		if (!meta || !temMais || buscando || (controleMais && !controleMais.signal.aborted)) return;
		const controle = new AbortController();
		controleMais = controle;
		falhouAoCarregarMais = false;
		try {
			const consulta = { q: meta.q || undefined, order: meta.order, page: meta.page + 1 };
			const pagina = await fetchTemplateList(consulta, controle.signal);
			if (controle.signal.aborted) return;
			modelos = juntarModelos(modelos, pagina.templates);
			meta = pagina.meta;
		} catch (falha) {
			if (!controle.signal.aborted && !semSessao(falha)) falhouAoCarregarMais = true;
		} finally {
			if (controleMais === controle) controleMais = null;
		}
	}

	// A lista segue a busca aplicada e a ordem.
	$effect(() => {
		void buscaAplicada;
		void ordem;
		untrack(() => {
			mostrarDoCache();
			void carregarLista();
		});
	});

	// Mesma espera do desktop; o Enter aplica na hora.
	$effect(() => {
		const termo = busca.trim();
		const temporizador = setTimeout(() => (buscaAplicada = termo), ESPERA_DA_BUSCA_DE_MODELOS_MS);
		return () => clearTimeout(temporizador);
	});

	onDestroy(() => {
		controleLista?.abort();
		controleMais?.abort();
	});

	function limparFiltros(): void {
		busca = '';
		buscaAplicada = '';
		ordem = ORDEM_PADRAO_DOS_MODELOS;
	}

	function abrirFolha(modelo: TemplateRow | null): void {
		retomada = null;
		modeloNaFolha = modelo;
		folhaAberta = true;
	}

	function aoGravar(aviso: string): void {
		folhaAberta = false;
		avisoMobile.mostrar({ texto: aviso });
		void carregarLista(meta?.page ?? 1);
	}

	/** Sai da lista já: se a recarga falhar, o modelo apagado não fica à mostra. */
	function aoApagar(id: number): void {
		folhaAberta = false;
		modelos = modelos.filter((modelo) => modelo.id !== id);
		void carregarLista(meta?.page ?? 1);
	}
</script>

<SubpaginaMobile
	titulo="Modelos de Etapas"
	voltar={{ rotulo: 'Voltar para Administração', href: `${base}/administracao` }}
	criar={{ rotulo: 'Novo modelo', aoTocar: () => abrirFolha(null) }}
	carregando={buscando}
>
	<div class="filtros">
		<CampoBuscaMobile
			bind:valor={busca}
			semMargem
			placeholder="Buscar modelo"
			onEnviar={() => (buscaAplicada = busca.trim())}
		/>
		<div class="ordem">
			<PilulaFiltro
				prefixo="Ordenar por:"
				rotulo={ROTULOS_DAS_ORDENS[ordem]}
				ativa={ordem !== ORDEM_PADRAO_DOS_MODELOS}
				onAbrir={() => (ordenando = true)}
			/>
		</div>
		{#if meta && meta.total > 0}
			<p class="contagem" role="status">{textoDaContagemDeModelos(meta.total)}</p>
		{/if}
	</div>

	{#if erro}
		<CartaoErroMobile mensagem={erro} onTentar={() => void carregarLista()} />
	{:else if !meta}
		<EsqueletoLinhas linhas={8} comDetalhe anuncio="Carregando modelos…" />
	{:else if modelos.length > 0}
		<div class="cartao">
			{#each modelos as modelo (modelo.id)}
				<LinhaLista rotulo={modelo.name} onEscolher={() => abrirFolha(modelo)}>
					{#snippet detalhe()}
						{#if modelo.description}<span class="descricao">{modelo.description}</span>{/if}
						<span class="numeros">{numerosDoModelo(modelo)}</span>
					{/snippet}
					{#snippet fim()}
						{#if modelo.is_new}<span class="selo">novo</span>{/if}
					{/snippet}
				</LinhaLista>
			{/each}
		</div>
		{#if temMais}
			<ModelosFimDaLista
				marca={`${meta?.page}-${modelos.length}-${buscando}`}
				falhou={falhouAoCarregarMais}
				onPedir={() => void carregarMais()}
			/>
		{/if}
	{:else if meta.q}
		<CartaoVazio
			icone="busca"
			texto={`Nenhum modelo encontrado para "${meta.q}"`}
			acao={{ rotulo: 'Novo modelo', aoTocar: () => abrirFolha(null), abreDialogo: true }}
			outraAcao={{ rotulo: 'Limpar filtros', aoTocar: limparFiltros }}
		/>
	{:else if meta.total === 0}
		<CartaoVazio
			icone="etapas"
			texto="Nenhum modelo cadastrado"
			acao={{ rotulo: 'Criar primeiro modelo', aoTocar: () => abrirFolha(null), abreDialogo: true }}
		/>
	{/if}
</SubpaginaMobile>

<ModelosOrdenarFolha
	open={ordenando}
	valor={ordem}
	onEscolher={(nova) => {
		ordenando = false;
		ordem = nova;
	}}
	onFechar={() => (ordenando = false)}
/>

<ModeloFolha
	open={folhaAberta}
	modelo={modeloNaFolha}
	{retomada}
	onFechar={() => (folhaAberta = false)}
	onGravado={aoGravar}
	onApagado={aoApagar}
/>

<style>
	.ordem {
		display: flex;
		margin-top: 14px;
	}
	.contagem {
		margin: 14px 0 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	/* A contagem pertence à lista logo abaixo: 16, e não os 24 entre seções. */
	.filtros {
		margin-bottom: -8px;
	}
	.descricao,
	.numeros {
		display: block;
	}
	.descricao {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.numeros {
		font-size: 13px;
		line-height: 18px;
	}
	.selo {
		flex: none;
		padding: 2px 8px;
		border-radius: 6px;
		background: var(--campo-mobile);
		color: var(--ds-color-neutral-600);
		font-size: 13px;
		line-height: 18px;
		font-weight: 600;
	}
</style>
