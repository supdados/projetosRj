<script lang="ts">
	/**
	 * Início no celular (até 767px), porte do desenho aprovado: fundo cinza-claro,
	 * topo claro, cartão "Projetos vigentes", lista de atalhos, carrossel de
	 * Coleções e a barra de abas solta (`mobile/BarraAbasMobile`).
	 *
	 * A página rola o DOCUMENTO (o shell `(app)` monta o `ShellMobile` nesta
	 * rota no celular, com fundo, fonte do sistema e barra de status): assim o
	 * Safari mostra o conteúdo por trás da barra de endereço. A tela fecha na
	 * altura do aparelho (`encaixeNaAltura`); se o conteúdo não couber, rola até
	 * o fim dele.
	 *
	 * Dados: o painel (`/api/dashboard`) e o "Novo projeto" vêm da página — os
	 * mesmos do desktop; aqui se buscam a árvore de áreas, as coleções e a
	 * contagem de Minhas tarefas. O número de Pendentes não custa chamada: é o
	 * `projetos_em_atraso` do painel (ou o total que a tela Pendentes deixou no
	 * cache, se a sessão lembra outra janela ou filtro). O escopo de área é o
	 * `orgaoScope` de sempre.
	 */
	import { base } from '$app/paths';
	import { auth } from '$lib/stores/auth';
	import { orgaoScope, selectOrgaoScope } from '$lib/stores/orgaoScope';
	import { fetchOrgaoScopeTree } from '$lib/api/orgaos';
	import { fetchColecoes, peekColecoes } from '$lib/api/collections';
	import { contarMinhasTarefasAbertas } from '$lib/api/minhasTarefas';
	import { peekPendentes } from '$lib/api/pendentes';
	import { effectiveTaskFilters } from '$lib/utils/taskFilters';
	import { encaixeNaAltura } from '$lib/actions/encaixeNaAltura';
	import {
		colecaoFavoritos,
		colecoesDoCarrossel,
		contagemDePendentes,
		hrefMinhasTarefas,
		nomeDeResponsavel
	} from '$lib/utils/inicioMobile';
	import {
		consultaDasEscolhasDePendentes,
		escolhasDePendentesLembradas
	} from '$lib/utils/pendentesMobile';
	import { folhaDeAreaTemBusca, opcoesDaArvore, rotuloDaArea } from '$lib/utils/orgaoEscopo';
	import type { ColecaoResumo } from '$lib/types/collections';
	import type { DashboardData } from '$lib/types/dashboard';
	import type { OrgaoSelectOption } from '$lib/types/orgaoTreeSelect';
	import InicioTopo from './InicioTopo.svelte';
	import InicioVigentes from './InicioVigentes.svelte';
	import InicioAtalhos from './InicioAtalhos.svelte';
	import InicioColecoes from './InicioColecoes.svelte';
	import BarraAbasMobile from '$lib/components/mobile/BarraAbasMobile.svelte';
	import InicioFolhaArea from './InicioFolhaArea.svelte';
	import InicioFolhaConta from './InicioFolhaConta.svelte';

	interface Props {
		dados: DashboardData | null;
		estado: 'loading' | 'ready' | 'error';
		onRecarregar: () => void;
		onNovoProjeto: () => void;
		abrindoNovoProjeto: boolean;
	}

	let { dados, estado, onRecarregar, onNovoProjeto, abrindoNovoProjeto }: Props = $props();

	type Folha = 'area' | 'conta' | null;
	let folhaAberta = $state<Folha>(null);

	// --- Áreas (árvore visível do usuário; a mesma do seletor de escopo) ---
	let opcoesDeArea = $state<OrgaoSelectOption[]>([]);
	let arvoreCarregada = $state(false);

	// --- Coleções (SWR: reabre com o último índice e revalida) ---
	let colecoes = $state<ColecaoResumo[] | null>(peekColecoes());

	// --- Minhas tarefas: só o número; `null` = ainda sem resposta ---
	let minhasTarefas = $state<number | null>(null);

	// --- Pendentes: o atalho abre a tela com as escolhas lembradas na sessão ---
	const escolhasDePendentes = escolhasDePendentesLembradas();

	const usuario = $derived($auth.user);
	const nomeResponsavel = $derived(usuario ? nomeDeResponsavel(usuario) : '');
	const rotuloArea = $derived(rotuloDaArea($orgaoScope, opcoesDeArea));
	const mostrarArea = $derived(!arvoreCarregada || opcoesDeArea.length > 0);
	const carrossel = $derived(colecoes ? colecoesDoCarrossel(colecoes) : null);
	const favoritos = $derived(colecoes ? colecaoFavoritos(colecoes) : null);
	// `estado === 'ready'` garante o painel da área ATUAL: trocando de área sem
	// cache, a página segura o painel antigo em 'loading' e o número some.
	const pendentes = $derived(
		contagemDePendentes({
			escolhas: escolhasDePendentes,
			atrasadosDoPainel: estado === 'ready' && dados ? dados.projetos_em_atraso : null,
			totalEmCache:
				peekPendentes(consultaDasEscolhasDePendentes(escolhasDePendentes, $orgaoScope.selectedId))
					?.summary_counts.total_projects ?? null
		})
	);
	// O que muda a altura compacta: o encaixe mede de novo quando isto muda.
	const chaveDoEncaixe = $derived(
		`${estado}|${carrossel === null ? 'carregando' : carrossel.length > 0}|${mostrarArea}`
	);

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

	$effect(() => {
		const controle = new AbortController();
		fetchColecoes(controle.signal)
			.then((lista) => (colecoes = lista))
			// Sem índice nem cache, a seção fica só com o título e "Ver todas".
			.catch(() => {
				if (!controle.signal.aborted && colecoes === null) colecoes = [];
			});
		return () => controle.abort();
	});

	// Recarrega quando o escopo de área muda (o número segue a área, como na /tarefas).
	$effect(() => {
		const filtros = effectiveTaskFilters({ responsavel: nomeResponsavel }, $orgaoScope.selectedId);
		if (!nomeResponsavel) return;
		const controle = new AbortController();
		minhasTarefas = null;
		contarMinhasTarefasAbertas(filtros, controle.signal)
			.then((total) => (minhasTarefas = total))
			.catch(() => {
				// Falhou: o atalho continua levando à lista, só sem o número.
			});
		return () => controle.abort();
	});

	function escolherArea(opcao: OrgaoSelectOption | null): void {
		folhaAberta = null;
		if (opcao === null) selectOrgaoScope(null, null);
		else selectOrgaoScope(opcao.value, opcao.sigla ?? opcao.nome ?? null);
	}

	function fecharFolha(): void {
		folhaAberta = null;
	}
</script>

{#if usuario}
	<div class="inicio" use:encaixeNaAltura={chaveDoEncaixe}>
		<InicioTopo {usuario} onConta={() => (folhaAberta = 'conta')} />
		<main class="conteudo">
			<InicioVigentes
				{dados}
				{estado}
				{rotuloArea}
				{mostrarArea}
				onArea={() => (folhaAberta = 'area')}
				{onRecarregar}
			/>
			<InicioAtalhos
				{pendentes}
				{minhasTarefas}
				hrefTarefas={hrefMinhasTarefas(base, nomeResponsavel)}
				{favoritos}
			/>
			<InicioColecoes colecoes={carrossel} />
		</main>
		<BarraAbasMobile
			ativa="inicio"
			rotuloMais="Novo projeto"
			maisOcupado={abrindoNovoProjeto}
			onMais={onNovoProjeto}
		/>
	</div>

	<InicioFolhaArea
		open={folhaAberta === 'area'}
		opcoes={opcoesDeArea}
		valor={$orgaoScope.selectedId}
		comBusca={folhaDeAreaTemBusca(opcoesDeArea.length, usuario.is_admin)}
		onEscolher={escolherArea}
		onFechar={fecharFolha}
	/>
	<InicioFolhaConta open={folhaAberta === 'conta'} {usuario} onFechar={fecharFolha} />
{/if}

<style>
	.inicio {
		/* Sobra da tela repartida entre os espaços (topo .15, números .20, lista
		   .15, Coleções .25, fim .25). Valor inicial pelo CSS; a action
		   `encaixeNaAltura` mede a altura real e grava o exato. */
		--e: clamp(0px, calc(100svh - 700px), 300px);

		/* Sem `min-height: 100svh`: no app instalado o 100svh passa da área
		   visível (~62px) e a página rolaria à toa. A altura vem do encaixe; o
		   fundo do <body> cobre o resto. */
		position: relative;
		max-width: 480px;
		margin: 0 auto;
		display: flex;
		flex-direction: column;
		background: var(--fundo-mobile);
		color: var(--ds-color-neutral-900);
	}
	/* O fundo reserva o menu solto (62px) + 20px de folga, e cresce com a sobra. */
	.conteudo {
		flex: 1;
		padding: 0 20px calc(var(--menu-base) + 82px + var(--e) * 0.25);
	}
</style>
