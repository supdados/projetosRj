<script lang="ts">
	/**
	 * Topo do detalhe da tarefa no app mobile (desenho 7A de 05/12/2026): barra
	 * com o "voltar" à esquerda e o contexto (nome do projeto) centralizado em
	 * 15 cinza; abaixo, a descrição da tarefa como CORPO DE TEXTO — 17 regular,
	 * completa, com as quebras de linha de quem escreveu. A tarefa não tem
	 * título separado: a descrição inteira em 26 bold ocupava a tela toda.
	 *
	 * A situação e o próximo passo saíram daqui (desenho 1C): a situação é a 1ª
	 * linha do `TarefaCartaoDetalhes` e o passo é o botão fixo do rodapé.
	 *
	 * Sem `descricao` (carregando ou falha) só a barra aparece. Com `onAcoes`,
	 * o "⋯" fica à direita, espelhando o voltar (a 16 da borda).
	 *
	 * Exemplo:
	 *   <TarefaCabecalho contexto={projetoTitulo} descricao={detalhe?.descricao ?? null}
	 *     onVoltar={() => (tarefaAberta = null)} />
	 */
	import BotaoIconeMobile from '$lib/components/mobile/BotaoIconeMobile.svelte';

	interface Props {
		contexto: string;
		descricao: string | null;
		onVoltar: () => void;
		/** Abre a folha de ações; ausente = sem "⋯" (nenhuma ação permitida). */
		onAcoes?: () => void;
	}

	let { contexto, descricao, onVoltar, onAcoes }: Props = $props();
</script>

<nav class="barra" aria-label="Tarefa">
	<BotaoIconeMobile icone="voltar" rotulo="Voltar" onToque={onVoltar} />
	<p class="contexto">{contexto}</p>
	{#if onAcoes}
		<span class="mais">
			<BotaoIconeMobile icone="mais" rotulo="Mais ações" abre="dialog" onToque={onAcoes} />
		</span>
	{/if}
</nav>
{#if descricao !== null}
	<h1 class="descricao">{descricao}</h1>
{/if}

<style>
	/* Barra de 44 recuada 4 dos dois lados: o voltar e o "⋯" ficam a 16 da borda. */
	.barra {
		position: relative;
		display: flex;
		align-items: center;
		min-height: 44px;
		margin: 0 -4px;
	}
	/* Centralizado na tela (os 4 desfazem o recuo); o padding livra os botões. */
	.contexto {
		position: absolute;
		left: 4px;
		right: 4px;
		top: 50%;
		transform: translateY(-50%);
		margin: 0;
		padding: 0 44px;
		text-align: center;
		pointer-events: none;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	/* Acima do contexto (que é absoluto e vem antes na ordem de pintura). */
	.mais {
		position: relative;
		margin-left: auto;
		display: flex;
	}
	.descricao {
		margin: 12px 0 4px;
		font-size: 17px;
		line-height: 22px;
		font-weight: 400;
		letter-spacing: 0;
		color: var(--ds-color-neutral-900);
		overflow-wrap: anywhere;
		white-space: pre-line;
	}
</style>
