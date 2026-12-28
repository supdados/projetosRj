<script lang="ts">
	/**
	 * Cartão de campos em GRADE de duas colunas, com o rótulo em cima do valor
	 * (proposta "5 + 7 + 6" de 07/12/2026). Nos detalhes da tarefa e da etapa e
	 * no Resumo do projeto; o resto do app segue em linhas (`LinhaLista`). Com o
	 * rótulo em cima, nome comprido nunca corta o rótulo ("Respons…").
	 *
	 * As células são `CelulaDaGrade` (larga = as duas colunas; esquerda/direita
	 * com o fio vertical entre elas; `fio` = fio embaixo, menos na última linha).
	 *
	 * Exemplo:
	 *   <GradeDeCampos rotulo="Detalhes da etapa">
	 *     <CelulaDaGrade rotulo="Início" valor="29/12/2025" posicao="esquerda" fio />
	 *     <CelulaDaGrade rotulo="Fim" valor="19/08/2026" tom="perigo" posicao="direita" fio />
	 *     <CelulaDaGrade rotulo="Responsável" valor="SUPIM" posicao="larga" />
	 *   </GradeDeCampos>
	 */
	import type { Snippet } from 'svelte';

	interface Props {
		/** Nome acessível do grupo de campos. */
		rotulo: string;
		children: Snippet;
	}

	let { rotulo, children }: Props = $props();
</script>

<div class="grade" role="group" aria-label={rotulo}>{@render children()}</div>

<style>
	.grade {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
</style>
