<script lang="ts">
	/**
	 * "Importar modelo" de etapas num projeto que já existe, no celular: o
	 * `ImportModelModal` do desktop em folha de página — "Cancelar | Importar
	 * modelo | Importar", com o nome do projeto embaixo do título (o título do
	 * modal, "Importar Modelo de Etapas", não cabe entre os dois botões; fica o
	 * texto do botão que abre o modal).
	 *
	 * Mesmo fluxo, textos e endpoints do desktop: a lista de modelos
	 * (`GET /api/etapas/templates`, buscada uma vez), "Modelo" com busca, "Data
	 * de início" (hoje por padrão, calendário dentro do cartão), a prévia
	 * "Etapas do modelo" com as datas estimadas em dias úteis
	 * (`utils/previaImportarModelo`, a mesma conta do desktop) e
	 * `POST /api/projetos/<id>/importar-modelo`. As etapas entram no FIM do
	 * projeto, sem responsável. A recusa do backend aparece no topo da folha;
	 * o sucesso fica com quem abriu (`onImportado` com a contagem do servidor).
	 *
	 * Exemplo:
	 *   <ImportarModeloFolha open={importar} {projetoId} projetoTitulo={projeto.titulo}
	 *     onFechar={() => (importar = false)} onImportado={aoImportar} />
	 */
	import { untrack } from 'svelte';
	import FolhaPagina from '$lib/components/mobile/FolhaPagina.svelte';
	import CampoDoCadastro from '$lib/components/novo-projeto-mobile/CampoDoCadastro.svelte';
	import FolhaEscolhaLista from '$lib/components/novo-projeto-mobile/FolhaEscolhaLista.svelte';
	import LinhaDataDoCadastro from '$lib/components/novo-projeto-mobile/LinhaDataDoCadastro.svelte';
	import LinhaDoCadastro from '$lib/components/novo-projeto-mobile/LinhaDoCadastro.svelte';
	import { fetchStageTemplates, importStageModel } from '$lib/api/projectDetail';
	import { fetchTemplateStages, type TemplateStage } from '$lib/api/projects';
	import { hojeIsoLocal } from '$lib/utils/calendarioMobile';
	import { mensagemDoErro, semSessao } from '$lib/utils/erroMobile';
	import {
		NOTA_DAS_DATAS_ESTIMADAS,
		etapasDaPrevia,
		textoDaDuracao,
		textoDoTotalDaPrevia
	} from '$lib/utils/previaImportarModelo';
	import type { StageTemplateOption } from '$lib/types/projectDetail';

	interface Props {
		open: boolean;
		projetoId: number;
		projetoTitulo: string;
		onFechar: () => void;
		/** Importou: quantas etapas o servidor criou. */
		onImportado: (criadas: number) => void;
	}

	let { open, projetoId, projetoTitulo, onFechar, onImportado }: Props = $props();

	let modelos = $state<StageTemplateOption[]>([]);
	let carregandoModelos = $state(false);
	let modeloId = $state('');
	let inicio = $state('');
	let etapas = $state<TemplateStage[]>([]);
	let carregandoEtapas = $state(false);
	let erroDasEtapas = $state<string | null>(null);
	let escolhendoModelo = $state(false);
	let enviando = $state(false);
	let erro = $state<string | null>(null);

	const opcoes = $derived(modelos.map((modelo) => ({ valor: String(modelo.id), rotulo: modelo.name })));
	const nomeDoModelo = $derived(modelos.find((modelo) => String(modelo.id) === modeloId)?.name ?? '');
	const linhas = $derived(etapasDaPrevia(etapas, inicio));
	const podeImportar = $derived(modeloId !== '' && inicio !== '');

	// Cada abertura começa limpa (como o modal); a lista de modelos vem uma vez só.
	$effect(() => {
		if (!open) return;
		untrack(() => {
			modeloId = '';
			inicio = hojeIsoLocal();
			etapas = [];
			erroDasEtapas = null;
			erro = null;
			void carregarModelos();
		});
	});

	// Prévia: as etapas do modelo escolhido; a troca de modelo cancela a busca anterior.
	$effect(() => {
		const id = modeloId;
		if (id === '') return;
		const controle = new AbortController();
		void carregarEtapas(id, controle.signal);
		return () => controle.abort();
	});

	async function carregarModelos(): Promise<void> {
		if (modelos.length > 0 || carregandoModelos) return;
		carregandoModelos = true;
		try {
			modelos = await fetchStageTemplates();
		} catch (falha) {
			if (!semSessao(falha)) erro = mensagemDoErro(falha, 'Falha ao carregar os modelos de etapas.');
		} finally {
			carregandoModelos = false;
		}
	}

	async function carregarEtapas(id: string, sinal: AbortSignal): Promise<void> {
		carregandoEtapas = true;
		erroDasEtapas = null;
		etapas = [];
		try {
			const lista = await fetchTemplateStages(id, sinal);
			etapas = [...lista].sort((a, b) => a.order - b.order);
		} catch (falha) {
			if (sinal.aborted) return;
			erroDasEtapas = mensagemDoErro(falha, 'Não foi possível carregar as etapas do modelo.');
		} finally {
			if (!sinal.aborted) carregandoEtapas = false;
		}
	}

	async function importar(): Promise<void> {
		if (!podeImportar || enviando) return;
		enviando = true;
		erro = null;
		try {
			const resposta = await importStageModel(projetoId, { template_id: Number(modeloId), start_date: inicio });
			onImportado(resposta.etapas_criadas);
		} catch (falha) {
			if (!semSessao(falha)) erro = mensagemDoErro(falha, 'Falha ao importar o modelo de etapas.');
		} finally {
			enviando = false;
		}
	}

	function cancelar(): void {
		if (!enviando) onFechar();
	}
</script>

<FolhaPagina
	{open}
	titulo="Importar modelo"
	contexto={projetoTitulo}
	rotuloConfirmar={enviando ? 'Importando…' : 'Importar'}
	podeConfirmar={podeImportar}
	{enviando}
	onCancelar={cancelar}
	onConfirmar={importar}
>
	{#if erro}<p class="erro" role="alert">{erro}</p>{/if}

	{#if carregandoModelos}
		<p class="mensagem" role="status">Carregando modelos…</p>
	{:else if modelos.length === 0}
		{#if !erro}<p class="mensagem">Nenhum modelo de etapas disponível.</p>{/if}
	{:else}
		<CampoDoCadastro titulo="Modelo">
			{#snippet children()}
				<LinhaDoCadastro
					texto={nomeDoModelo || 'Selecione um modelo…'}
					apagado={!nomeDoModelo}
					desativada={enviando}
					onEscolher={() => (escolhendoModelo = true)}
				/>
			{/snippet}
		</CampoDoCadastro>

		<CampoDoCadastro>
			{#snippet children()}
				<LinhaDataDoCadastro
					rotulo="Data de início"
					valor={inicio}
					desativada={enviando}
					onEscolher={(iso) => (inicio = iso)}
				/>
			{/snippet}
		</CampoDoCadastro>

		{#if modeloId !== ''}
			<CampoDoCadastro titulo="Etapas do modelo" nota={linhas.length > 0 && !carregandoEtapas ? textoDoTotalDaPrevia(linhas) : null}>
				{#snippet children()}
					{#if carregandoEtapas}
						<p class="no-cartao" role="status">Carregando etapas…</p>
					{:else if erroDasEtapas}
						<p class="no-cartao falha" role="alert">{erroDasEtapas}</p>
					{:else if linhas.length === 0}
						<p class="no-cartao">Este modelo não possui etapas cadastradas.</p>
					{:else}
						{#each linhas as linha (linha.order)}
							<LinhaDoCadastro
								numero={String(linha.order)}
								texto={linha.name}
								detalhe={`${linha.startLabel} – ${linha.endLabel}`}
							>
								{#snippet fim()}<span class="dias">{textoDaDuracao(linha.duration)}</span>{/snippet}
							</LinhaDoCadastro>
						{/each}
					{/if}
				{/snippet}
			</CampoDoCadastro>
			{#if linhas.length > 0 && !carregandoEtapas}
				<p class="nota">{NOTA_DAS_DATAS_ESTIMADAS}</p>
			{/if}
		{/if}
	{/if}
</FolhaPagina>

<FolhaEscolhaLista
	open={open && escolhendoModelo}
	titulo="Modelo"
	{opcoes}
	valor={modeloId}
	comBusca
	obrigatoria
	onEscolher={(valor) => (modeloId = valor)}
	onFechar={() => (escolhendoModelo = false)}
/>

<style>
	.erro {
		margin: 8px 0 16px;
		padding: 12px 16px;
		border-radius: 12px;
		background: var(--ds-color-danger-50);
		color: var(--ds-color-danger-700);
		font-size: 15px;
		line-height: 20px;
	}
	.mensagem {
		margin: 16px 0 0;
		padding: 0 16px;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.no-cartao {
		margin: 0;
		padding: 15px 16px;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.no-cartao.falha {
		color: var(--ds-color-danger-600);
	}
	.nota {
		margin: 2px 0 0;
		padding: 0 16px;
		font-size: 13px;
		line-height: 18px;
		color: var(--ds-color-neutral-600);
	}
	.dias {
		flex: none;
		padding: 3px 10px;
		border-radius: 12px;
		background: var(--ds-color-neutral-100);
		color: var(--ds-color-neutral-600);
		font-size: 13px;
		line-height: 18px;
		font-variant-numeric: tabular-nums;
	}
</style>
