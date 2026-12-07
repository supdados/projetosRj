<script lang="ts">
	/**
	 * Notificações. Celular (até 767px): a página que o sino do Início abre
	 * (`NotificacoesMobile`, opção A de 06/12/2026; rota no shell mobile). O
	 * "+" da barra de abas é o Novo projeto, como no Início e em Pendentes.
	 *
	 * Desktop: não há página — o sino da topnav abre o menu suspenso de sempre.
	 * Quem abrir o path numa tela larga (link guardado, giro, janela) vai ao
	 * Início, onde o sino está, trocando a entrada do histórico.
	 *
	 * Não há rule Flask em `/notificacoes`: o path entra no `routes.json` do
	 * build e o catch-all de `routes/spa.py` serve a shell.
	 */
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { base } from '$app/paths';
	import { fetchProjects, type CreateProjectResult } from '$lib/api/projects';
	import { flash } from '$lib/stores/flash';
	import { telaMobile } from '$lib/stores/telaMobile';
	import type { ProjectsListOptions } from '$lib/types/projects';
	import NovoProjetoMobile from '$lib/components/novo-projeto-mobile/NovoProjetoMobile.svelte';
	import NotificacoesMobile from '$lib/components/notificacoes-mobile/NotificacoesMobile.svelte';

	$effect(() => {
		if ($telaMobile) return;
		untrack(() => void goto(`${base}/dashboard`, { replaceState: true }));
	});

	// Novo projeto (mesmo fluxo do Início): as opções do formulário vêm de
	// /api/projetos, buscadas na 1ª abertura e reaproveitadas.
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
				flash.danger(
					falha instanceof Error ? falha.message : 'Falha ao preparar o formulário de novo projeto.'
				);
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
		const destino = resultado.redirect_to.startsWith('/')
			? `${base}${resultado.redirect_to}`
			: resultado.redirect_to;
		void goto(destino);
	}
</script>

<svelte:head>
	<title>ProjetosRJ — Notificações</title>
</svelte:head>

{#if $telaMobile}
	<NotificacoesMobile onNovoProjeto={abrirNovoProjeto} abrindoNovoProjeto={preparandoNovoProjeto} />
	<NovoProjetoMobile
		open={novoProjetoAberto}
		options={opcoesDoNovoProjeto}
		onClose={() => (novoProjetoAberto = false)}
		onCreated={aoCriarProjeto}
		onCreatedDismissed={(resultado) => flash.success(resultado.message)}
	/>
{/if}
