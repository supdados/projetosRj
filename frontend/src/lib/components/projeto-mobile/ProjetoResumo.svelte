<script lang="ts">
	/**
	 * Aba "Resumo" do projeto no celular (proposta D, "EEGD primeiro", de
	 * 28/12/2026). Quem só lê e projeto Finalizado veem o mesmo, sem "Adicionar" em
	 * Documentos e sem as seções de Observação e Documentos vazias. De cima para baixo:
	 *
	 * 1. `ProjetoAndamento`: "18 de 22", o objeto 3D do tipo de entrega e um
	 *    tijolo por etapa;
	 * 2. `ProjetoEegd`: a EEGD em trilha. Sem EEGD, vira "Não definido" na grade;
	 * 3. as etapas que pedem ação: "Vencidas"; sem elas, "Em andamento"; sem
	 *    elas, "A fazer" (`secaoDoResumo`). Até 3 linhas; "Ver todas (N)" leva à
	 *    aba Etapas, que começa pelo mesmo grupo. Tudo concluído: sem a seção;
	 * 4. os dados em grade (`camposDaFicha`) e a descrição;
	 * 5. Links, quando houver; Observação (`ObservacaoCartao`) e Documentos
	 *    (`DocumentosSecao`); Projetos relacionados, quando houver.
	 *
	 * Exemplo:
	 *   <ProjetoResumo {dados} {codigos} {hojeIso} onAbrirEtapa={abrirEtapa}
	 *     onVerTodas={verTodasAsEtapas} onRelacionados={abrirRelacionados}
	 *     {podeEditar} {viva} {documentos} {itens} coberto={paginaCoberta}
	 *     onAbrirObservacao={abrirObservacao} onAbrirDocumento={abrirDocumento} onMencao={irParaMencao} />
	 */
	import CelulaDaGrade from '$lib/components/mobile/CelulaDaGrade.svelte';
	import GradeDeCampos from '$lib/components/mobile/GradeDeCampos.svelte';
	import IconeSituacao from '$lib/components/mobile/IconeSituacao.svelte';
	import LinhaAcaoMobile from '$lib/components/mobile/LinhaAcaoMobile.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import TituloDoGrupo from '$lib/components/mobile/TituloDoGrupo.svelte';
	import CartaoDeTexto from './CartaoDeTexto.svelte';
	import DocumentosSecao from './DocumentosSecao.svelte';
	import ObservacaoCartao from './ObservacaoCartao.svelte';
	import ProjetoAndamento from './ProjetoAndamento.svelte';
	import ProjetoEegd from './ProjetoEegd.svelte';
	import { situacaoDaEtapa } from '$lib/utils/situacaoMobile';
	import { legendaDoPrazo, siglasDosResponsaveis } from '$lib/utils/etapasMobile';
	import { camposDaFicha, linksDoProjeto, trilhaDaEegd } from '$lib/utils/fichaDoProjeto';
	import { ETAPAS_A_VISTA, secaoDoResumo } from '$lib/utils/resumoProjetoMobile';
	import { documentoVazio } from '$lib/observacao/documento';
	import type { DocumentosDoProjeto } from '$lib/documentos/documentosDoProjeto.svelte';
	import type { ObservacaoViva } from '$lib/observacao/observacaoViva.svelte';
	import type { ItemDeMencao, RefDaMencao } from '$lib/observacao/tipos';
	import type { EtapaDetail, ProjectDetailData } from '$lib/types/projectDetail';

	interface Props {
		dados: ProjectDetailData;
		/** Código de cada etapa ("3.19"), por id (`codigosDasEtapas`). */
		codigos: ReadonlyMap<number, string>;
		hojeIso: string;
		onAbrirEtapa: (etapaId: number) => void;
		/** "Ver todas (N)": a aba Etapas. */
		onVerTodas: () => void;
		/** "Projetos relacionados": a folha do "⋯". */
		onRelacionados: () => void;
		podeEditar: boolean;
		viva: ObservacaoViva;
		documentos: DocumentosDoProjeto;
		/** O que a Observação pode mencionar. */
		itens: readonly ItemDeMencao[];
		/** A Observação em tela cheia escondeu esta página. */
		coberto: boolean;
		onAbrirObservacao: () => void;
		onAbrirDocumento: (documentoId: number) => void;
		onMencao: (ref: RefDaMencao) => void;
	}

	let {
		dados,
		codigos,
		hojeIso,
		onAbrirEtapa,
		onVerTodas,
		onRelacionados,
		podeEditar,
		viva,
		documentos,
		itens,
		coberto,
		onAbrirObservacao,
		onAbrirDocumento,
		onMencao
	}: Props = $props();

	const projeto = $derived(dados.project);
	const eegd = $derived(trilhaDaEegd(projeto));
	const secao = $derived(secaoDoResumo(dados.etapas, hojeIso));
	const campos = $derived(camposDaFicha(dados));
	const descricao = $derived((projeto.short_description ?? '').trim());
	const temObservacao = $derived(podeEditar || !documentoVazio(viva.doc));
	const links = $derived(linksDoProjeto(projeto));
	const relacionados = $derived(dados.relacionados?.length ?? 0);
</script>

{#snippet linhaDaEtapa(etapa: EtapaDetail)}
	{@const prazo = legendaDoPrazo(etapa, hojeIso)}
	{@const siglas = siglasDosResponsaveis(etapa)}
	{#snippet detalhe()}
		{#if prazo}<span class:perigo={prazo.perigo}>{prazo.texto}</span>{/if}{prazo && siglas ? ' · ' : ''}{siglas}
	{/snippet}
	<LinhaLista
		codigo={codigos.get(etapa.id)}
		rotulo={etapa.descricao?.trim() || 'Etapa sem nome'}
		detalhe={prazo || siglas ? detalhe : undefined}
		onEscolher={() => onAbrirEtapa(etapa.id)}
	>
		{#snippet icone()}<IconeSituacao tipo="etapa" situacao={situacaoDaEtapa(etapa, hojeIso)} />{/snippet}
	</LinhaLista>
{/snippet}

<div class="resumo">
	<ProjetoAndamento etapas={dados.etapas} tipoDeEntrega={projeto.delivery_type} {hojeIso} />

	{#if eegd.length > 0}
		<div class="secao"><ProjetoEegd partes={eegd} /></div>
	{/if}

	{#if secao}
		<section class="secao" aria-labelledby="projeto-resumo-etapas">
			<TituloDoGrupo
				id="projeto-resumo-etapas"
				rotulo={secao.rotulo}
				contagem={secao.etapas.length}
				perigo={secao.grupo === 'vencidas'}
			/>
			<div class="cartao">
				{#each secao.etapas.slice(0, ETAPAS_A_VISTA) as etapa (etapa.id)}{@render linhaDaEtapa(etapa)}{/each}
				{#if secao.etapas.length > ETAPAS_A_VISTA}
					<LinhaAcaoMobile rotulo={`Ver todas (${secao.etapas.length})`} mais={false} onAcionar={onVerTodas} />
				{/if}
			</div>
		</section>
	{/if}

	<div class:secao={secao || eegd.length > 0}>
		<GradeDeCampos rotulo="Detalhes do projeto">
			{#each campos as campo, i (campo.rotulo)}
				<CelulaDaGrade
					rotulo={campo.rotulo}
					valor={campo.valor}
					tom={campo.vazio ? 'apagado' : 'padrao'}
					posicao={campo.posicao}
					linhas={campo.posicao === 'larga' ? 'todas' : 2}
					mencao={campo.mencao}
					fio={i < campos.length - 1}
				/>
			{/each}
		</GradeDeCampos>
	</div>

	{#if descricao}
		<section aria-label="Descrição"><CartaoDeTexto texto={descricao} /></section>
	{/if}

	{#if links.length > 0}
		<section class="secao" aria-labelledby="projeto-resumo-links">
			<TituloDoGrupo id="projeto-resumo-links" rotulo="Links" />
			<GradeDeCampos rotulo="Links">
				{#each links as link, i (i)}
					<CelulaDaGrade
						rotulo={link.rotulo}
						valor={link.texto}
						linkExterno={link.href}
						posicao="larga"
						linhas="todas"
						mencao={link.mencao}
						fio={i < links.length - 1}
					/>
				{/each}
			</GradeDeCampos>
		</section>
	{/if}

	{#if temObservacao}
		<ObservacaoCartao {viva} {itens} pausada={coberto} onAbrir={onAbrirObservacao} {onMencao} />
	{/if}

	{#if podeEditar || documentos.lista.length > 0}
		<DocumentosSecao {documentos} {podeEditar} onAbrir={onAbrirDocumento} />
	{/if}

	{#if relacionados > 0}
		<div class="cartao">
			<LinhaLista rotulo="Projetos relacionados" valor={relacionados} onEscolher={onRelacionados} />
		</div>
	{/if}
</div>

<style>
	.resumo {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.cartao {
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	/* 24 em volta de cada seção com título; 12 entre os outros cartões. */
	.secao {
		margin-top: 12px;
	}
	.perigo {
		color: var(--ds-color-danger-600);
	}
</style>
