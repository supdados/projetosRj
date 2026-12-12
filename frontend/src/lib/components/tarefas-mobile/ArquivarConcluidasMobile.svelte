<script lang="ts">
	/**
	 * Fluxo "Arquivar concluídas" do celular, o mesmo das três portas do
	 * desktop: pergunta ao servidor o que dá para arquivar (`startArchiveReview`,
	 * escopo congelado), abre a revisão (`ArquivarConcluidasConfirmacao`) e, no
	 * fim, avisa. Sem nada que a pessoa possa arquivar, mostra o aviso da porta
	 * do desktop (`AVISO_SEM_CANDIDATAS[origem]`) e nada abre; falha da consulta
	 * sai no `flash`, como os outros erros do servidor no celular. Lote feito:
	 * "3 tarefas arquivadas." no `AvisoMobile` (o aviso de sucesso do celular)
	 * e `onArquivadas` para a tela buscar a lista de novo.
	 *
	 * A tela chama `abrir(escopo)` (via `bind:this`) e pode ler `consultando`
	 * para apagar a ação enquanto a consulta anda.
	 *
	 * Exemplo:
	 *   <ArquivarConcluidasMobile bind:this={arquivamento} bind:consultando origem="projeto"
	 *     onArquivadas={recarregar} />
	 *   arquivamento?.abrir(escopoDoProjeto(114, idsParaArquivar(concluidas)));
	 */
	import ArquivarConcluidasConfirmacao from './ArquivarConcluidasConfirmacao.svelte';
	import { flash } from '$lib/stores/flash';
	import { avisoMobile } from '$lib/stores/avisoMobile';
	import { archivedMessage, startArchiveReview, type ArchiveReview } from '$lib/utils/taskArchive';
	import { semSessao } from '$lib/utils/erroMobile';
	import {
		AVISO_SEM_CANDIDATAS,
		ERRO_AO_CONSULTAR,
		mensagemDaApi,
		type OrigemDoArquivamento
	} from '$lib/utils/arquivarConcluidasMobile';
	import type { ArchiveFinalizadasInput, ArchiveFinalizadasResult } from '$lib/types/tasks';

	interface Props {
		origem: OrigemDoArquivamento;
		/** Consulta em andamento (a tela apaga a ação). */
		consultando?: boolean;
		onArquivadas: () => void;
	}

	let { origem, consultando = $bindable(false), onArquivadas }: Props = $props();

	let revisao = $state.raw<ArchiveReview | null>(null);

	/** Consulta o escopo e abre a revisão com tudo marcado. */
	export async function abrir(escopo: ArchiveFinalizadasInput): Promise<void> {
		if (consultando || revisao !== null || (escopo.task_ids ?? []).length === 0) return;
		consultando = true;
		try {
			const consultada = await startArchiveReview(escopo);
			if (consultada.candidatas.length === 0) avisarSemCandidatas();
			else revisao = consultada;
		} catch (falha) {
			if (!semSessao(falha)) flash.danger(mensagemDaApi(falha, ERRO_AO_CONSULTAR));
		} finally {
			consultando = false;
		}
	}

	function avisarSemCandidatas(): void {
		const aviso = AVISO_SEM_CANDIDATAS[origem];
		flash.info(aviso.titulo, aviso.descricao ? { description: aviso.descricao } : undefined);
	}

	function aoArquivar(resultado: ArchiveFinalizadasResult): void {
		revisao = null;
		if (resultado.archived_count === 0) flash.info(resultado.message);
		else avisoMobile.mostrar({ texto: archivedMessage(resultado.archived_count) });
		onArquivadas();
	}
</script>

<ArquivarConcluidasConfirmacao {revisao} onCancelar={() => (revisao = null)} onArquivadas={aoArquivar} />
