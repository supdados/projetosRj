<script lang="ts">
	/**
	 * Coleções no celular (até 767px), desenho 11-B aprovado: voltar ao Início,
	 * título grande, convites pendentes no topo (Recusar | Aceitar), "Minhas
	 * coleções N" em linhas num cartão terminando em "Nova coleção +" e
	 * "Compartilhadas comigo N" com quem compartilhou e o papel.
	 *
	 * Cada linha: ícone da coleção em primary (a cor da coleção não pinta nada
	 * no celular), nome, "N projetos · N etapas atrasadas" (a parte atrasada em
	 * vermelho) e o chevron que abre o detalhe.
	 *
	 * Dados: `GET /api/colecoes` e `GET /api/colecoes/convites` (SWR: reabre
	 * com o último dado bom e revalida). Até 20 coleções por pessoa: sem busca
	 * nem filtro. O "+" da barra e a última linha abrem a folha Nova coleção;
	 * criada, abre o detalhe dela.
	 */
	import { onMount } from 'svelte';
	import { base } from '$app/paths';
	import { goto } from '$app/navigation';
	import { fetchColecoes, fetchConvites, peekColecoes, peekConvites } from '$lib/api/collections';
	import { notificationSummary } from '$lib/stores/notificationSummary';
	import { avisoMobile } from '$lib/stores/avisoMobile';
	import BarraAbasMobile from '$lib/components/mobile/BarraAbasMobile.svelte';
	import BotaoIconeMobile from '$lib/components/mobile/BotaoIconeMobile.svelte';
	import CartaoVazio from '$lib/components/mobile/CartaoVazio.svelte';
	import LinhaAcaoMobile from '$lib/components/mobile/LinhaAcaoMobile.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import TituloDoGrupo from '$lib/components/mobile/TituloDoGrupo.svelte';
	import ColecaoIconeSvg from '$lib/components/ColecaoIconeSvg.svelte';
	import ConviteColecaoCartao from './ConviteColecaoCartao.svelte';
	import ColecaoFormFolha from './ColecaoFormFolha.svelte';
	import {
		detalheDaColecao,
		procedenciaDaColecao,
		separarColecoes
	} from '$lib/utils/colecoesMobile';
	import { indiceRecarregaApos, type DesfechoConvite } from '$lib/utils/conviteColecao';
	import { semSessao } from '$lib/utils/erroMobile';
	import type { ColecaoResumo, ConviteColecao } from '$lib/types/collections';

	type Estado = 'carregando' | 'pronto' | 'erro';

	const doCache = peekColecoes();
	let colecoes = $state.raw<ColecaoResumo[]>(doCache ?? []);
	let estado = $state<Estado>(doCache ? 'pronto' : 'carregando');
	let convites = $state.raw<ConviteColecao[]>(peekConvites() ?? []);
	let novaAberta = $state(false);

	let controleLista: AbortController | null = null;
	let controleConvites: AbortController | null = null;

	const grupos = $derived(separarColecoes(colecoes));

	async function carregar(): Promise<void> {
		controleLista?.abort();
		const controle = new AbortController();
		controleLista = controle;
		try {
			colecoes = await fetchColecoes(controle.signal);
			estado = 'pronto';
		} catch (erro) {
			if (controle.signal.aborted || semSessao(erro)) return;
			// Com lista na tela (revalidação), fica a lista; sem ela, o erro.
			if (estado !== 'pronto') estado = 'erro';
		}
	}

	/** Falha aqui é silenciosa: o cartão é extra e o sino continua avisando. */
	async function carregarConvites(): Promise<void> {
		controleConvites?.abort();
		const controle = new AbortController();
		controleConvites = controle;
		try {
			convites = await fetchConvites(controle.signal);
		} catch {
			// Mantém a última lista boa.
		}
	}

	function aoResponder(convite: ConviteColecao, desfecho: DesfechoConvite): void {
		if (desfecho.tipo === 'cancelado' || desfecho.tipo === 'erro') return;
		convites = convites.filter((atual) => atual.id !== convite.id);
		if (indiceRecarregaApos(desfecho)) void carregar();
	}

	function aoCriar(criada: ColecaoResumo): void {
		novaAberta = false;
		avisoMobile.mostrar({ texto: 'Coleção criada' });
		void goto(`${base}/colecoes/${criada.id}`);
	}

	onMount(() => {
		void carregar();
		void carregarConvites();
		return () => {
			controleLista?.abort();
			controleConvites?.abort();
		};
	});

	// O sino vê convite novo (ou revogado) antes desta tela: re-busca quando o
	// CONJUNTO muda. A 1ª leitura só registra a base (a abertura já buscou).
	let assinaturaConvites: string | null = null;
	$effect(() => {
		const resumo = $notificationSummary;
		if (!resumo) return;
		const assinatura = resumo.convites
			.map((convite) => convite.collection_id)
			.sort((a, b) => a - b)
			.join(',');
		const anterior = assinaturaConvites;
		assinaturaConvites = assinatura;
		if (anterior !== null && anterior !== assinatura) void carregarConvites();
	});
</script>

{#snippet linhaDaColecao(colecao: ColecaoResumo)}
	{@const dado = detalheDaColecao(colecao)}
	{@const procedencia = procedenciaDaColecao(colecao)}
	<LinhaLista rotulo={colecao.nome} href={`${base}/colecoes/${colecao.id}`}>
		{#snippet icone()}
			<ColecaoIconeSvg icone={colecao.icone} size={24} class="icone-colecao" />
		{/snippet}
		{#snippet detalhe()}
			<span class="dado">
				{dado.projetos}{#if dado.atrasadas}{' · '}<span class="atrasadas">{dado.atrasadas}</span>{/if}
			</span>
			{#if procedencia}<span class="dado">{procedencia}</span>{/if}
		{/snippet}
	</LinhaLista>
{/snippet}

<div class="tela">
	<header class="topo">
		<BotaoIconeMobile icone="voltar" rotulo="Voltar para o Início" href={`${base}/dashboard`} />
		<h1 class="titulo">Coleções</h1>
	</header>

	{#if convites.length > 0}
		<section class="convites" aria-label="Convites pendentes">
			{#each convites as convite (convite.id)}
				<ConviteColecaoCartao {convite} onRespondido={(desfecho) => aoResponder(convite, desfecho)} />
			{/each}
		</section>
	{/if}

	{#if estado === 'carregando'}
		<div class="esqueleto" aria-hidden="true">
			{#each [0, 1, 2] as indice (indice)}<span class="linha-cinza"></span>{/each}
		</div>
		<p class="sr-only" role="status">Carregando coleções…</p>
	{:else if estado === 'erro'}
		<div class="aviso" role="alert">
			<span>Não foi possível carregar as coleções.</span>
			<button type="button" class="tentar" onclick={() => void carregar()}>Tentar de novo</button>
		</div>
	{:else}
		<section class="grupo" aria-labelledby="colecoes-minhas">
			<TituloDoGrupo id="colecoes-minhas" rotulo="Minhas coleções" contagem={grupos.minhas.length} />
			{#if grupos.minhas.length === 0}
				<CartaoVazio
					icone="documento"
					texto="Nenhuma coleção ainda."
					acao={{ rotulo: 'Nova coleção', aoTocar: () => (novaAberta = true), abreDialogo: true }}
				/>
			{:else}
				<div class="cartao">
					{#each grupos.minhas as colecao (colecao.id)}
						{@render linhaDaColecao(colecao)}
					{/each}
					<LinhaAcaoMobile rotulo="Nova coleção" abreDialogo onAcionar={() => (novaAberta = true)} />
				</div>
			{/if}
		</section>

		{#if grupos.compartilhadas.length > 0}
			<section class="grupo" aria-labelledby="colecoes-compartilhadas">
				<TituloDoGrupo
					id="colecoes-compartilhadas"
					rotulo="Compartilhadas comigo"
					contagem={grupos.compartilhadas.length}
				/>
				<div class="cartao">
					{#each grupos.compartilhadas as colecao (colecao.id)}
						{@render linhaDaColecao(colecao)}
					{/each}
				</div>
			</section>
		{/if}
	{/if}

	<BarraAbasMobile ativa="inicio" rotuloMais="Nova coleção" onMais={() => (novaAberta = true)} />
</div>

<ColecaoFormFolha open={novaAberta} onFechar={() => (novaAberta = false)} onGravada={aoCriar} />

<style>
	.tela {
		max-width: 480px;
		margin: 0 auto;
		padding: calc(env(safe-area-inset-top) + 10px) 20px calc(var(--menu-base, 12px) + 82px + 16px);
		color: var(--ds-color-neutral-900);
	}
	.titulo {
		margin: 12px 0 0;
		font-size: 34px;
		line-height: 41px;
		font-weight: 700;
		letter-spacing: 0;
	}
	.convites {
		margin-top: 16px;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.grupo {
		margin-top: 24px;
	}
	.cartao {
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	.cartao :global(.icone-colecao) {
		color: var(--ds-color-primary-600);
	}
	.dado {
		display: block;
	}
	.atrasadas {
		color: var(--ds-color-danger-600);
	}
	.esqueleto {
		margin-top: 24px;
		display: flex;
		flex-direction: column;
		gap: 1px;
		border-radius: 16px;
		overflow: hidden;
	}
	.linha-cinza {
		display: block;
		height: 68px;
		background: var(--ds-color-neutral-0);
	}
	.aviso {
		margin-top: 24px;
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
	.tentar:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
</style>
