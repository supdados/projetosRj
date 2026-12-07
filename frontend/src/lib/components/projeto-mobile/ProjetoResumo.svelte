<script lang="ts">
	/**
	 * Aba "Resumo" do projeto no celular: cartão de progresso (barra, "N de M
	 * etapas", "N vencidas") com a próxima etapa, cartão de detalhes (Prioridade,
	 * Tipo de entrega, Processo SEI, Período — só leitura nesta versão) e a
	 * descrição cortada em 3 linhas com "Ler mais".
	 */
	import BarraProgressoEtapas from '$lib/components/mobile/BarraProgressoEtapas.svelte';
	import IconeSituacao from '$lib/components/mobile/IconeSituacao.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import { situacaoDaEtapa } from '$lib/utils/situacaoMobile';
	import { prioridadeLabel } from '$lib/utils/taskLabels';
	import {
		contagemDoProgresso,
		dataCurta,
		periodoDoProjeto,
		proximaEtapa
	} from '$lib/utils/etapasMobile';
	import type { EtapaDetail, ProjectDetailData } from '$lib/types/projectDetail';

	interface Props {
		dados: ProjectDetailData;
		hojeIso: string;
		onAbrirEtapa: (etapaId: number) => void;
	}

	let { dados, hojeIso, onAbrirEtapa }: Props = $props();

	const NAO_INFORMADO = 'Não informado';

	const projeto = $derived(dados.project);
	const progresso = $derived(contagemDoProgresso(dados.etapas, hojeIso));
	const proxima = $derived<EtapaDetail | null>(proximaEtapa(dados.etapas, hojeIso));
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

	function textoDaProxima(etapa: EtapaDetail): string {
		const nome = etapa.descricao?.trim() || 'Etapa sem nome';
		return etapa.data_fim ? `${nome}, até ${dataCurta(etapa.data_fim, hojeIso)}` : nome;
	}
</script>

<div class="resumo">
	<section class="cartao" aria-label="Progresso das etapas">
		<div class="progresso">
			<BarraProgressoEtapas
				concluidas={progresso.concluidas}
				total={progresso.total}
				vencidas={progresso.vencidas}
			/>
		</div>
		{#if proxima}
			{@const etapa = proxima}
			<button type="button" class="proxima" onclick={() => onAbrirEtapa(etapa.id)}>
				<IconeSituacao tipo="etapa" situacao={situacaoDaEtapa(etapa, hojeIso)} />
				<span class="proxima-textos">
					<span class="proxima-rotulo">Próxima etapa</span>
					<span class="proxima-nome">{textoDaProxima(etapa)}</span>
				</span>
				<svg class="chevron" viewBox="0 0 7 12" width="7" height="12" aria-hidden="true">
					<path d="M1 1l5 5-5 5" />
				</svg>
			</button>
		{/if}
	</section>

	<section class="cartao" aria-label="Detalhes do projeto">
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
	/* "SEI-430001/005096/2023" cabe inteiro ao lado de "Processo SEI". */
	.cartao :global(.valor) {
		max-width: 68%;
	}
	.progresso {
		padding: 16px 16px 14px;
	}
	.proxima {
		position: relative;
		width: 100%;
		min-height: 64px;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 16px 14px;
		border: 0;
		background: transparent;
		color: var(--ds-color-neutral-900);
		font: inherit;
		text-align: left;
	}
	.proxima::before {
		content: '';
		position: absolute;
		top: 0;
		left: 16px;
		right: 16px;
		height: 1px;
		background: var(--fio-mobile);
		transform: scaleY(var(--fio-escala));
		transform-origin: top;
	}
	.proxima:active {
		background: var(--ds-color-neutral-50);
	}
	.proxima-textos {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
	}
	.proxima-rotulo {
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.proxima-nome {
		font-size: 17px;
		line-height: 22px;
	}
	.chevron {
		flex: none;
		color: var(--ds-color-neutral-400);
	}
	.chevron path {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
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
	.proxima:focus-visible,
	.ler-mais:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 12px;
	}
</style>
