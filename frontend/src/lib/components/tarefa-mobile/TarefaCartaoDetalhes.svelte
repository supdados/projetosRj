<script lang="ts">
	/**
	 * Cartão de detalhes da tarefa no app mobile: Responsável(is), Prioridade
	 * (vermelho se Alta/Urgente), Tipo, Etapa ("Nenhuma ›" quando não ligada) e
	 * Criada em.
	 *
	 * Só vira toque o que a API deixa mudar: responsáveis, prioridade e tipo
	 * para quem pode editar (`permissions.can_edit` = autor/admin, a mesma trava
	 * do drawer do desktop); a etapa só quando a tarefa ainda não tem uma
	 * (associação inicial, como no desktop). Ligar a etapa é escrita de editor
	 * no backend (`/mover-etapa`), não de autor: o toque fica para todos e o
	 * servidor recusa quem não pode.
	 *
	 * Exemplo:
	 *   <TarefaCartaoDetalhes detalhe={detalhe} onEditar={(campo) => (folha = campo)} />
	 */
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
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

	/** Só quem pode editar ganha o toque; os outros veem a linha parada. */
	function toque(campo: CampoDaTarefa, liberado: boolean): (() => void) | undefined {
		return liberado ? () => onEditar(campo) : undefined;
	}
</script>

<div class="cartao">
	<LinhaLista
		rotulo={rotuloDosResponsaveis(detalhe.assignees.length)}
		valor={detalhe.assignees.length ? null : podeEditar ? 'Adicionar' : 'Nenhum'}
		tomValor="apagado"
		onEscolher={toque('responsaveis', podeEditar)}
	>
		{#snippet fim()}<TarefaResponsaveisResumo responsaveis={detalhe.assignees} comNome />{/snippet}
	</LinhaLista>
	<LinhaLista
		rotulo="Prioridade"
		valor={prioridade ?? 'Nenhuma'}
		tomValor={prioridadeEmDestaque(detalhe.prioridade) ? 'perigo' : prioridade ? 'padrao' : 'apagado'}
		onEscolher={toque('prioridade', podeEditar)}
	/>
	<LinhaLista
		rotulo="Tipo"
		valor={tipo ?? 'Nenhum'}
		tomValor={tipo ? 'padrao' : 'apagado'}
		onEscolher={toque('tipo', podeEditar)}
	/>
	<LinhaLista
		rotulo="Etapa"
		valor={detalhe.etapa?.descricao ?? 'Nenhuma'}
		onEscolher={toque('etapa', podeLigarEtapa)}
	/>
	<LinhaLista rotulo="Criada em" valor={formatIsoDateBRLocalTz(detalhe.created_at) ?? '—'} />
</div>

<style>
	.cartao {
		display: flex;
		flex-direction: column;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
</style>
