<script lang="ts">
	/**
	 * Detalhe da coleção no celular (até 767px), no molde da página do projeto:
	 * cabeçalho sóbrio (`ColecaoCabecalhoMobile`) e as abas "Resumo | Projetos N".
	 *   - Resumo (`ColecaoResumoMobile`): andamento das etapas (número-destaque,
	 *     barra segmentada e legenda), "Atrasadas" e "Próximos prazos" de todos
	 *     os projetos, tirados do cronograma da coleção;
	 *   - Projetos: os MESMOS cartões da lista de Projetos (o toque abre o
	 *     projeto) e, para quem pode incluir, "Adicionar projetos +" (padrão 5A).
	 * A aba fica lembrada por coleção até recarregar. Sem projetos, no lugar das
	 * abas, o vazio no padrão 3C.
	 *
	 * Dados: `GET /api/colecoes/<id>/projetos` (SWR). O 404 é o MESMO para
	 * coleção inexistente, alheia ou com convite pendente: só
	 * `GET .../convite` desempata, e aí a tela mostra o convite com
	 * Recusar | Aceitar.
	 *
	 * Papel (o gate real é do backend; aqui só não se oferece o que falharia):
	 *   - dono: adicionar, editar nome e ícone, apagar (Favoritos só adiciona);
	 *   - editor: adicionar e sair;
	 *   - leitor: só sair (o "+" da barra abre "Nova coleção").
	 * Compartilhar, remover projeto e o Gantt do cronograma ficam no desktop.
	 */
	import { onMount, untrack } from 'svelte';
	import { base } from '$app/paths';
	import { goto } from '$app/navigation';
	import {
		apagarColecao,
		fetchColecaoProjetos,
		fetchConvite,
		fetchCronograma,
		peekColecaoCronograma,
		peekColecaoProjetos,
		sairDaColecao
	} from '$lib/api/collections';
	import { avisoMobile } from '$lib/stores/avisoMobile';
	import { confirmAction } from '$lib/stores/confirm';
	import BarraAbasMobile from '$lib/components/mobile/BarraAbasMobile.svelte';
	import BotaoIconeMobile from '$lib/components/mobile/BotaoIconeMobile.svelte';
	import CartaoVazio from '$lib/components/mobile/CartaoVazio.svelte';
	import LinhaAcaoMobile from '$lib/components/mobile/LinhaAcaoMobile.svelte';
	import ControleSegmentado from '$lib/components/mobile/ControleSegmentado.svelte';
	import ProjetoCartaoMobile from '$lib/components/projetos-mobile/ProjetoCartaoMobile.svelte';
	import ColecaoCabecalhoMobile from './ColecaoCabecalhoMobile.svelte';
	import ColecaoResumoMobile from './ColecaoResumoMobile.svelte';
	import ColecaoAcoesFolha from './ColecaoAcoesFolha.svelte';
	import ColecaoFormFolha from './ColecaoFormFolha.svelte';
	import AdicionarProjetosFolha from './AdicionarProjetosFolha.svelte';
	import ConviteColecaoCartao from './ConviteColecaoCartao.svelte';
	import { accessErrorKind, accessErrorMessage } from '$lib/utils/accessErrorMessages';
	import { textoDeSaida } from '$lib/utils/colecaoShares';
	import {
		acoesDaColecao,
		atrasoDaLinha,
		avisoDeAdicionados,
		confirmacaoDeApagar,
		podeAdicionarProjetos,
		projetoDoCartao,
		type AcaoDaColecao
	} from '$lib/utils/colecoesMobile';
	import type { DesfechoConvite } from '$lib/utils/conviteColecao';
	import { semSessao } from '$lib/utils/erroMobile';
	import { hojeIsoUtc } from '$lib/utils/situacaoMobile';
	import {
		abaLembradaDaColecao,
		lembrarAbaDaColecao,
		type AbaDaColecao
	} from '$lib/utils/resumoColecaoMobile';
	import type {
		ColecaoResumo,
		CollectionCronogramaData,
		CollectionDetailData,
		ConviteColecao
	} from '$lib/types/collections';

	interface Props {
		collectionId: number;
	}

	let { collectionId }: Props = $props();

	type Estado = 'carregando' | 'pronto' | 'convite' | 'erro';
	type Folha = 'acoes' | 'adicionar' | 'editar' | 'nova' | null;

	/** 404 do contrato: nunca dizer se a coleção não existe ou se é de outro usuário. */
	const MSG_INACESSIVEL = 'Esta coleção não existe ou você não tem acesso.';

	let dados = $state.raw<CollectionDetailData | null>(null);
	let convite = $state.raw<ConviteColecao | null>(null);
	let estado = $state<Estado>('carregando');
	let mensagemDeErro = $state('');
	let podeTentarDeNovo = $state(true);
	let folha = $state<Folha>(null);
	let aba = $state<AbaDaColecao>('resumo');
	let cronograma = $state.raw<CollectionCronogramaData | null>(null);
	let controle: AbortController | null = null;
	let controleDoCronograma: AbortController | null = null;
	const hojeIso = hojeIsoUtc();

	const colecao = $derived(dados?.colecao ?? null);
	const linhas = $derived(dados?.projetos ?? []);
	const acoes = $derived(colecao ? acoesDaColecao(colecao) : []);
	const podeAdicionar = $derived(colecao ? podeAdicionarProjetos(colecao) : false);

	async function carregar(id: number): Promise<void> {
		controle?.abort();
		const atual = new AbortController();
		controle = atual;
		try {
			dados = await fetchColecaoProjetos(id, atual.signal);
			estado = 'pronto';
		} catch (falha) {
			if (atual.signal.aborted || semSessao(falha)) return;
			await tratarFalha(id, falha, atual);
		}
	}

	/** Com a coleção na tela (revalidação), fica a tela; sem ela, convite ou erro. */
	async function tratarFalha(id: number, falha: unknown, atual: AbortController): Promise<void> {
		const tipo = accessErrorKind(falha);
		if (dados && tipo === 'generic') return;
		dados = null;
		if (tipo === 'not_found' && (await achouConvite(id, atual))) return;
		if (atual.signal.aborted) return;
		mensagemDeErro = accessErrorMessage(falha, MSG_INACESSIVEL, 'Não foi possível carregar a coleção.');
		podeTentarDeNovo = tipo === 'generic';
		estado = 'erro';
	}

	async function achouConvite(id: number, atual: AbortController): Promise<boolean> {
		try {
			const pendente = await fetchConvite(id, atual.signal);
			if (atual.signal.aborted) return true;
			convite = pendente;
			estado = 'convite';
			return true;
		} catch {
			return false;
		}
	}

	/** As listas do Resumo; falha só esconde as listas (o andamento já está na tela). */
	async function carregarCronograma(id: number): Promise<void> {
		controleDoCronograma?.abort();
		const atual = new AbortController();
		controleDoCronograma = atual;
		try {
			cronograma = await fetchCronograma(id, atual.signal);
		} catch {
			// Sem cronograma, o Resumo mostra só o andamento.
		}
	}

	function recarregar(): void {
		void carregar(collectionId);
		void carregarCronograma(collectionId);
	}

	function escolherAba(nova: AbaDaColecao): void {
		aba = nova;
		lembrarAbaDaColecao(collectionId, nova);
	}

	// Ir de /colecoes/1 para /colecoes/2 reusa o componente: o id manda.
	$effect(() => {
		const id = collectionId;
		untrack(() => {
			const doCache = peekColecaoProjetos(id);
			dados = doCache;
			cronograma = peekColecaoCronograma(id);
			aba = abaLembradaDaColecao(id);
			convite = null;
			folha = null;
			estado = doCache ? 'pronto' : 'carregando';
			void carregar(id);
			void carregarCronograma(id);
		});
	});

	onMount(() => () => {
		controle?.abort();
		controleDoCronograma?.abort();
	});

	function aoResponderConvite(desfecho: DesfechoConvite): void {
		if (desfecho.tipo === 'aceito') {
			convite = null;
			estado = 'carregando';
			recarregar();
			return;
		}
		if (desfecho.tipo === 'recusado' || desfecho.tipo === 'indisponivel') void goto(`${base}/colecoes`);
	}

	async function confirmarApagar(alvo: ColecaoResumo): Promise<void> {
		const ok = await confirmAction({
			...confirmacaoDeApagar(alvo.nome),
			busyLabel: 'Apagando…',
			run: () => apagarColecao(alvo.id)
		});
		if (!ok) return;
		avisoMobile.mostrar({ texto: 'Coleção apagada' });
		void goto(`${base}/colecoes`);
	}

	async function confirmarSaida(atual: CollectionDetailData): Promise<void> {
		const texto = textoDeSaida(
			atual.colecao.nome,
			atual.itens_incluidos_por_mim ?? 0,
			atual.itens_orfaos ?? 0
		);
		const ok = await confirmAction({
			...texto,
			tone: 'danger',
			busyLabel: 'Saindo…',
			run: async () => {
				try {
					await sairDaColecao(atual.colecao.id);
				} catch (falha) {
					// 404 = o acesso já tinha caído (revogado no meio): o resultado é o mesmo.
					if (accessErrorKind(falha) !== 'not_found') throw falha;
				}
			}
		});
		if (!ok) return;
		avisoMobile.mostrar({ texto: 'Você saiu da coleção' });
		void goto(`${base}/colecoes`);
	}

	/** A folha de ações fecha antes: a confirmação não pode ficar por baixo dela. */
	function executar(acao: AcaoDaColecao): void {
		folha = null;
		if (acao === 'adicionar') folha = 'adicionar';
		else if (acao === 'editar') folha = 'editar';
		else if (acao === 'apagar' && colecao) void confirmarApagar(colecao);
		else if (acao === 'sair' && dados) void confirmarSaida(dados);
	}

	function aoAdicionar(quantos: number, completo: boolean): void {
		if (completo) {
			folha = null;
			avisoMobile.mostrar({ texto: avisoDeAdicionados(quantos) });
		}
		recarregar();
	}

	function aoEditar(): void {
		folha = null;
		avisoMobile.mostrar({ texto: 'Coleção atualizada' });
		recarregar();
	}

	function aoCriarOutra(criada: ColecaoResumo): void {
		folha = null;
		avisoMobile.mostrar({ texto: 'Coleção criada' });
		void goto(`${base}/colecoes/${criada.id}`);
	}

	function aoTocarMais(): void {
		folha = podeAdicionar ? 'adicionar' : 'nova';
	}
</script>

<svelte:head>
	<title>ProjetosRJ — {colecao?.nome ?? convite?.nome ?? 'Coleção'}</title>
</svelte:head>

<div class="tela">
	{#if colecao}
		<section aria-labelledby="colecao-mobile-titulo">
			<ColecaoCabecalhoMobile
				{colecao}
				onAcoes={acoes.length > 0 ? () => (folha = 'acoes') : undefined}
			/>
			{#if linhas.length === 0}
				<div class="vazio">
					<CartaoVazio
						icone="documento"
						texto="Nenhum projeto nesta coleção."
						acao={podeAdicionar
							? { rotulo: 'Adicionar projetos', aoTocar: () => (folha = 'adicionar'), abreDialogo: true }
							: undefined}
					/>
				</div>
			{:else}
				<div class="segmentos">
					<ControleSegmentado
						rotulo="Seções da coleção"
						controla="colecao-aba"
						valor={aba}
						onEscolher={escolherAba}
						itens={[
							{ valor: 'resumo', rotulo: 'Resumo' },
							{ valor: 'projetos', rotulo: 'Projetos', contagem: linhas.length }
						]}
					/>
				</div>
				<div id="colecao-aba-resumo" role="tabpanel" aria-label="Resumo" hidden={aba !== 'resumo'}>
					{#if aba === 'resumo'}
						<ColecaoResumoMobile {colecao} {cronograma} {hojeIso} />
					{/if}
				</div>
				<div id="colecao-aba-projetos" role="tabpanel" aria-label="Projetos" hidden={aba !== 'projetos'}>
					{#if aba === 'projetos'}
						<ul class="lista">
							{#each linhas as linha (linha.id)}
								<li><ProjetoCartaoMobile projeto={projetoDoCartao(linha)} atrasado={atrasoDaLinha(linha)} /></li>
							{/each}
						</ul>
						{#if podeAdicionar}
							<div class="cartao-acao">
								<LinhaAcaoMobile rotulo="Adicionar projetos" abreDialogo onAcionar={() => (folha = 'adicionar')} />
							</div>
						{/if}
					{/if}
				</div>
			{/if}
		</section>
	{:else}
		<div class="botoes">
			<BotaoIconeMobile icone="voltar" rotulo="Voltar para Coleções" href={`${base}/colecoes`} />
		</div>
		{#if estado === 'convite' && convite}
			<h1 class="titulo-convite">Convite</h1>
			<div class="convite">
				<ConviteColecaoCartao {convite} onRespondido={aoResponderConvite} />
			</div>
		{:else if estado === 'erro'}
			<div class="falha" role="alert">
				<p>{mensagemDeErro}</p>
				{#if podeTentarDeNovo}
					<button type="button" class="tentar" onclick={recarregar}>Tentar de novo</button>
				{/if}
			</div>
		{:else}
			<p class="sr-only" role="status">Carregando coleção…</p>
		{/if}
	{/if}

	<BarraAbasMobile
		ativa="inicio"
		rotuloMais={podeAdicionar ? 'Adicionar projetos' : 'Nova coleção'}
		onMais={aoTocarMais}
	/>
</div>

{#if colecao}
	<ColecaoAcoesFolha
		open={folha === 'acoes'}
		titulo={colecao.nome}
		{acoes}
		onEscolher={executar}
		onFechar={() => (folha = null)}
	/>
	{#if podeAdicionar}
		<AdicionarProjetosFolha
			open={folha === 'adicionar'}
			{colecao}
			onFechar={() => (folha = null)}
			onAdicionados={aoAdicionar}
		/>
	{/if}
	<ColecaoFormFolha
		open={folha === 'editar'}
		{colecao}
		onFechar={() => (folha = null)}
		onGravada={aoEditar}
	/>
{/if}
<ColecaoFormFolha open={folha === 'nova'} onFechar={() => (folha = null)} onGravada={aoCriarOutra} />

<style>
	.tela {
		max-width: 480px;
		margin: 0 auto;
		padding: calc(env(safe-area-inset-top) + 10px) 20px calc(var(--menu-base, 12px) + 82px + 16px);
		color: var(--ds-color-neutral-900);
	}
	.segmentos {
		margin: 20px 0 16px;
	}
	.vazio {
		margin-top: 24px;
	}
	.lista {
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.cartao-acao {
		margin-top: 10px;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	.botoes {
		display: flex;
		align-items: center;
		min-height: 44px;
	}
	.titulo-convite {
		margin: 12px 0 0;
		font-size: 28px;
		line-height: 34px;
		font-weight: 700;
	}
	.convite {
		margin-top: 16px;
	}
	.falha {
		margin-top: 24px;
		padding: 16px;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.falha p {
		margin: 0;
	}
	.tentar {
		margin-top: 12px;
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
	.tentar:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
</style>
