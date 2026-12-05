<script lang="ts">
	/**
	 * Folha "Situação da tarefa" do app mobile: as 5 situações do sistema, cada
	 * uma com o seu ícone, e o check na atual. Para quem não pode finalizar
	 * (`can_finalize` falso na API), Finalizada fica desativada com cadeado e a
	 * mensagem do backend aparece embaixo.
	 *
	 * Quem chama grava (`onEscolher`) e devolve o erro do servidor em `erro`;
	 * a folha só desenha. Usada no detalhe da tarefa e na Nova tarefa.
	 *
	 * Exemplo:
	 *   <TarefaFolhaSituacao open={folha} statusAtual={tarefa.status}
	 *     podeFinalizar={tarefa.permissions.can_finalize} erro={erro}
	 *     onEscolher={gravar} onFechar={() => (folha = false)} />
	 */
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import IconeSituacao from '$lib/components/mobile/IconeSituacao.svelte';
	import { MENSAGEM_SO_O_CRIADOR_FINALIZA, opcoesDeSituacao } from '$lib/utils/tarefaMobile';
	import type { TaskStatus } from '$lib/utils/taskStatus';

	interface Props {
		open: boolean;
		statusAtual: string;
		podeFinalizar: boolean;
		/** Gravando: as opções não reagem de novo. */
		salvando?: boolean;
		/** Recusa do servidor (ex.: 403 de finalizar). */
		erro?: string | null;
		onEscolher: (status: TaskStatus) => void;
		onFechar: () => void;
	}

	let {
		open,
		statusAtual,
		podeFinalizar,
		salvando = false,
		erro = null,
		onEscolher,
		onFechar
	}: Props = $props();

	const opcoes = $derived(opcoesDeSituacao(statusAtual, podeFinalizar));
	const temBloqueio = $derived(opcoes.some((o) => o.bloqueada));

	/** Tocar na atual só fecha; durante a gravação nada reage. */
	function escolher(valor: TaskStatus, marcada: boolean): void {
		if (salvando) return;
		if (marcada) onFechar();
		else onEscolher(valor);
	}
</script>

<FolhaInferior {open} titulo="Situação da tarefa" {onFechar}>
	<div class="opcoes" role="radiogroup" aria-label="Situação da tarefa" aria-busy={salvando}>
		{#each opcoes as opcao (opcao.valor)}
			<LinhaLista
				rotulo={opcao.rotulo}
				marcada={opcao.marcada}
				desativada={opcao.bloqueada}
				onEscolher={() => escolher(opcao.valor, opcao.marcada)}
			>
				{#snippet icone()}
					<span class="icone" class:apagado={opcao.bloqueada}>
						<IconeSituacao tipo="tarefa" situacao={opcao.valor} />
					</span>
				{/snippet}
				{#snippet fim()}
					{#if opcao.bloqueada}
						<svg class="cadeado" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
							<rect x="4" y="9" width="12" height="9" rx="2" fill="none" stroke="currentColor" stroke-width="1.6" />
							<path d="M6.8 9V6.6a3.2 3.2 0 0 1 6.4 0V9" fill="none" stroke="currentColor" stroke-width="1.6" />
						</svg>
					{/if}
				{/snippet}
			</LinhaLista>
		{/each}
	</div>
	{#if temBloqueio}
		<p class="aviso">{MENSAGEM_SO_O_CRIADOR_FINALIZA}</p>
	{/if}
	{#if erro}
		<p class="erro" role="alert">{erro}</p>
	{/if}
</FolhaInferior>

<style>
	.opcoes {
		display: flex;
		flex-direction: column;
	}
	.icone {
		display: flex;
	}
	.apagado {
		opacity: 0.45;
	}
	.cadeado {
		flex: none;
		color: var(--ds-color-neutral-400);
	}
	.aviso,
	.erro {
		margin: 14px 20px 0;
		font-size: 13px;
		line-height: 18px;
		color: var(--ds-color-neutral-600);
	}
	.erro {
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-danger-600);
	}
</style>
