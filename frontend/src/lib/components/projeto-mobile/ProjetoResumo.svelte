<script lang="ts">
	/**
	 * Aba "Resumo" do projeto no celular (proposta A, "Objeto", de 28/12/2026):
	 *
	 * 1. `ProjetoAndamento`: "18 de 22", o objeto 3D do tipo de entrega e um
	 *    tijolo por etapa;
	 * 2. as etapas que pedem ação: "Vencidas"; sem elas, "Em andamento"; sem
	 *    elas, "A fazer" (`secaoDoResumo`). Até 3 linhas; "Ver todas (N)" leva à
	 *    aba Etapas, que começa pelo mesmo grupo. Tudo concluído: sem a seção;
	 * 3. detalhes (Prioridade, Tipo de entrega, Processo SEI, Período, só
	 *    leitura) e a descrição cortada em 3 linhas com "Ler mais".
	 *
	 * Exemplo:
	 *   <ProjetoResumo {dados} {codigos} {hojeIso} onAbrirEtapa={abrirEtapa}
	 *     onVerTodas={verTodasAsEtapas} />
	 */
	import IconeSituacao from '$lib/components/mobile/IconeSituacao.svelte';
	import LinhaAcaoMobile from '$lib/components/mobile/LinhaAcaoMobile.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import TituloDoGrupo from '$lib/components/mobile/TituloDoGrupo.svelte';
	import ProjetoAndamento from './ProjetoAndamento.svelte';
	import { situacaoDaEtapa } from '$lib/utils/situacaoMobile';
	import { prioridadeLabel } from '$lib/utils/taskLabels';
	import { legendaDoPrazo, periodoDoProjeto, siglasDosResponsaveis } from '$lib/utils/etapasMobile';
	import { ETAPAS_A_VISTA, secaoDoResumo } from '$lib/utils/resumoProjetoMobile';
	import type { EtapaDetail, ProjectDetailData } from '$lib/types/projectDetail';

	interface Props {
		dados: ProjectDetailData;
		/** Código de cada etapa ("3.19"), por id (`codigosDasEtapas`). */
		codigos: ReadonlyMap<number, string>;
		hojeIso: string;
		onAbrirEtapa: (etapaId: number) => void;
		/** "Ver todas (N)": a aba Etapas. */
		onVerTodas: () => void;
	}

	let { dados, codigos, hojeIso, onAbrirEtapa, onVerTodas }: Props = $props();

	const NAO_INFORMADO = 'Não informado';

	const projeto = $derived(dados.project);
	const secao = $derived(secaoDoResumo(dados.etapas, hojeIso));
	// Rótulo pelo valor gravado ("media" → "Média"), como o chip do desktop
	// (`ProjectHeader`), sem depender da lista de opções do detalhe.
	const prioridade = $derived(prioridadeLabel(projeto.prioridade) ?? '');
	const processoSei = $derived.by(() => {
		const lista = projeto.sei_processes ?? (projeto.sei_process ? [projeto.sei_process] : []);
		if (lista.length === 0) return '';
		return lista.length === 1 ? lista[0] : `${lista[0]} +${lista.length - 1}`;
	});
	const periodo = $derived(
		periodoDoProjeto(dados.derived.data_inicio_projeto, dados.derived.data_fim_projeto)
	);
	const descricao = $derived((projeto.short_description ?? '').trim());

	let descricaoEl = $state<HTMLParagraphElement | null>(null);
	let descricaoAberta = $state(false);
	let descricaoCortada = $state(false);

	// "Ler mais" só aparece quando o texto passa mesmo das 3 linhas.
	$effect(() => {
		void descricao;
		if (!descricaoEl || descricaoAberta) return;
		descricaoCortada = descricaoEl.scrollHeight > descricaoEl.clientHeight + 1;
	});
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

	<section class="cartao detalhes" class:afastado={secao} aria-label="Detalhes do projeto">
		<LinhaLista
			rotulo="Prioridade"
			valor={prioridade || NAO_INFORMADO}
			tomValor={prioridade ? 'padrao' : 'apagado'}
		/>
		<LinhaLista
			rotulo="Tipo de entrega"
			valor={projeto.delivery_type || NAO_INFORMADO}
			tomValor={projeto.delivery_type ? 'padrao' : 'apagado'}
		/>
		<LinhaLista
			rotulo="Processo SEI"
			valor={processoSei || NAO_INFORMADO}
			tomValor={processoSei ? 'padrao' : 'apagado'}
		/>
		<LinhaLista
			rotulo="Período"
			valor={periodo || NAO_INFORMADO}
			tomValor={periodo ? 'padrao' : 'apagado'}
		/>
	</section>

	{#if descricao}
		<section class="cartao descricao" aria-label="Descrição">
			<p bind:this={descricaoEl} class="texto" class:cortado={!descricaoAberta}>{descricao}</p>
			{#if descricaoCortada || descricaoAberta}
				<button
					type="button"
					class="ler-mais"
					aria-expanded={descricaoAberta}
					onclick={() => (descricaoAberta = !descricaoAberta)}
				>
					{descricaoAberta ? 'Ler menos' : 'Ler mais'}
				</button>
			{/if}
		</section>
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
	/* "SEI-430001/005096/2023" cabe ao lado de "Processo SEI" a partir de 390 de
	   largura; em tela mais estreita o valor desce inteiro para a 2ª linha. */
	.detalhes :global(.linha) {
		flex-wrap: wrap;
		row-gap: 2px;
	}
	.detalhes :global(.textos) {
		flex: 1 0 auto;
	}
	.detalhes :global(.valor) {
		max-width: 100%;
	}
	/* 24 em volta da seção de etapas; 12 entre os outros cartões. */
	.secao,
	.afastado {
		margin-top: 12px;
	}
	.perigo {
		color: var(--ds-color-danger-600);
	}
	.descricao {
		padding: 14px 16px;
	}
	.texto {
		margin: 0;
		font-size: 17px;
		line-height: 23px;
		white-space: pre-line;
		overflow-wrap: anywhere;
	}
	.texto.cortado {
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.ler-mais {
		min-height: 44px;
		margin: -6px 0 -12px;
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--ds-color-primary-600);
		font: inherit;
		font-size: 17px;
	}
	.ler-mais:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 12px;
	}
</style>
