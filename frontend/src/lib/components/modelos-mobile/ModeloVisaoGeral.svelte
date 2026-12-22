<script lang="ts">
	/**
	 * 1ª tela da folha do modelo: nome, descrição, o total com a silhueta, as
	 * etapas em linhas (número, nome em até 2 linhas, duração) e, num modelo que
	 * já existe, Duplicar e Excluir no fim. Só mostra e avisa: o rascunho é da
	 * `ModeloFolha`.
	 */
	import AcaoDoTitulo from '$lib/components/mobile/AcaoDoTitulo.svelte';
	import LinhaAcaoMobile from '$lib/components/mobile/LinhaAcaoMobile.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import { larguraDosCodigos } from '$lib/utils/etapasMobile';
	import { resumoDasEtapasDoModelo, type RascunhoDoModelo } from '$lib/utils/modelosMobile';
	import CampoDoModelo from './CampoDoModelo.svelte';
	import SilhuetaDoModelo from './SilhuetaDoModelo.svelte';

	interface Props {
		rascunho: RascunhoDoModelo;
		/** Modelo ainda não criado: sem Duplicar nem Excluir. */
		novo: boolean;
		ocupado: boolean;
		onNome: (nome: string) => void;
		onDescricao: (descricao: string) => void;
		onEtapa: (id: number) => void;
		onNovaEtapa: () => void;
		onLimpar: () => void;
		onDuplicar: () => void;
		onExcluir: () => void;
	}

	let {
		rascunho,
		novo,
		ocupado,
		onNome,
		onDescricao,
		onEtapa,
		onNovaEtapa,
		onLimpar,
		onDuplicar,
		onExcluir
	}: Props = $props();

	const etapas = $derived(rascunho.etapas);
	const temEtapaComNome = $derived(etapas.some((etapa) => etapa.name.trim() !== ''));
	const larguraDoNumero = $derived(larguraDosCodigos([String(etapas.length)]));
</script>

<div class="cartao">
	<CampoDoModelo
		rotulo="Nome do modelo"
		valor={rascunho.nome}
		placeholder="Ex.: Aquisição simples"
		umaLinha
		onMudar={onNome}
	/>
	<CampoDoModelo
		rotulo="Descrição (opcional)"
		valor={rascunho.descricao}
		placeholder="Para que serve este modelo?"
		onMudar={onDescricao}
	/>
</div>

<div class="cartao resumo">
	<p>{resumoDasEtapasDoModelo(etapas)}</p>
	{#if temEtapaComNome}<SilhuetaDoModelo {etapas} />{/if}
</div>

<div class="topo-das-etapas">
	<h3>Etapas</h3>
	<AcaoDoTitulo rotulo="Limpar tudo" abreDialogo onAcionar={onLimpar} />
</div>
<div class="cartao etapas" data-etapas style:--numero-largura={larguraDoNumero}>
	{#each etapas as etapa, indice (etapa.id)}
		<LinhaLista
			numero={String(indice + 1)}
			rotulo={etapa.name.trim() || 'Nome da etapa'}
			rotuloApagado={etapa.name.trim() === ''}
			valor={`${etapa.duration_days} d`}
			onEscolher={() => onEtapa(etapa.id)}
		/>
	{/each}
	<LinhaAcaoMobile rotulo="Adicionar nova etapa" onAcionar={onNovaEtapa} />
</div>

{#if !novo}
	<div class="cartao acoes">
		<LinhaLista rotulo="Duplicar modelo" chevron={false} desativada={ocupado} onEscolher={onDuplicar} />
		<div class="perigo">
			<LinhaLista rotulo="Excluir modelo" chevron={false} desativada={ocupado} onEscolher={onExcluir} />
		</div>
	</div>
{/if}

<style>
	.cartao {
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	.resumo {
		margin-top: 22px;
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 16px;
	}
	.resumo p {
		margin: 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.topo-das-etapas {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		margin: 22px 0 8px;
		padding-left: 16px;
	}
	h3 {
		margin: 0;
		font-size: 13px;
		line-height: 18px;
		font-weight: 400;
		letter-spacing: 0;
		text-transform: uppercase;
		color: var(--ds-color-neutral-600);
	}
	/* Nome em duas linhas: número, duração e chevron acompanham a primeira. */
	.etapas :global(.linha) {
		align-items: flex-start;
	}
	.etapas :global(.numero) {
		line-height: 22px;
		text-align: right;
	}
	.etapas :global(.chevron) {
		margin-top: 5px;
	}
	.acoes {
		margin-top: 22px;
	}
	.acoes > :global(.linha:not(:disabled)) {
		color: var(--ds-color-primary-600);
	}
	/* `contents`: a linha segue filha do cartão e a de cima mantém o fio. */
	.perigo {
		display: contents;
	}
	.perigo :global(.linha:not(:disabled)) {
		color: var(--ds-color-danger-600);
	}
</style>
