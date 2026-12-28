<script lang="ts">
	/**
	 * EEGD do projeto no Resumo do celular: Objetivo, Resultado esperado e
	 * Indicadores ligados por uma trilha, na ordem da cascata do desktop. Só o que
	 * está preenchido (`trilhaDaEegd`); o fio liga um ponto ao seguinte e nunca
	 * passa do último. Os pontos são desenho, não situação.
	 *
	 * Exemplo:
	 *   <ProjetoEegd partes={trilhaDaEegd(projeto)} />
	 */
	import TituloDoGrupo from '$lib/components/mobile/TituloDoGrupo.svelte';
	import type { ParteDaEegd } from '$lib/utils/fichaDoProjeto';

	interface Props {
		partes: readonly ParteDaEegd[];
	}

	let { partes }: Props = $props();
</script>

<section aria-labelledby="projeto-resumo-eegd">
	<TituloDoGrupo id="projeto-resumo-eegd" rotulo="EEGD" />
	<dl class="trilha">
		{#each partes as parte (parte.rotulo)}
			<div class="parte">
				<dt>{parte.rotulo}</dt>
				{#each parte.textos as texto, i (i)}<dd>{texto}</dd>{/each}
			</div>
		{/each}
	</dl>
</section>

<style>
	.trilha {
		margin: 0;
		padding: 14px 16px;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
	}
	.parte {
		position: relative;
		padding: 0 0 18px 28px;
	}
	.parte:last-child {
		padding-bottom: 0;
	}
	/* Ponto de 10 no meio da linha do rótulo (18). */
	.parte::before {
		content: '';
		position: absolute;
		z-index: 1;
		top: 4px;
		left: 2px;
		width: 10px;
		height: 10px;
		box-sizing: border-box;
		border: 2px solid var(--ds-color-primary-600);
		border-radius: 50%;
		background: var(--ds-color-neutral-0);
	}
	.parte:last-child::before {
		background: var(--ds-color-primary-600);
	}
	/* Do centro de um ponto ao centro do seguinte. */
	.parte:not(:last-child)::after {
		content: '';
		position: absolute;
		top: 9px;
		bottom: -9px;
		left: 6px;
		width: 2px;
		background: var(--ds-color-neutral-300);
	}
	dt {
		font-size: 13px;
		line-height: 18px;
		font-weight: 400;
		color: var(--ds-color-neutral-600);
	}
	dd {
		margin: 2px 0 0;
		font-size: 17px;
		line-height: 22px;
		overflow-wrap: anywhere;
	}
	dd + dd {
		margin-top: 10px;
	}
</style>
