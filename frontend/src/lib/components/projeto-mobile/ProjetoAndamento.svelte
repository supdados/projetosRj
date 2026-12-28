<script lang="ts">
	/**
	 * Cartão que abre o Resumo do projeto no celular (proposta A, "Objeto"):
	 * "18 de 22" grande, "Etapas concluídas", o objeto 3D do tipo de entrega à
	 * direita e, embaixo, um tijolo por etapa na ordem do projeto (azul
	 * concluída, vermelho vencida, cinza o resto). Acima de 30 etapas os tijolos
	 * dão lugar à barra contínua (`pecasDoProgresso`).
	 *
	 * Sem etapas não há conta a mostrar: vira o `CartaoVazio` com o objeto.
	 *
	 * Exemplo:
	 *   <ProjetoAndamento etapas={dados.etapas} tipoDeEntrega={projeto.delivery_type} {hojeIso} />
	 */
	import CartaoVazio from '$lib/components/mobile/CartaoVazio.svelte';
	import { contagemDoProgresso, type EtapaDoFluxo } from '$lib/utils/etapasMobile';
	import { objetoDoProjeto, pecasDoProgresso } from '$lib/utils/resumoProjetoMobile';

	interface Props {
		etapas: readonly EtapaDoFluxo[];
		tipoDeEntrega: string | null;
		hojeIso: string;
	}

	let { etapas, tipoDeEntrega, hojeIso }: Props = $props();

	const LADO_DO_OBJETO = 108;

	const conta = $derived(contagemDoProgresso(etapas, hojeIso));
	const pecas = $derived(pecasDoProgresso(etapas, hojeIso));
	const imagem = $derived(objetoDoProjeto(tipoDeEntrega));
</script>

<!-- Decorativo: o tipo de entrega está escrito nos detalhes. -->
{#snippet objeto()}
	<img
		class="objeto"
		src={imagem}
		width={LADO_DO_OBJETO}
		height={LADO_DO_OBJETO}
		alt=""
		decoding="async"
		draggable="false"
	/>
{/snippet}

{#if conta.total === 0}
	<CartaoVazio iconeProprio={objeto} texto="Nenhuma etapa neste projeto." />
{:else}
	<section class="cartao" aria-label="Progresso das etapas">
		<div class="textos">
			<p class="conta"><span class="feitas">{conta.concluidas}</span> <span class="total">de {conta.total}</span></p>
			<p class="rotulo">Etapas concluídas</p>
		</div>
		{@render objeto()}
		<div class="barra" aria-hidden="true">
			{#each pecas as peca, i (i)}<i class={peca.tom} style:flex-grow={peca.peso}></i>{/each}
		</div>
	</section>
{/if}

<style>
	.cartao {
		position: relative;
		padding: 18px 16px 16px;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
	}
	/* O objeto fica solto no canto: o texto guarda o lugar dele. */
	.textos {
		min-height: 84px;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 2px;
		padding-right: 104px;
	}
	.cartao .objeto {
		position: absolute;
		top: 5px;
		right: 12px;
	}
	.objeto {
		display: block;
	}
	p {
		margin: 0;
	}
	.conta {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		column-gap: 8px;
		color: var(--ds-color-neutral-900);
	}
	.feitas {
		font-size: 44px;
		line-height: 48px;
		font-weight: 700;
		letter-spacing: -0.02em;
	}
	.total {
		font-size: 22px;
		line-height: 28px;
		font-weight: 600;
		color: var(--ds-color-neutral-600);
	}
	.rotulo {
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.barra {
		display: flex;
		gap: 3px;
		height: 14px;
		margin-top: 14px;
	}
	.barra i {
		flex-basis: 0;
		min-width: 3px;
		border-radius: 3px;
		background: var(--campo-mobile);
	}
	.barra .concluida {
		background: var(--ds-color-primary-600);
	}
	.barra .vencida {
		background: var(--ds-color-danger-600);
	}
</style>
