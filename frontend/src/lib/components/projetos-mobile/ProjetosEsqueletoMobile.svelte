<script lang="ts">
	/**
	 * Esqueleto da lista de Projetos no celular enquanto a 1ª página não chega:
	 * quatro cartões cinza no formato do `ProjetoCartaoMobile` (título, sigla da
	 * área, trilho e legenda), para a lista não pular quando os dados entram.
	 *
	 * Exemplo:
	 *   {#if estado === 'carregando'}<ProjetosEsqueletoMobile />{/if}
	 */
</script>

<ul class="esqueletos" aria-hidden="true">
	{#each [0, 1, 2, 3] as indice (indice)}
		<li class="esqueleto">
			<span class="linha-cinza larga"></span>
			<span class="linha-cinza curta"></span>
			<span class="trilho-cinza"></span>
			<span class="linha-cinza legenda"></span>
		</li>
	{/each}
</ul>

<style>
	.esqueletos {
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.esqueleto {
		display: flex;
		flex-direction: column;
		padding: 16px;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
	}
	.linha-cinza,
	.trilho-cinza {
		display: block;
		border-radius: 4px;
		background: var(--ds-color-neutral-100);
	}
	.linha-cinza.larga {
		width: 72%;
		height: 17px;
	}
	.linha-cinza.curta {
		width: 38%;
		height: 14px;
		margin-top: 9px;
	}
	.trilho-cinza {
		height: 6px;
		margin-top: 18px;
		border-radius: 3px;
	}
	.linha-cinza.legenda {
		width: 30%;
		height: 12px;
		margin-top: 10px;
	}
</style>
