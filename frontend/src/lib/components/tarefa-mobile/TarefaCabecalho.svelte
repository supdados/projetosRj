<script lang="ts">
	/**
	 * Topo do detalhe da tarefa no app mobile (proposta "5 + 7 + 6", aprovada
	 * em 07/12/2026): o voltar à esquerda e o "⋯" à direita (só com alguma ação
	 * permitida) e, embaixo, o cabeçalho em cartão (`TopoDoDetalheMobile`):
	 * "Tarefa #561" (o título do drawer do desktop; sem ícone, como a etapa,
	 * desde o ajuste de 07/12/2026) e a situação numa pílula na cor do chip de
	 * status do desktop, que abre a folha de situação para todos (a folha
	 * trava Finalizada para quem não criou, como antes); a descrição como foi
	 * gravada, num estilo só (sem nome derivado nem chapéu: pedido do usuário
	 * de 07/12/2026), em até 4 linhas com "Ler mais", que abre o texto inteiro
	 * no próprio cartão ("Ler menos" recolhe); no pé, o projeto e o código da etapa ("3.19"), que abre a
	 * etapa (ou o projeto, sem etapa). Outra tarefa remonta o cartão
	 * (`{#key}`): o texto volta recolhido.
	 *
	 * O próximo passo segue no botão fixo do rodapé (desenho 1C). Sem `detalhe`
	 * (carregando ou falha) só a barra aparece.
	 *
	 * Exemplo:
	 *   <TarefaCabecalho {detalhe} projetoTitulo="Painel DEGASE" codigoDaEtapa="3.19"
	 *     onVoltar={voltar} onSituacao={abrirSituacao} onPe={abrirEtapa} />
	 */
	import BotaoIconeMobile from '$lib/components/mobile/BotaoIconeMobile.svelte';
	import PilulaSituacao from '$lib/components/mobile/PilulaSituacao.svelte';
	import TopoDoDetalheMobile from '$lib/components/mobile/TopoDoDetalheMobile.svelte';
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
		/** Toque no pé (projeto · etapa); ausente = pé parado. */
		onPe?: () => void;
	}

	let { detalhe, projetoTitulo, codigoDaEtapa, onVoltar, onAcoes, onSituacao, onPe }: Props = $props();
</script>

<nav class="barra" aria-label="Tarefa">
	<BotaoIconeMobile icone="voltar" rotulo="Voltar" onToque={onVoltar} />
	{#if onAcoes}
		<BotaoIconeMobile icone="mais" rotulo="Mais ações" abre="dialog" onToque={onAcoes} />
	{/if}
</nav>

{#if detalhe}
	<div class="topo">
		{#key detalhe.id}
			<TopoDoDetalheMobile
				codigo={codigoDaTarefa(detalhe.id)}
				texto={detalhe.descricao}
				comNome={false}
				projeto={projetoTitulo}
				codigoNoPe={codigoDaEtapa}
				{onPe}
			>
				{#snippet pilula()}
					<PilulaSituacao
						tipo="tarefa"
						situacao={detalhe.status}
						rotulo={getStatusLabel(detalhe.status)}
						onEscolher={onSituacao}
					/>
				{/snippet}
			</TopoDoDetalheMobile>
		{/key}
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
