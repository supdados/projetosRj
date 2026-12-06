<script lang="ts">
	/**
	 * "Nova tarefa" a partir da página Tarefas no celular, onde ainda não há
	 * projeto: primeiro a folha "Nova tarefa em…" (busca + projetos que a
	 * pessoa vê, de `project_options` do hub), depois a MESMA `NovaTarefaFolha`
	 * do projeto. Com um projeto no filtro do ESCOPO, pula a escolha.
	 *
	 * Ao escolher, lê o detalhe do projeto (`GET /api/projetos/<id>/detalhe`,
	 * com o cache SWR) para saber se a pessoa cria tarefas nele (quem edita, com
	 * o projeto fora de Finalizado) e quais etapas aceitam tarefa nova. Sem
	 * permissão, a recusa aparece na própria folha e dá para escolher outro.
	 *
	 * Exemplo:
	 *   <NovaTarefaDaPagina open={nova} projetoDoFiltro={filtros.projeto}
	 *     opcoes={hub?.project_options ?? []} onFechar={() => (nova = false)}
	 *     onCriada={() => versao++} />
	 */
	import { untrack } from 'svelte';
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import NovaTarefaFolha from '$lib/components/projeto-mobile/NovaTarefaFolha.svelte';
	import type { EtapaDaNovaTarefa } from '$lib/utils/etapasMobile';
	import { fetchProjectDetail, peekProjectDetail } from '$lib/api/projectDetail';
	import { mensagemDoErro } from '$lib/utils/erroMobile';
	import {
		etapasParaNovaTarefa,
		podeCriarTarefaNoProjeto,
		projetosParaNovaTarefa
	} from '$lib/utils/tarefasPaginaMobile';
	import type { TaskProjectOption } from '$lib/types/tasks';

	interface Props {
		open: boolean;
		/** Projeto escolhido no ESCOPO dos filtros: vai direto para ele. */
		projetoDoFiltro: number | null;
		opcoes: readonly TaskProjectOption[];
		onFechar: () => void;
		onCriada: () => void;
		/** Avisa enquanto o detalhe do projeto carrega (o "+" fica ocupado). */
		onOcupado?: (ocupado: boolean) => void;
	}

	let { open, projetoDoFiltro, opcoes, onFechar, onCriada, onOcupado }: Props = $props();

	/** Linhas antes de pedir busca (a lista do admin passa de mil projetos). */
	const LIMITE_DE_PROJETOS = 50;

	interface Alvo {
		id: number;
		titulo: string;
		etapas: EtapaDaNovaTarefa[];
	}

	let termo = $state('');
	let escolhendo = $state(false);
	let carregandoId = $state<number | null>(null);
	let erro = $state<string | null>(null);
	let alvo = $state<Alvo | null>(null);
	/** Separado do `alvo` para a folha da tarefa sair com a animação. */
	let novaAberta = $state(false);

	const lista = $derived(projetosParaNovaTarefa(opcoes, termo, LIMITE_DE_PROJETOS));

	$effect(() => {
		if (!open) return;
		untrack(comecar);
	});

	function comecar(): void {
		termo = '';
		erro = null;
		novaAberta = false;
		if (projetoDoFiltro !== null) {
			void escolher(projetoDoFiltro, tituloDaOpcao(projetoDoFiltro));
			return;
		}
		escolhendo = true;
	}

	function tituloDaOpcao(id: number): string {
		return opcoes.find((opcao) => opcao.value === String(id))?.label.trim() || 'Projeto';
	}

	async function escolher(id: number, titulo: string): Promise<void> {
		erro = null;
		carregandoId = id;
		onOcupado?.(true);
		try {
			const detalhe = peekProjectDetail(id) ?? (await fetchProjectDetail(id));
			if (!podeCriarTarefaNoProjeto(detalhe)) {
				erro = 'Você não pode criar tarefas neste projeto. Escolha outro.';
				escolhendo = true;
				return;
			}
			const nome = detalhe.project.titulo?.trim() || titulo;
			alvo = { id, titulo: nome, etapas: etapasParaNovaTarefa(id, detalhe.etapas) };
			escolhendo = false;
			novaAberta = true;
		} catch (falha) {
			erro = mensagemDoErro(falha, 'Não foi possível abrir o projeto.');
			escolhendo = true;
		} finally {
			carregandoId = null;
			onOcupado?.(false);
		}
	}

	function fecharTudo(): void {
		escolhendo = false;
		novaAberta = false;
		onFechar();
	}
</script>

{#snippet busca()}
	<input
		class="busca"
		bind:value={termo}
		type="search"
		autocomplete="off"
		enterkeyhint="search"
		placeholder="Buscar projeto ou sigla"
		aria-label="Buscar projeto"
	/>
{/snippet}

<FolhaInferior open={open && escolhendo} titulo="Nova tarefa em…" onFechar={fecharTudo} fixoNoTopo={busca}>
	{#if erro}<p class="erro" role="alert">{erro}</p>{/if}
	<div class="opcoes" aria-busy={carregandoId !== null}>
		{#each lista.projetos as projeto (projeto.id)}
			<LinhaLista
				rotulo={projeto.titulo}
				desativada={carregandoId !== null}
				onEscolher={() => void escolher(projeto.id, projeto.titulo)}
			>
				{#snippet detalhe()}{carregandoId === projeto.id ? 'Abrindo…' : projeto.sigla}{/snippet}
			</LinhaLista>
		{:else}
			<p class="nota">Nenhum projeto encontrado.</p>
		{/each}
		{#if lista.escondidos > 0}
			<p class="nota">Mais {lista.escondidos} projetos: busque pelo nome ou pela sigla.</p>
		{/if}
	</div>
</FolhaInferior>

{#if alvo}
	<NovaTarefaFolha
		open={open && novaAberta}
		projetoId={alvo.id}
		projetoTitulo={alvo.titulo}
		etapas={alvo.etapas}
		onFechar={fecharTudo}
		onCriada={() => onCriada()}
	/>
{/if}

<style>
	/* Campo de busca do desenho (o de Projetos): 40 de altura, neutral-100, raio 12. */
	.busca {
		width: 100%;
		height: 40px;
		padding: 0 12px;
		border: 0;
		border-radius: 12px;
		background: var(--ds-color-neutral-100);
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 17px;
	}
	.busca::placeholder {
		color: var(--ds-color-neutral-400);
	}
	.busca:focus {
		outline: 2px solid var(--ds-color-focus-ring);
		outline-offset: 0;
	}
	.opcoes {
		padding-bottom: 12px;
	}
	.opcoes :global(.linha::after) {
		right: 20px;
	}
	.erro {
		margin: 8px 20px 4px;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-danger-600);
	}
	.nota {
		margin: 12px 20px 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
</style>
