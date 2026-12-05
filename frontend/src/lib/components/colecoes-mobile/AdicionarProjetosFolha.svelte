<script lang="ts">
	/**
	 * "Adicionar projetos" do detalhe da coleção no celular (folha de página
	 * "Cancelar | Adicionar projetos | Adicionar"): busca, Vigentes | Todos e a
	 * lista com seleção múltipla (check à direita, área na 2ª linha).
	 *
	 * A lista vem de `GET /api/projetos` com as MESMAS regras do seletor do
	 * desktop (`ColecaoProjectPicker`): já-membros saem no servidor
	 * (`excluir_colecao`), `visibilidade` estreita ao que o backend aceita deste
	 * papel (editor só a área; dono sem a visibilidade derivada; Favoritos tudo)
	 * e o marcado que a busca esconderia fica fixado no topo. Grava em
	 * sequência (`POST /api/colecoes/<id>/projetos`, idempotente); se falhar no
	 * meio, diz quantos entraram e a tela recarrega mesmo assim.
	 *
	 * Exemplo:
	 *   <AdicionarProjetosFolha open={add} {colecao} onFechar={() => (add = false)}
	 *     onAdicionados={(n) => recarregar(n)} />
	 */
	import { untrack } from 'svelte';
	import FolhaPagina from '$lib/components/mobile/FolhaPagina.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import ChipEscolha from '$lib/components/mobile/ChipEscolha.svelte';
	import CartaoVazio from '$lib/components/mobile/CartaoVazio.svelte';
	import { adicionarProjeto } from '$lib/api/collections';
	import { fetchProjects } from '$lib/api/projects';
	import { plural } from '$lib/utils/colecaoCapa';
	import { alternarNaSelecao, visibilidadeDoSeletor } from '$lib/utils/colecoesMobile';
	import { mensagemDoErro, semSessao } from '$lib/utils/erroMobile';
	import { pinSelectedProjects } from '$lib/utils/pinnedPickerSelection';
	import type { ColecaoResumo } from '$lib/types/collections';
	import type { Project } from '$lib/types/entities';
	import type { ProjectsListQuery } from '$lib/types/projects';

	interface Props {
		open: boolean;
		colecao: Pick<ColecaoResumo, 'id' | 'nome' | 'papel' | 'tipo'>;
		onFechar: () => void;
		/** Quantos entraram (lote inteiro ou parcial): a tela recarrega. */
		onAdicionados: (quantos: number, completo: boolean) => void;
	}

	let { open, colecao, onFechar, onAdicionados }: Props = $props();

	const ATRASO_DA_BUSCA_MS = 300;
	const POR_PAGINA = 100;

	let busca = $state('');
	let todos = $state(false);
	let projetos = $state.raw<Project[]>([]);
	let selecionados = $state<number[]>([]);
	let carregando = $state(true);
	let falhouLista = $state(false);
	let enviando = $state(false);
	let erro = $state<string | null>(null);

	/** Todo projeto já visto: base para fixar os marcados que a busca esconde. */
	const conhecidos = new Map<number, Project>();
	let controle: AbortController | null = null;
	let temporizador: ReturnType<typeof setTimeout> | null = null;

	const marcados = $derived(new Set(selecionados));
	const contagem = $derived(
		selecionados.length > 0 ? plural(selecionados.length, 'selecionado') : 'Nenhum selecionado'
	);

	// Cada abertura começa limpa e busca de novo (a coleção pode ter mudado).
	$effect(() => {
		if (!open) return;
		untrack(() => {
			busca = '';
			todos = false;
			selecionados = [];
			erro = null;
			conhecidos.clear();
			void buscar();
		});
		return () => {
			controle?.abort();
			if (temporizador) clearTimeout(temporizador);
		};
	});

	function consulta(): ProjectsListQuery {
		const query: ProjectsListQuery = {
			status: todos ? '' : 'Vigente',
			per_page: POR_PAGINA,
			excluir_colecao: colecao.id
		};
		const termo = busca.trim();
		if (termo) query.q = termo;
		const visibilidade = visibilidadeDoSeletor(colecao);
		if (visibilidade) query.visibilidade = visibilidade;
		return query;
	}

	async function buscar(): Promise<void> {
		controle?.abort();
		const atual = new AbortController();
		controle = atual;
		carregando = true;
		falhouLista = false;
		const query = consulta();
		try {
			const dados = await fetchProjects(query, atual.signal);
			if (atual.signal.aborted) return;
			for (const projeto of dados.projetos) conhecidos.set(projeto.id, projeto);
			// Com busca vale só o que casa com o termo (comportamento de busca).
			projetos = query.q ? dados.projetos : pinSelectedProjects(dados.projetos, selecionados, conhecidos);
		} catch (falha) {
			if (atual.signal.aborted || semSessao(falha)) return;
			falhouLista = true;
		} finally {
			if (controle === atual) carregando = false;
		}
	}

	function aoDigitar(): void {
		if (temporizador) clearTimeout(temporizador);
		temporizador = setTimeout(() => void buscar(), ATRASO_DA_BUSCA_MS);
	}

	/** Enter na busca não pode valer como "Adicionar" (a folha é um formulário). */
	function aoTeclar(evento: KeyboardEvent): void {
		if (evento.key !== 'Enter') return;
		evento.preventDefault();
		if (temporizador) clearTimeout(temporizador);
		(evento.currentTarget as HTMLInputElement).blur();
		void buscar();
	}

	function trocarEscopo(valor: boolean): void {
		if (todos === valor) return;
		todos = valor;
		void buscar();
	}

	async function adicionar(): Promise<void> {
		if (enviando || selecionados.length === 0) return;
		enviando = true;
		erro = null;
		const total = selecionados.length;
		let feitos = 0;
		try {
			for (const id of selecionados) {
				await adicionarProjeto(colecao.id, id);
				feitos += 1;
			}
			onAdicionados(feitos, true);
		} catch (falha) {
			if (semSessao(falha)) return;
			const motivo = mensagemDoErro(falha, 'Não foi possível adicionar os projetos.');
			erro = feitos > 0 ? `${motivo} ${feitos} de ${total} projetos foram adicionados.` : motivo;
			selecionados = selecionados.slice(feitos);
			if (feitos > 0) onAdicionados(feitos, false);
		} finally {
			enviando = false;
		}
	}
</script>

<FolhaPagina
	{open}
	titulo="Adicionar projetos"
	contexto={colecao.nome}
	podeConfirmar={selecionados.length > 0}
	{enviando}
	onCancelar={onFechar}
	onConfirmar={adicionar}
>
	{#if erro}<p class="erro" role="alert">{erro}</p>{/if}
	<div class="busca">
		<label class="sr-only" for="adicionar-projetos-busca">Buscar projetos</label>
		<input
			id="adicionar-projetos-busca"
			type="search"
			bind:value={busca}
			oninput={aoDigitar}
			onkeydown={aoTeclar}
			placeholder="Buscar por nome ou área"
			autocomplete="off"
			enterkeyhint="search"
		/>
	</div>
	<div class="escopo" role="radiogroup" aria-label="Projetos listados">
		<ChipEscolha rotulo="Vigentes" selecionado={!todos} onEscolher={() => trocarEscopo(false)} />
		<ChipEscolha rotulo="Todos" selecionado={todos} onEscolher={() => trocarEscopo(true)} />
	</div>
	<p class="contagem" role="status">{contagem}</p>

	{#if carregando && projetos.length === 0}
		<p class="sr-only" role="status">Carregando projetos…</p>
		<div class="cartao esqueleto" aria-hidden="true"></div>
	{:else if falhouLista}
		<CartaoVazio
			leve
			icone="filtro"
			texto="Não foi possível carregar os projetos."
			acao={{ rotulo: 'Tentar de novo', aoTocar: () => void buscar() }}
		/>
	{:else if projetos.length === 0}
		<CartaoVazio leve icone="filtro" texto="Nenhum projeto para adicionar." />
	{:else}
		<div class="cartao" role="group" aria-label="Projetos para adicionar" aria-busy={carregando}>
			{#each projetos as projeto (projeto.id)}
				{@const area = projeto.orgao_sigla ?? projeto.orgao}
				{#if area}
					<LinhaLista
						rotulo={projeto.titulo}
						marcada={marcados.has(projeto.id)}
						multipla
						onEscolher={() => (selecionados = alternarNaSelecao(selecionados, projeto.id))}
					>
						{#snippet detalhe()}{area}{/snippet}
					</LinhaLista>
				{:else}
					<LinhaLista
						rotulo={projeto.titulo}
						marcada={marcados.has(projeto.id)}
						multipla
						onEscolher={() => (selecionados = alternarNaSelecao(selecionados, projeto.id))}
					/>
				{/if}
			{/each}
		</div>
	{/if}
</FolhaPagina>

<style>
	.erro {
		margin: 8px 0 0;
		padding: 12px 16px;
		border-radius: 12px;
		background: var(--ds-color-danger-50);
		color: var(--ds-color-danger-700);
		font-size: 15px;
		line-height: 20px;
	}
	.busca {
		margin-top: 8px;
	}
	.busca input {
		width: 100%;
		height: 40px;
		padding: 0 12px;
		border: 0;
		border-radius: 12px;
		background: var(--ds-color-neutral-0);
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
	.busca input:focus {
		outline: 2px solid var(--ds-color-focus-ring);
		outline-offset: 0;
	}
	.escopo {
		display: flex;
		gap: 8px;
		margin-top: 12px;
	}
	.contagem {
		margin: 14px 16px 6px;
		font-size: 13px;
		line-height: 18px;
		color: var(--ds-color-neutral-600);
		font-variant-numeric: tabular-nums;
	}
	.cartao {
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	.cartao[aria-busy='true'] {
		opacity: 0.6;
	}
	.esqueleto {
		height: 200px;
	}
</style>
