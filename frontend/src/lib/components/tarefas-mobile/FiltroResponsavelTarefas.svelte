<script lang="ts">
	/**
	 * Seção RESPONSÁVEL das folhas de filtro de tarefas: "Eu" primeiro (com as
	 * iniciais do usuário), depois quem aparece nas tarefas (até `limite` e
	 * "Ver todos ›"; um marcado nunca some). Escolha múltipla.
	 *
	 * Sem usuário e sem ninguém nas tarefas, a seção não aparece. "Ver todos"
	 * vale enquanto a folha estiver aberta (a folha desmonta ao fechar).
	 *
	 * Exemplo:
	 *   <FiltroResponsavelTarefas {meuId} meuNome="Jose Hudson" {pessoas}
	 *     marcados={rascunho.responsaveis} onAlternar={(id) => alternar(id)} />
	 */
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import SecaoDoFiltro from './SecaoDoFiltro.svelte';
	import { initialsFromName } from '$lib/utils/commentPresentation';
	import { pessoasVisiveis, type PessoaDoFiltro } from '$lib/utils/filtrosTarefasMobile';

	interface Props {
		meuId: number | null;
		meuNome: string;
		pessoas: readonly PessoaDoFiltro[];
		marcados: readonly number[];
		onAlternar: (id: number) => void;
		/** Pessoas além do "Eu" antes de "Ver todos". */
		limite?: number;
	}

	let { meuId, meuNome, pessoas, marcados, onAlternar, limite = 3 }: Props = $props();

	let verTodos = $state(false);

	const naTela = $derived(verTodos ? pessoas : pessoasVisiveis(pessoas, marcados, limite));
</script>

{#snippet avatar(iniciais: string)}
	<span class="avatar" aria-hidden="true">{iniciais}</span>
{/snippet}

{#if meuId !== null || pessoas.length > 0}
	<SecaoDoFiltro titulo="Responsável">
		{#snippet children(idDoTitulo)}
			<div class="pessoas" role="group" aria-labelledby={idDoTitulo}>
				{#if meuId !== null}
					{@const eu = meuId}
					<LinhaLista rotulo="Eu" marcada={marcados.includes(eu)} multipla onEscolher={() => onAlternar(eu)}>
						{#snippet icone()}{@render avatar(initialsFromName(meuNome))}{/snippet}
					</LinhaLista>
				{/if}
				{#each naTela as pessoa (pessoa.id)}
					<LinhaLista
						rotulo={pessoa.nome}
						marcada={marcados.includes(pessoa.id)}
						multipla
						onEscolher={() => onAlternar(pessoa.id)}
					>
						{#snippet icone()}{@render avatar(pessoa.iniciais)}{/snippet}
					</LinhaLista>
				{/each}
				{#if naTela.length < pessoas.length}
					<LinhaLista rotulo="Ver todos" onEscolher={() => (verTodos = true)} />
				{/if}
			</div>
		{/snippet}
	</SecaoDoFiltro>
{/if}

<style>
	/* Avatar de 28 no lugar do ícone de 22. */
	.pessoas :global(.icone) {
		width: 28px;
		height: 28px;
	}
	.avatar {
		width: 28px;
		height: 28px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		border-radius: 14px;
		background: var(--ds-color-primary-100);
		color: var(--ds-color-primary-700);
		font-size: 12px;
		line-height: 1;
		font-weight: 700;
		letter-spacing: 0.02em;
	}
</style>
