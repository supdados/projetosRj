<script lang="ts">
	/**
	 * Folha "Responsáveis" das telas de tarefa: busca fixa no topo e a lista REAL
	 * de quem pode ser atribuído (os mesmos candidatos do `AssigneePicker` do
	 * desktop), com escolha múltipla. "OK" devolve a seleção; o X descarta.
	 *
	 * Os candidatos vêm de `carregar` (Nova tarefa: candidatos do projeto;
	 * detalhe: candidatos da tarefa). Quem chama grava e devolve o erro.
	 *
	 * Exemplo:
	 *   <TarefaFolhaResponsaveis open={folha} selecionados={responsaveis}
	 *     carregar={() => candidatosDoProjeto(projetoId)}
	 *     onConfirmar={(lista) => (responsaveis = lista)} onFechar={() => (folha = false)} />
	 */
	import { untrack } from 'svelte';
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import type { TaskAssignee } from '$lib/types/tasks';
	import { alternarPessoa, filtrarPessoas } from '$lib/utils/tarefaMobile';
	import { initialsFromName } from '$lib/utils/commentPresentation';

	interface Props {
		open: boolean;
		selecionados: readonly TaskAssignee[];
		carregar: () => Promise<TaskAssignee[]>;
		salvando?: boolean;
		erro?: string | null;
		onConfirmar: (lista: TaskAssignee[]) => void;
		onFechar: () => void;
	}

	let {
		open,
		selecionados,
		carregar,
		salvando = false,
		erro = null,
		onConfirmar,
		onFechar
	}: Props = $props();

	let candidatos = $state<TaskAssignee[]>([]);
	let carregando = $state(false);
	let erroAoCarregar = $state<string | null>(null);
	let busca = $state('');
	let escolhidos = $state<number[]>([]);

	const visiveis = $derived(filtrarPessoas(candidatos, busca));

	// Cada abertura parte da seleção atual e recarrega a lista (cache no carregador).
	$effect(() => {
		if (open) untrack(abrir);
	});

	function abrir(): void {
		busca = '';
		escolhidos = selecionados.map((p) => p.id);
		void buscarCandidatos();
	}

	async function buscarCandidatos(): Promise<void> {
		carregando = true;
		erroAoCarregar = null;
		try {
			candidatos = juntarComSelecionados(await carregar());
		} catch {
			erroAoCarregar = 'Não foi possível carregar as pessoas.';
		} finally {
			carregando = false;
		}
	}

	/** Quem já está atribuído continua na lista mesmo se saiu dos candidatos. */
	function juntarComSelecionados(lista: TaskAssignee[]): TaskAssignee[] {
		const ids = new Set(lista.map((p) => p.id));
		return [...selecionados.filter((p) => !ids.has(p.id)), ...lista];
	}

	function confirmar(): void {
		// Inclui os já atribuídos: sem a lista carregada, OK não pode apagar ninguém.
		const porId = new Map([...selecionados, ...candidatos].map((p) => [p.id, p]));
		onConfirmar(escolhidos.map((id) => porId.get(id)).filter((p): p is TaskAssignee => !!p));
	}
</script>

<FolhaInferior
	{open}
	titulo="Responsáveis"
	{onFechar}
	acao={{ rotulo: 'OK', aoTocar: confirmar, desativada: salvando || carregando || !!erroAoCarregar }}
>
	{#snippet fixoNoTopo()}
		<label class="busca">
			<svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true">
				<circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="1.8" />
				<path d="m12.7 12.7 4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
			</svg>
			<input type="search" placeholder="Buscar pessoas" aria-label="Buscar pessoas" bind:value={busca} />
		</label>
	{/snippet}

	{#if erro}<p class="mensagem erro" role="alert">{erro}</p>{/if}
	{#if carregando && candidatos.length === 0}
		<p class="mensagem" role="status">Carregando…</p>
	{:else if erroAoCarregar}
		<p class="mensagem erro" role="alert">{erroAoCarregar}</p>
	{:else if visiveis.length === 0}
		<p class="mensagem">Nenhuma pessoa encontrada.</p>
	{:else}
		<div class="lista" role="group" aria-label="Pessoas">
			{#each visiveis as pessoa (pessoa.id)}
				{@const marcada = escolhidos.includes(pessoa.id)}
				<button
					type="button"
					class="pessoa"
					role="checkbox"
					aria-checked={marcada}
					onclick={() => (escolhidos = alternarPessoa(escolhidos, pessoa.id))}
				>
					<span class="avatar" aria-hidden="true">{pessoa.initials || initialsFromName(pessoa.name)}</span>
					<span class="textos">
						<span class="nome">{pessoa.name}</span>
						{#if pessoa.subtitle}<span class="sub">{pessoa.subtitle}</span>{/if}
					</span>
					{#if marcada}
						<svg class="check" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
							<path d="M5 12.5 9.8 17 19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
						</svg>
					{/if}
				</button>
			{/each}
		</div>
	{/if}
</FolhaInferior>

<style>
	.busca {
		height: 40px;
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 0 12px;
		border-radius: 12px;
		background: var(--campo-mobile);
		color: var(--ds-color-neutral-600);
	}
	.busca input {
		flex: 1;
		min-width: 0;
		height: 100%;
		border: 0;
		padding: 0;
		background: transparent;
		color: var(--ds-color-neutral-900);
		font: inherit;
		/* 17px: abaixo de 16px o Safari dá zoom no campo. */
		font-size: 17px;
		outline: none;
	}
	.busca input::placeholder {
		color: var(--ds-color-neutral-600);
	}
	.busca:focus-within {
		box-shadow: 0 0 0 3px var(--ds-color-focus-ring);
	}
	.lista {
		display: flex;
		flex-direction: column;
	}
	.pessoa {
		position: relative;
		width: 100%;
		min-height: 56px;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 8px 20px;
		border: 0;
		background: transparent;
		color: var(--ds-color-neutral-900);
		font: inherit;
		text-align: left;
	}
	.pessoa::after {
		content: '';
		position: absolute;
		left: 60px;
		right: 0;
		bottom: 0;
		height: 1px;
		background: var(--fio-mobile);
		transform: scaleY(var(--fio-escala));
		transform-origin: bottom;
	}
	.pessoa:last-child::after {
		display: none;
	}
	.pessoa:active {
		background: var(--ds-color-neutral-50);
	}
	.pessoa:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 12px;
	}
	.avatar {
		flex: none;
		width: 28px;
		height: 28px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		border-radius: 14px;
		background: var(--ds-color-primary-100);
		color: var(--ds-color-primary-700);
		font-size: 12px;
		font-weight: 700;
	}
	.textos {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 1px;
	}
	.nome {
		font-size: 17px;
		line-height: 22px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.sub {
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.check {
		flex: none;
		color: var(--ds-color-primary-600);
	}
	.mensagem {
		margin: 12px 20px;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.erro {
		color: var(--ds-color-danger-600);
	}
</style>
