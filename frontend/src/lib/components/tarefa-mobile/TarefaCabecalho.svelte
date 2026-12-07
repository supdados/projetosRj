<script lang="ts">
	/**
	 * Topo do detalhe da tarefa no app mobile (proposta "5 + 7 + 6", aprovada
	 * em 07/12/2026): o voltar à esquerda e o "⋯" à direita (só com alguma ação
	 * permitida) e, embaixo, o cabeçalho em cartão (`TopoDoDetalheMobile`):
	 * ícone do tipo, "Tarefa #561" (o título do drawer do desktop) e a situação
	 * numa pílula colorida, que abre a folha de situação para todos (a folha
	 * trava Finalizada para quem não criou, como antes); o nome tirado da
	 * descrição (`mancheteDoTexto`, só exibição) e o resto em 3 linhas com
	 * "Ler mais"; no pé, o projeto e o código da etapa ("3.19"), que abre a
	 * etapa (ou o projeto, sem etapa).
	 *
	 * O próximo passo segue no botão fixo do rodapé (desenho 1C). Sem `detalhe`
	 * (carregando ou falha) só a barra aparece.
	 *
	 * Exemplo:
	 *   <TarefaCabecalho {detalhe} projetoTitulo="Painel DEGASE" codigoDaEtapa="3.19"
	 *     onVoltar={voltar} onSituacao={abrirSituacao} onLerMais={abrirLeitor} onPe={abrirEtapa} />
	 */
	import BotaoIconeMobile from '$lib/components/mobile/BotaoIconeMobile.svelte';
	import PilulaSituacao from '$lib/components/mobile/PilulaSituacao.svelte';
	import TopoDoDetalheMobile from '$lib/components/mobile/TopoDoDetalheMobile.svelte';
	import TaskTipoIcon from '$lib/components/TaskTipoIcon.svelte';
	import type { TaskDetail } from '$lib/types/taskDrawer';
	import { getStatusLabel } from '$lib/utils/taskStatus';
	import { codigoDaTarefa } from '$lib/utils/topoDoDetalheMobile';

	interface Props {
		detalhe: TaskDetail | null;
		projetoTitulo: string;
		/** Código "projeto.posição" da etapa ligada (chip do pé); `null` sem etapa. */
		codigoDaEtapa: string | null;
		onVoltar: () => void;
		/** Abre a folha de ações; ausente = sem "⋯" (nenhuma ação permitida). */
		onAcoes?: () => void;
		onSituacao: () => void;
		onLerMais: () => void;
		/** Toque no pé (projeto · etapa); ausente = pé parado. */
		onPe?: () => void;
	}

	let { detalhe, projetoTitulo, codigoDaEtapa, onVoltar, onAcoes, onSituacao, onLerMais, onPe }: Props =
		$props();
</script>

<nav class="barra" aria-label="Tarefa">
	<BotaoIconeMobile icone="voltar" rotulo="Voltar" onToque={onVoltar} />
	{#if onAcoes}
		<BotaoIconeMobile icone="mais" rotulo="Mais ações" abre="dialog" onToque={onAcoes} />
	{/if}
</nav>

{#if detalhe}
	<div class="topo">
		<TopoDoDetalheMobile
			codigo={codigoDaTarefa(detalhe.id)}
			texto={detalhe.descricao}
			projeto={projetoTitulo}
			codigoNoPe={codigoDaEtapa}
			{onPe}
			{onLerMais}
		>
			{#snippet icone()}<TaskTipoIcon tipo={detalhe.tipo_pedido} size={20} />{/snippet}
			{#snippet pilula()}
				<PilulaSituacao
					tipo="tarefa"
					situacao={detalhe.status}
					rotulo={getStatusLabel(detalhe.status)}
					onEscolher={onSituacao}
				/>
			{/snippet}
		</TopoDoDetalheMobile>
	</div>
{/if}

<style>
	.barra {
		display: flex;
		justify-content: space-between;
		min-height: 36px;
	}
	.topo {
		margin-top: 12px;
	}
</style>
