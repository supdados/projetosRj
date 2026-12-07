<script lang="ts">
	/**
	 * Notificações no celular (`/notificacoes`, até 767px; opção A aprovada em
	 * 06/12/2026): o menu suspenso do sino do desktop como página do app, com a
	 * MESMA API, as MESMAS regras e os MESMOS textos.
	 *
	 * - Topo: voltar ao Início (de onde o sino abre) e o título na mesma linha.
	 * - 1ª linha: os convites de coleção pendentes ("1 convite aguardando
	 *   resposta · Responder"), que mantêm o ponto do sino aceso.
	 * - Lista: as 20 mais recentes. Abrir marca todas como lidas (regra do
	 *   desktop); as que eram novas ficam em "Não lidas N", com o ponto azul,
	 *   enquanto a página está aberta, e as demais em "Lidas N". Sem novas, um
	 *   cartão só. O toque abre o `target_url`, como no desktop.
	 * - Barra de abas com Início ativo (como Pendentes); o "+" é o Novo projeto.
	 *
	 * Dados: `GET /api/notificacoes` + `POST …/marcar-lidas` (`abrirNotificacoes`,
	 * a regra do sino) e, depois, `GET …/resumo`: o sino que consulta o resumo
	 * mora no Início e não está montado aqui.
	 *
	 * Exemplo: `{#if $telaMobile}<NotificacoesMobile onNovoProjeto={abrir} />{/if}`
	 */
	import { onDestroy } from 'svelte';
	import { base } from '$app/paths';
	import {
		fetchNotificacoes,
		fetchNotificacoesResumo,
		marcarNotificacoesLidas
	} from '$lib/api/notifications';
	import { notificationSummary } from '$lib/stores/notificationSummary';
	import { semSessao } from '$lib/utils/erroMobile';
	import {
		abrirNotificacoes,
		hrefDosConvites,
		rotuloDosConvites,
		type AcessoANotificacoes
	} from '$lib/utils/notificacoesLista';
	import { secoesDasNotificacoes } from '$lib/utils/notificacoesMobile';
	import type { Notificacao, NotificacaoListResult } from '$lib/types/notifications';
	import AppIcon from '$lib/components/AppIcon.svelte';
	import BarraAbasMobile from '$lib/components/mobile/BarraAbasMobile.svelte';
	import BotaoIconeMobile from '$lib/components/mobile/BotaoIconeMobile.svelte';
	import CartaoVazio from '$lib/components/mobile/CartaoVazio.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import TituloDoGrupo from '$lib/components/mobile/TituloDoGrupo.svelte';
	import NotificacaoLinhaMobile from './NotificacaoLinhaMobile.svelte';
	import NotificacoesEsqueleto from './NotificacoesEsqueleto.svelte';

	interface Props {
		onNovoProjeto: () => void;
		abrindoNovoProjeto?: boolean;
	}

	let { onNovoProjeto, abrindoNovoProjeto = false }: Props = $props();

	type Estado = 'carregando' | 'pronto' | 'erro';

	const ACESSO: AcessoANotificacoes = {
		listar: (signal) => fetchNotificacoes(signal),
		marcarLidas: (signal) => marcarNotificacoesLidas(signal)
	};

	let estado = $state<Estado>('carregando');
	let itens = $state.raw<Notificacao[]>([]);
	/** Instante da carga: base do "há N dias" de cada linha. */
	let agora = $state(Date.now());
	let controle: AbortController | null = null;

	const secoes = $derived(secoesDasNotificacoes(itens));
	const convites = $derived($notificationSummary?.convites ?? []);

	/** A lista chegou (ainda com `is_unread` de antes de marcar): já aparece. */
	function mostrarLista(lista: NotificacaoListResult, sinal: AbortSignal): void {
		if (sinal.aborted) return;
		agora = Date.now();
		itens = lista.items;
		notificationSummary.definirNaoLidas(lista.unread_count);
		estado = 'pronto';
	}

	async function carregar(): Promise<void> {
		controle?.abort();
		const atual = new AbortController();
		controle = atual;
		estado = 'carregando';
		try {
			const naoLidas = await abrirNotificacoes(ACESSO, {
				signal: atual.signal,
				aoListar: (lista) => mostrarLista(lista, atual.signal)
			});
			if (!atual.signal.aborted) notificationSummary.definirNaoLidas(naoLidas);
		} catch (falha) {
			if (atual.signal.aborted || semSessao(falha)) return;
			estado = 'erro';
		}
		await atualizarResumo(atual.signal);
	}

	/**
	 * Depois de marcar (um resumo de antes reacenderia o ponto): os convites da
	 * 1ª linha e o ponto que o Início mostra na volta. Falha aqui não muda a lista.
	 */
	async function atualizarResumo(sinal: AbortSignal): Promise<void> {
		if (sinal.aborted) return;
		try {
			const resumo = await fetchNotificacoesResumo(sinal);
			if (!sinal.aborted) notificationSummary.definir(resumo);
		} catch {
			// O resumo é complemento: sem ele, fica o último conhecido.
		}
	}

	void carregar();
	onDestroy(() => controle?.abort());
</script>

<div class="tela">
	<header class="topo">
		<BotaoIconeMobile icone="voltar" rotulo="Voltar para o Início" href={`${base}/dashboard`} />
		<h1 class="titulo">Notificações</h1>
	</header>

	<main class="conteudo" aria-busy={estado === 'carregando'}>
		{#if convites.length > 0}
			<!-- Explica o ponto que segue aceso depois de abrir (o convite não é "lido"). -->
			<div class="cartao">
				<LinhaLista
					rotulo={rotuloDosConvites(convites.length)}
					href={hrefDosConvites(convites, base)}
					chevron={false}
				>
					{#snippet icone()}<span class="icone-convite"><AppIcon id="convite" size={22} /></span>{/snippet}
					{#snippet fim()}<span class="responder">Responder</span>{/snippet}
				</LinhaLista>
			</div>
		{/if}

		{#if estado === 'carregando'}
			<NotificacoesEsqueleto />
		{:else if estado === 'erro'}
			<div class="aviso" role="alert">
				<span>Não foi possível carregar as notificações.</span>
				<button type="button" class="tentar" onclick={() => void carregar()}>Tentar de novo</button>
			</div>
		{:else if secoes.length === 0}
			<CartaoVazio icone="sino" texto="Nenhuma notificação no momento." />
		{:else}
			{#each secoes as secao (secao.chave)}
				<section
					aria-labelledby={secao.rotulo ? `notificacoes-${secao.chave}` : undefined}
					aria-label={secao.rotulo ? undefined : 'Notificações'}
				>
					{#if secao.rotulo}
						<TituloDoGrupo
							id={`notificacoes-${secao.chave}`}
							rotulo={secao.rotulo}
							contagem={secao.itens.length}
						/>
					{/if}
					<div class="cartao">
						{#each secao.itens as notificacao (notificacao.id)}
							<NotificacaoLinhaMobile {notificacao} {agora} />
						{/each}
					</div>
				</section>
			{/each}
		{/if}
	</main>

	<BarraAbasMobile
		ativa="inicio"
		rotuloMais="Novo projeto"
		maisOcupado={abrindoNovoProjeto}
		onMais={onNovoProjeto}
	/>
</div>

<style>
	/* A página rola o documento (shell mobile); o fim fica livre da barra de abas.
	   A 1ª linha tem o título: começa abaixo do desfoque da barra de status
	   (`--topo-titulo-mobile`, kit), e o voltar desce junto com ele. */
	.tela {
		max-width: 480px;
		margin: 0 auto;
		padding: var(--topo-titulo-mobile) 20px calc(var(--menu-base, 12px) + 82px + 16px);
		color: var(--ds-color-neutral-900);
	}
	/* Voltar e título na mesma linha (o círculo fica 14px abaixo do de Pendentes:
	   quem manda nesta linha é o título, ver `.tela`). */
	.topo {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 36px;
	}
	.titulo {
		min-width: 0;
		margin: 0;
		font-size: 28px;
		line-height: 34px;
		font-weight: 700;
		letter-spacing: 0;
	}
	.conteudo {
		margin-top: 16px;
		display: flex;
		flex-direction: column;
		gap: 24px;
	}
	.cartao {
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	.icone-convite {
		display: flex;
		color: var(--ds-color-primary-600);
	}
	.responder {
		flex: none;
		font-size: 15px;
		font-weight: 600;
		color: var(--ds-color-primary-600);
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
	}
</style>
