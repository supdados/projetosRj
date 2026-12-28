<script lang="ts">
	/**
	 * Aba "Resumo" da coleção no celular, no molde do Resumo do projeto:
	 *
	 * 1. "Andamento": número-destaque, barra segmentada e legenda
	 *    (`ColecaoAndamentoMobile`);
	 * 2. "Atrasadas N": etapas vencidas de todos os projetos, a mais antiga
	 *    primeiro (3 à vista, "Ver todas" abre o resto);
	 * 3. "Próximos prazos": etapas abertas no prazo, o prazo mais perto primeiro
	 *    (5 à vista).
	 *
	 * Cada etapa mostra o código e o nome ("3.19 - nome", como na aba Etapas do
	 * projeto), o projeto e o prazo, e abre o detalhe dela
	 * (`/projetos/<id>?etapa=<id>`). As listas vêm do cronograma da coleção;
	 * enquanto ele carrega, só o andamento aparece.
	 *
	 * Exemplo:
	 *   <ColecaoResumoMobile {colecao} {cronograma} hojeIso="2026-12-06" />
	 */
	import { base } from '$app/paths';
	import IconeSituacao from '$lib/components/mobile/IconeSituacao.svelte';
	import LinhaAcaoMobile from '$lib/components/mobile/LinhaAcaoMobile.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import TituloDoGrupo from '$lib/components/mobile/TituloDoGrupo.svelte';
	import CartaoVazio from '$lib/components/mobile/CartaoVazio.svelte';
	import ColecaoAndamentoMobile from './ColecaoAndamentoMobile.svelte';
	import {
		etapasAtrasadasDaColecao,
		prazoDaEtapaDoResumo,
		proximosPrazosDaColecao,
		type EtapaDoResumo
	} from '$lib/utils/resumoColecaoMobile';
	import type { ColecaoResumo, CollectionCronogramaData } from '$lib/types/collections';

	interface Props {
		colecao: ColecaoResumo;
		/** `null` = ainda carregando (ou falhou): as listas não aparecem. */
		cronograma: CollectionCronogramaData | null;
		hojeIso: string;
	}

	let { colecao, cronograma, hojeIso }: Props = $props();

	const ATRASADAS_A_VISTA = 3;
	const PROXIMAS_A_VISTA = 5;

	let todasAtrasadas = $state(false);
	let todasProximas = $state(false);

	const atrasadas = $derived(cronograma ? etapasAtrasadasDaColecao(cronograma) : []);
	const proximas = $derived(cronograma ? proximosPrazosDaColecao(cronograma) : []);
</script>

{#snippet listaDeEtapas(
	etapas: readonly EtapaDoResumo[],
	aVista: number,
	todas: boolean,
	alternar: () => void,
	controla: string
)}
	<div class="cartao" id={controla}>
		{#each todas ? etapas : etapas.slice(0, aVista) as etapa (etapa.id)}
			{@const prazo = prazoDaEtapaDoResumo(etapa, hojeIso)}
			<LinhaLista
				rotulo={etapa.nome}
				codigo={etapa.codigo}
				href={`${base}/projetos/${etapa.projetoId}?etapa=${etapa.id}`}
			>
				{#snippet icone()}<IconeSituacao tipo="etapa" situacao={etapa.situacao} />{/snippet}
				{#snippet detalhe()}
					{etapa.projetoNome}{#if prazo}{' · '}<span class:perigo={prazo.perigo}>{prazo.texto}</span>{/if}
				{/snippet}
			</LinhaLista>
		{/each}
		{#if etapas.length > aVista}
			<LinhaAcaoMobile
				rotulo={todas ? 'Ver menos' : `Ver todas (${etapas.length})`}
				mais={false}
				onAcionar={alternar}
			/>
		{/if}
	</div>
{/snippet}

<div class="resumo">
	{#if colecao.etapas_total > 0}
		<ColecaoAndamentoMobile etapas={colecao} />
	{:else}
		<CartaoVazio leve icone="etapas" texto="Nenhuma etapa nos projetos desta coleção." />
	{/if}

	{#if atrasadas.length > 0}
		<section class="secao" aria-labelledby="colecao-resumo-atrasadas">
			<TituloDoGrupo id="colecao-resumo-atrasadas" rotulo="Atrasadas" contagem={atrasadas.length} perigo />
			{@render listaDeEtapas(
				atrasadas,
				ATRASADAS_A_VISTA,
				todasAtrasadas,
				() => (todasAtrasadas = !todasAtrasadas),
				'colecao-resumo-atrasadas-lista'
			)}
		</section>
	{/if}

	{#if proximas.length > 0}
		<section class="secao" aria-labelledby="colecao-resumo-proximas">
			<TituloDoGrupo id="colecao-resumo-proximas" rotulo="Próximos prazos" contagem={proximas.length} />
			{@render listaDeEtapas(
				proximas,
				PROXIMAS_A_VISTA,
				todasProximas,
				() => (todasProximas = !todasProximas),
				'colecao-resumo-proximas-lista'
			)}
		</section>
	{/if}
</div>

<style>
	.secao {
		margin-top: 24px;
	}
	.cartao {
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	.perigo {
		color: var(--ds-color-danger-600);
	}
</style>
