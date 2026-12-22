<script lang="ts">
	/**
	 * Moldura das subpáginas do celular abertas pela folha da conta (Ajustes,
	 * Administração e as áreas dela): voltar e título 28 na MESMA linha, conteúdo
	 * em cartões com 24 de respiro e a barra de abas com Início ativo.
	 *
	 * O "+" é o Novo projeto (como em Notificações) e o fluxo inteiro mora aqui; a
	 * área que cria outra coisa passa `criar` ("Novo Usuário", "Novo modelo"). Com
	 * `rodape`, a barra de abas dá lugar ao botão largo da tela (ficha do usuário).
	 *
	 * `tituloAbaixo` põe o título na linha de baixo do voltar (ficha com nome longo).
	 *
	 * Exemplo:
	 *   <SubpaginaMobile titulo="Novidades" voltar={{ rotulo: 'Voltar para Administração', href: `${base}/administracao` }}>
	 *     <div class="cartao">…</div>
	 *   </SubpaginaMobile>
	 */
	import type { Snippet } from 'svelte';
	import { goto } from '$app/navigation';
	import { base } from '$app/paths';
	import { fetchProjects, type CreateProjectResult } from '$lib/api/projects';
	import { flash } from '$lib/stores/flash';
	import type { ProjectsListOptions } from '$lib/types/projects';
	import { mensagemDoErro, semSessao } from '$lib/utils/erroMobile';
	import NovoProjetoMobile from '$lib/components/novo-projeto-mobile/NovoProjetoMobile.svelte';
	import BarraAbasMobile from './BarraAbasMobile.svelte';
	import BotaoIconeMobile from './BotaoIconeMobile.svelte';

	interface Props {
		titulo: string;
		/** `onToque` no lugar de `href` quando a tela precisa perguntar antes de sair. */
		voltar: { rotulo: string; href?: string; onToque?: () => void };
		tituloAbaixo?: boolean;
		/** O que o "+" cria; sem ele, Novo projeto. */
		criar?: { rotulo: string; aoTocar: () => void };
		/** Conteúdo em carga (`aria-busy`). */
		carregando?: boolean;
		/** Ação fixa no pé, no lugar da barra de abas. */
		rodape?: Snippet;
		children: Snippet;
	}

	let {
		titulo,
		voltar,
		tituloAbaixo = false,
		criar,
		carregando = false,
		rodape,
		children
	}: Props = $props();

	// As opções do formulário vêm de /api/projetos na 1ª abertura e são reaproveitadas.
	let novoProjetoAberto = $state(false);
	let opcoesDoNovoProjeto = $state<ProjectsListOptions | null>(null);
	let preparandoNovoProjeto = $state(false);

	async function abrirNovoProjeto(): Promise<void> {
		if (preparandoNovoProjeto) return;
		if (!opcoesDoNovoProjeto) {
			preparandoNovoProjeto = true;
			try {
				opcoesDoNovoProjeto = (await fetchProjects({})).options;
			} catch (falha) {
				if (!semSessao(falha)) {
					flash.danger(mensagemDoErro(falha, 'Falha ao preparar o formulário de novo projeto.'));
				}
				return;
			} finally {
				preparandoNovoProjeto = false;
			}
		}
		novoProjetoAberto = true;
	}

	/** "Ver o projeto": fecha, avisa e vai ao projeto (como no Início). */
	function aoCriarProjeto(resultado: CreateProjectResult): void {
		novoProjetoAberto = false;
		flash.success(resultado.message);
		const destino = resultado.redirect_to;
		void goto(destino.startsWith('/') ? `${base}${destino}` : destino);
	}
</script>

<div class="tela">
	<header class="topo" class:abaixo={tituloAbaixo}>
		<BotaoIconeMobile
			icone="voltar"
			rotulo={voltar.rotulo}
			href={voltar.href}
			onToque={voltar.onToque}
		/>
		<h1 class="titulo">{titulo}</h1>
	</header>

	<main class="conteudo" aria-busy={carregando}>{@render children()}</main>

	{#if rodape}
		{@render rodape()}
	{:else}
		<BarraAbasMobile
			ativa="inicio"
			rotuloMais={criar?.rotulo ?? 'Novo projeto'}
			maisOcupado={preparandoNovoProjeto}
			onMais={criar?.aoTocar ?? (() => void abrirNovoProjeto())}
		/>
	{/if}
</div>

{#if !criar && !rodape}
	<NovoProjetoMobile
		open={novoProjetoAberto}
		options={opcoesDoNovoProjeto}
		onClose={() => (novoProjetoAberto = false)}
		onCreated={aoCriarProjeto}
		onCreatedDismissed={(resultado) => flash.success(resultado.message)}
	/>
{/if}

<style>
	/* O título abre a página: começa abaixo do desfoque da barra de status
	   (`--topo-titulo-mobile`, kit); o fim fica livre da barra de abas. */
	.tela {
		max-width: 480px;
		margin: 0 auto;
		padding: var(--topo-titulo-mobile) 20px calc(var(--menu-base, 12px) + 82px + 16px);
		color: var(--ds-color-neutral-900);
	}
	/* `flex-start`: com título em duas linhas o voltar fica na 1ª. */
	.topo {
		display: flex;
		align-items: flex-start;
		gap: 12px;
		min-height: 36px;
	}
	.topo.abaixo {
		flex-direction: column;
	}
	.titulo {
		min-width: 0;
		margin: 1px 0 0;
		font-size: 28px;
		line-height: 34px;
		font-weight: 700;
		letter-spacing: 0;
		overflow-wrap: anywhere;
	}
	.conteudo {
		margin-top: 16px;
		display: flex;
		flex-direction: column;
		gap: 24px;
	}
	.conteudo :global(.cartao) {
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
</style>
