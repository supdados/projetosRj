<script lang="ts">
	/**
	 * O que o "⋯" do detalhe da etapa abre no celular, em sequência e nunca uma
	 * folha sobre outra: a folha de ações (`AcoesDoDetalheFolha`), o "Editar
	 * etapa" (a `NovaEtapaFolha` em modo edição), a confirmação de excluir e,
	 * depois de mudar o início, a oferta de levar as etapas seguintes junto.
	 *
	 * Tudo pelos endpoints do desktop: `update-field`, `responsaveis` e
	 * `etapas/reordenar` na edição (`utils/edicaoEtapaMobile`), `/cascade` na
	 * oferta e `/delete` na exclusão, com os mesmos textos e regras (quem vê o
	 * quê: `acoesDaEtapa`). Excluída a etapa, a tela vai para a aba Etapas
	 * (`saidaDaEtapaExcluida`); falha sai no aviso do app, como no desktop.
	 *
	 * Cada gravação termina num aviso só: "Etapa excluída" ou, na edição, o de
	 * `avisoDaEdicao` (com o início mudado, depois da resposta da cascata).
	 *
	 * As outras etapas (posição e o código "114.3" da confirmação) vêm do
	 * detalhe do projeto em cache no momento do toque: o detalhe da etapa só
	 * recebe a própria etapa.
	 *
	 * Exemplo:
	 *   <EtapaAcoesMobile bind:aberta {projetoId} {projetoTitulo} {etapa} {nome}
	 *     acoes={['editar', 'excluir']} {onRecarregar} />
	 */
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import ConfirmacaoMobile from '$lib/components/mobile/ConfirmacaoMobile.svelte';
	import AcoesDoDetalheFolha from './AcoesDoDetalheFolha.svelte';
	import NovaEtapaFolha from './NovaEtapaFolha.svelte';
	import { ApiClientError } from '$lib/api/client';
	import { saveEtapaResponsaveis } from '$lib/api/areas';
	import {
		cascadeDates,
		deleteEtapa,
		peekProjectDetail,
		reorderEtapas,
		updateEtapaField
	} from '$lib/api/projectDetail';
	import { avisoMobile } from '$lib/stores/avisoMobile';
	import { flash } from '$lib/stores/flash';
	import {
		AVISO_DE_ETAPA_EXCLUIDA,
		ROTULOS_DAS_ACOES_DA_ETAPA,
		itensDaFolha,
		confirmacaoDeExcluirEtapa,
		saidaDaEtapaExcluida,
		type AcaoDoDetalhe
	} from '$lib/utils/acoesDoDetalheMobile';
	import {
		CONFIRMACAO_DA_CASCATA,
		avisoDaEdicao,
		gravarEdicaoDaEtapa,
		rascunhoDaEtapa,
		type ApiDaEdicaoDaEtapa,
		type RascunhoDaEtapa,
		type RespostaDaCascata
	} from '$lib/utils/edicaoEtapaMobile';
	import { codigosDasEtapas, etapasDoFluxo } from '$lib/utils/etapasMobile';
	import { mensagemDoErro, semSessao } from '$lib/utils/erroMobile';
	import type { EtapaDetail } from '$lib/types/projectDetail';

	interface Props {
		/** Folha de ações aberta (o "⋯" liga). */
		aberta: boolean;
		projetoId: number;
		projetoTitulo: string;
		etapa: EtapaDetail;
		/** Nome mostrado (título da folha). */
		nome: string;
		acoes: readonly AcaoDoDetalhe[];
		onRecarregar: () => Promise<void>;
	}

	let {
		aberta = $bindable(),
		projetoId,
		projetoTitulo,
		etapa,
		nome,
		acoes,
		onRecarregar
	}: Props = $props();

	const API_DA_EDICAO: ApiDaEdicaoDaEtapa = {
		atualizarCampo: updateEtapaField,
		gravarAreas: saveEtapaResponsaveis,
		reordenar: reorderEtapas
	};

	/** Ação escolhida na folha; abre quando a folha terminar de sair. */
	let pedida: AcaoDoDetalhe | null = null;
	let vista = $state<'editar' | 'excluir' | 'cascata' | null>(null);
	let todas = $state.raw<readonly EtapaDetail[]>([]);
	let base = $state<RascunhoDaEtapa | null>(null);
	let salvando = $state(false);
	let erroDaEdicao = $state<string | null>(null);
	let diasDaCascata = 0;
	let excluindo = false;

	const fluxo = $derived(etapasDoFluxo(todas));
	const idsDoFluxo = $derived(fluxo.map((item) => item.id));
	const outras = $derived(fluxo.filter((item) => item.id !== etapa.id));
	const codigos = $derived(codigosDasEtapas(projetoId, todas));
	const confirmacao = $derived(
		confirmacaoDeExcluirEtapa(codigos.get(etapa.id) ?? null, etapa.descricao, etapa.task_count?.total ?? 0)
	);

	function escolher(acao: AcaoDoDetalhe): void {
		pedida = acao;
		aberta = false;
	}

	function abrirPedida(): void {
		const acao = pedida;
		pedida = null;
		if (acao === null || excluindo) return;
		todas = peekProjectDetail(projetoId)?.etapas ?? [etapa];
		if (acao === 'excluir') {
			vista = 'excluir';
			return;
		}
		base = rascunhoDaEtapa(etapa, idsDoFluxo);
		erroDaEdicao = null;
		vista = 'editar';
	}

	function fecharEdicao(): void {
		if (!salvando) vista = null;
	}

	/** Recusa no meio: o que já passou fica na base (e na tela de trás). */
	async function salvarEdicao(rascunho: RascunhoDaEtapa): Promise<void> {
		if (salvando || base === null) return;
		salvando = true;
		erroDaEdicao = null;
		let gravou = false;
		const alvo = { projetoId, etapaId: etapa.id, idsDoFluxo };
		try {
			const dias = await gravarEdicaoDaEtapa(API_DA_EDICAO, alvo, base, rascunho, (salvo) => {
				base = salvo;
				gravou = true;
			});
			vista = null;
			avisarEdicao(dias, 'pendente');
			await onRecarregar();
			oferecerCascata(dias);
		} catch (falha) {
			if (!semSessao(falha)) erroDaEdicao = mensagemDoErro(falha, 'Falha ao salvar o campo da etapa.');
			if (gravou) void onRecarregar();
		} finally {
			salvando = false;
		}
	}

	function avisarEdicao(dias: number, resposta: RespostaDaCascata): void {
		const texto = avisoDaEdicao(dias, resposta);
		if (texto !== null) avisoMobile.mostrar({ texto });
	}

	/** Como o desktop: só quando o início andou (`daysDiff` do servidor). */
	function oferecerCascata(dias: number): void {
		if (dias === 0) return;
		diasDaCascata = dias;
		vista = 'cascata';
	}

	/** "Manter como está": as outras etapas ficam, mas esta já foi gravada. */
	function dispensarCascata(): void {
		vista = null;
		avisarEdicao(diasDaCascata, 'manter');
	}

	async function aplicarCascata(): Promise<void> {
		vista = null;
		try {
			await cascadeDates(projetoId, { etapa_id: etapa.id, days_diff: diasDaCascata });
			await onRecarregar();
			avisarEdicao(diasDaCascata, 'atualizar');
		} catch (falha) {
			if (!semSessao(falha)) flash.danger(mensagemDoErro(falha, 'Não foi possível concluir a ação.'));
		}
	}

	/** Mesma cor de aviso do desktop (`flashEtapaError`): sem permissão é perigo. */
	function avisarFalha(falha: unknown, padrao: string): void {
		const proibido = falha instanceof ApiClientError && falha.code === 'forbidden';
		flash.show(mensagemDoErro(falha, padrao), proibido ? 'danger' : 'warning');
	}

	async function excluir(): Promise<void> {
		vista = null;
		if (excluindo) return;
		excluindo = true;
		try {
			await deleteEtapa(etapa.id);
		} catch (falha) {
			excluindo = false;
			if (!semSessao(falha)) avisarFalha(falha, 'Falha ao excluir a etapa.');
			return;
		}
		// Recarrega antes de sair: a aba Etapas já chega sem a etapa excluída.
		await onRecarregar().catch(() => undefined);
		sairDaEtapaExcluida();
		avisoMobile.mostrar({ texto: AVISO_DE_ETAPA_EXCLUIDA });
	}

	function sairDaEtapaExcluida(): void {
		const interno = Boolean((page.state as { interno?: boolean }).interno);
		const saida = saidaDaEtapaExcluida(page.url.searchParams, interno);
		if (saida.tipo === 'voltar') history.back();
		else void goto(`${page.url.pathname}${saida.busca}`, { replaceState: true });
	}
</script>

<AcoesDoDetalheFolha
	open={aberta}
	titulo={nome}
	itens={itensDaFolha(acoes, ROTULOS_DAS_ACOES_DA_ETAPA)}
	onEscolher={escolher}
	onFechar={() => (aberta = false)}
	aoSumir={abrirPedida}
/>

{#if base}
	<NovaEtapaFolha
		open={vista === 'editar'}
		{projetoId}
		{projetoTitulo}
		etapas={outras}
		{codigos}
		onFechar={fecharEdicao}
		edicao={{ original: base, enviando: salvando, erro: erroDaEdicao, onSalvar: salvarEdicao }}
	/>
{/if}

<ConfirmacaoMobile
	open={vista === 'excluir'}
	titulo={confirmacao.titulo}
	mensagem={confirmacao.mensagem}
	rotuloConfirmar={confirmacao.rotuloConfirmar}
	rotuloCancelar={confirmacao.rotuloCancelar}
	perigo
	onConfirmar={excluir}
	onCancelar={() => (vista = null)}
/>

<ConfirmacaoMobile
	open={vista === 'cascata'}
	titulo={CONFIRMACAO_DA_CASCATA.titulo}
	mensagem={CONFIRMACAO_DA_CASCATA.mensagem}
	rotuloConfirmar={CONFIRMACAO_DA_CASCATA.rotuloConfirmar}
	rotuloCancelar={CONFIRMACAO_DA_CASCATA.rotuloCancelar}
	onConfirmar={aplicarCascata}
	onCancelar={dispensarCascata}
/>
