<script lang="ts">
	/**
	 * Topo do detalhe da tarefa no app mobile (proposta "5 + 7 + 6", aprovada
	 * em 07/12/2026): voltar, "Tarefa #561" (o título do drawer do desktop) e o
	 * "⋯" (só com alguma ação permitida) numa linha (`TopoMobile`) e, embaixo, o
	 * cabeçalho em cartão (`TopoDoDetalheMobile`): a situação numa pílula na cor do chip de
	 * status do desktop, que abre a folha de situação para quem edita o projeto
	 * (a folha trava Finalizada para quem não criou); para quem só lê a pílula é
	 * texto parado, sem `onSituacao`; a descrição como foi
	 * gravada, num estilo só (sem nome derivado nem chapéu: pedido do usuário
	 * de 07/12/2026), em até 4 linhas com "Ler mais", que abre o texto inteiro
	 * no próprio cartão ("Ler menos" recolhe); no pé, o projeto e o código da etapa ("3.19"), que abre a
	 * etapa (ou o projeto, sem etapa). Outra tarefa remonta o cartão
	 * (`{#key}`): o texto volta recolhido.
	 *
	 * O próximo passo segue no botão fixo do rodapé (desenho 1C). Sem `detalhe`
	 * (carregando ou falha) só a primeira linha aparece.
	 *
	 * Exemplo:
	 *   <TarefaCabecalho {tarefaId} {detalhe} projetoTitulo="Painel DEGASE" codigoDaEtapa="3.19"
	 *     onVoltar={voltar} onSituacao={abrirSituacao} onPe={abrirEtapa} />
	 */
	import BotaoIconeMobile from '$lib/components/mobile/BotaoIconeMobile.svelte';
	import TopoMobile from '$lib/components/mobile/TopoMobile.svelte';
	import PilulaSituacao from '$lib/components/mobile/PilulaSituacao.svelte';
	import TopoDoDetalheMobile from '$lib/components/mobile/TopoDoDetalheMobile.svelte';
	import type { TaskDetail } from '$lib/types/taskDrawer';
	import { getStatusLabel } from '$lib/utils/taskStatus';
	import { codigoDaTarefa } from '$lib/utils/topoDoDetalheMobile';

	interface Props {
		tarefaId: number;
		detalhe: TaskDetail | null;
		projetoTitulo: string;
		/** Código "projeto.posição" da etapa ligada (chip do pé); `null` sem etapa. */
		codigoDaEtapa: string | null;
		onVoltar: () => void;
		/** Abre a folha de ações; ausente = sem "⋯" (nenhuma ação permitida). */
		onAcoes?: () => void;
		/** Abre a folha de situação; ausente = pílula parada (quem só lê). */
		onSituacao?: () => void;
		/** Toque no pé (projeto · etapa); ausente = pé parado. */
		onPe?: () => void;
	}

	let { tarefaId, detalhe, projetoTitulo, codigoDaEtapa, onVoltar, onAcoes, onSituacao, onPe }: Props = $props();
</script>

<TopoMobile
	titulo={codigoDaTarefa(tarefaId)}
	voltar={{ rotulo: 'Voltar', onToque: onVoltar }}
	acoes={onAcoes ? botaoMais : undefined}
/>
{#snippet botaoMais()}
	<BotaoIconeMobile icone="mais" rotulo="Mais ações" abre="dialog" onToque={onAcoes} />
{/snippet}

{#if detalhe}
	<div class="topo">
		{#key detalhe.id}
			<TopoDoDetalheMobile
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
	.topo {
		margin-top: 12px;
	}
</style>
