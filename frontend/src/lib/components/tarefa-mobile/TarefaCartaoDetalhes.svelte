<script lang="ts">
	/**
	 * Campos da tarefa no app mobile, em GRADE com o rótulo em cima do valor
	 * (proposta "5 + 7 + 6" de 07/12/2026, `GradeDeCampos`), na ordem do ajuste
	 * do mesmo dia: Etapa na largura toda (o nome em até 2 linhas),
	 * Prioridade | Tipo e Responsável(is) | Criada em. Responsáveis mostra SÓ
	 * os avatares (até 3 empilhados e "+N"; os nomes vão no nome acessível).
	 * A Situação saiu daqui para a pílula do topo (`TarefaCabecalho`).
	 *
	 * Cada célula abre a MESMA folha que a linha abria, com as mesmas travas:
	 * responsáveis, prioridade e tipo para quem pode editar
	 * (`permissions.can_edit` = autor/admin, a trava do drawer do desktop); a
	 * etapa só quando a tarefa ainda não tem uma (associação inicial, como no
	 * desktop). Ligar a etapa é escrita de editor no backend (`/mover-etapa`),
	 * não de autor: o toque fica para todos e o servidor recusa quem não pode.
	 *
	 * Exemplo:
	 *   <TarefaCartaoDetalhes detalhe={detalhe} onEditar={(campo) => (folha = campo)} />
	 */
	import GradeDeCampos from '$lib/components/mobile/GradeDeCampos.svelte';
	import CelulaDaGrade from '$lib/components/mobile/CelulaDaGrade.svelte';
	import TaskTipoIcon from '$lib/components/TaskTipoIcon.svelte';
	import TarefaResponsaveisResumo from './TarefaResponsaveisResumo.svelte';
	import type { TaskDetail } from '$lib/types/taskDrawer';
	import { prioridadeLabel, tipoLabel } from '$lib/utils/taskLabels';
	import { formatIsoDateBRLocalTz } from '$lib/utils/dateFormat';
	import {
		prioridadeEmDestaque,
		rotuloDosResponsaveis,
		type CampoDaTarefa
	} from '$lib/utils/tarefaMobile';

	interface Props {
		detalhe: TaskDetail;
		onEditar: (campo: CampoDaTarefa) => void;
	}

	let { detalhe, onEditar }: Props = $props();

	const podeEditar = $derived(detalhe.permissions.can_edit);
	const podeLigarEtapa = $derived(!detalhe.etapa && detalhe.project !== null);
	const prioridade = $derived(prioridadeLabel(detalhe.prioridade));
	const tipo = $derived(tipoLabel(detalhe.tipo_pedido));
	const temResponsaveis = $derived(detalhe.assignees.length > 0);

	/** Só quem pode editar ganha o toque; os outros veem a célula parada. */
	function toque(campo: CampoDaTarefa, liberado: boolean): (() => void) | undefined {
		return liberado ? () => onEditar(campo) : undefined;
	}
</script>

<GradeDeCampos rotulo="Detalhes da tarefa">
	<CelulaDaGrade
		rotulo="Etapa"
		valor={detalhe.etapa?.descricao?.trim() || 'Nenhuma'}
		posicao="larga"
		linhas={2}
		fio
		onEscolher={toque('etapa', podeLigarEtapa)}
	/>
	<CelulaDaGrade
		rotulo="Prioridade"
		valor={prioridade ?? 'Nenhuma'}
		tom={prioridadeEmDestaque(detalhe.prioridade) ? 'perigo' : prioridade ? 'padrao' : 'apagado'}
		posicao="esquerda"
		fio
		onEscolher={toque('prioridade', podeEditar)}
	/>
	<CelulaDaGrade
		rotulo="Tipo"
		valor={tipo ?? 'Nenhum'}
		tom={tipo ? 'padrao' : 'apagado'}
		posicao="direita"
		fio
		onEscolher={toque('tipo', podeEditar)}
		conteudo={tipo ? tipoComIcone : undefined}
	/>
	<CelulaDaGrade
		rotulo={rotuloDosResponsaveis(detalhe.assignees.length)}
		valor={temResponsaveis ? null : podeEditar ? 'Adicionar' : 'Nenhum'}
		tom={temResponsaveis ? 'padrao' : 'apagado'}
		posicao="esquerda"
		onEscolher={toque('responsaveis', podeEditar)}
		conteudo={temResponsaveis ? responsaveis : undefined}
	/>
	<CelulaDaGrade
		rotulo="Criada em"
		valor={formatIsoDateBRLocalTz(detalhe.created_at) ?? '—'}
		posicao="direita"
	/>
</GradeDeCampos>

{#snippet responsaveis()}
	<TarefaResponsaveisResumo responsaveis={detalhe.assignees} pilha />
{/snippet}

{#snippet tipoComIcone()}
	<TaskTipoIcon tipo={detalhe.tipo_pedido} size={18} />
	<span class="texto">{tipo}</span>
{/snippet}

<style>
	.texto {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
	}
</style>
