<script lang="ts">
	/**
	 * Resultados da busca de Órgãos no celular: lista plana com sigla, nome e o
	 * caminho curto ("em SETD › GABSEC"), que distingue siglas repetidas.
	 */
	import CartaoVazio from '$lib/components/mobile/CartaoVazio.svelte';
	import type { ResultadoDaBusca } from '$lib/utils/orgaosAdminMobile';
	import OrgaosEtiquetas from './OrgaosEtiquetas.svelte';

	interface Props {
		resultados: ResultadoDaBusca[];
	}

	let { resultados }: Props = $props();
</script>

{#if resultados.length === 0}
	<CartaoVazio leve icone="busca" texto="Nenhuma unidade encontrada" />
{:else}
	<ul class="cartao" aria-label="Unidades encontradas">
		{#each resultados as { unidade, caminho } (unidade.value)}
			<li class="linha">
				<span class="textos">
					<span class="sigla">{unidade.label}</span>
					{#if unidade.nome && unidade.sigla}<span class="nome">{unidade.nome}</span>{/if}
					{#if caminho}<span class="caminho">{caminho}</span>{/if}
				</span>
				<OrgaosEtiquetas etiquetas={unidade.etiquetas} />
			</li>
		{/each}
	</ul>
{/if}

<style>
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.linha {
		position: relative;
		display: flex;
		align-items: center;
		min-height: 50px;
		padding: 10px 0 10px 16px;
	}
	.linha:not(:last-child)::after {
		content: '';
		position: absolute;
		left: 16px;
		right: 0;
		bottom: 0;
		height: 1px;
		background: var(--fio-mobile);
		transform: scaleY(var(--fio-escala));
		transform-origin: bottom;
	}
	.textos {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding-right: 16px;
	}
	/* A sigla é o que se procura: quebra em vez de sumir nas reticências. */
	.sigla {
		font-size: 17px;
		line-height: 22px;
		font-weight: 600;
		overflow-wrap: anywhere;
	}
	.nome,
	.caminho {
		color: var(--ds-color-neutral-600);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.nome {
		font-size: 15px;
		line-height: 20px;
	}
	/* neutral-600, não o 400 da folha "Área", que reprova em contraste. */
	.caminho {
		font-size: 13px;
		line-height: 18px;
	}
</style>
