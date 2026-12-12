<script lang="ts">
	/**
	 * Seção 1 de 4 do Novo projeto no celular, "Objetivos e indicadores da
	 * Estratégia Estadual de Governo Digital" — a mesma cascata do desktop
	 * (`ObjetivoPicker`), uma coluna só:
	 *
	 * 1. sem objetivo: a lista numerada dos objetivos (01..11);
	 * 2. com objetivo: "OBJETIVO 05" com "Alterar" (reabre a lista, com
	 *    "Remover objetivo" no fim) e, embaixo, "QUAL O RESULTADO ESPERADO?";
	 * 3. com resultado: "RESULTADO ESPERADO" com "Trocar" e os INDICADORES
	 *    (selecione um ou mais, até 4 — o 5º avisa e não marca).
	 *
	 * O estado vive na `CascataEegd` do fluxo (sobrevive a ir e voltar do resumo).
	 *
	 * Também é a parte EEGD do "Editar projeto" (`projeto-mobile/EditarProjetoFolha`),
	 * com `podeRemover={false}`: no detalhe do desktop o objetivo se troca, mas
	 * não se apaga (o `InlineCombobox` não tem a opção vazia).
	 *
	 * Exemplo:
	 *   <SecaoObjetivosMobile {objetivos} {cascata} />
	 */
	import CampoDoCadastro from './CampoDoCadastro.svelte';
	import LinhaDoCadastro from './LinhaDoCadastro.svelte';
	import LinhaAcaoMobile from '$lib/components/mobile/LinhaAcaoMobile.svelte';
	import { AVISO_LIMITE_INDICADORES, semNumeroInicial } from '$lib/utils/cadastroProjeto';
	import type { CascataEegd } from '$lib/utils/cascataEegd';
	import type { ObjetivoCatalogo } from '$lib/api/projects';

	interface Props {
		objetivos: readonly ObjetivoCatalogo[];
		cascata: CascataEegd;
		/** Linha "Remover objetivo" ao alterar (o Novo projeto tem; o detalhe não). */
		podeRemover?: boolean;
	}

	let { objetivos, cascata, podeRemover = true }: Props = $props();

	let alterandoObjetivo = $state(false);
	let trocandoResultado = $state(false);
	let avisoDeLimite = $state(false);

	const estado = $derived(cascata.estado);
	const indiceDoObjetivo = $derived(objetivos.findIndex((o) => String(o.id) === estado.objetivoId));
	const objetivo = $derived(indiceDoObjetivo >= 0 ? objetivos[indiceDoObjetivo] : null);
	const resultado = $derived(estado.resultados.find((r) => String(r.id) === estado.resultadoId) ?? null);
	const mostrarObjetivos = $derived(!objetivo || alterandoObjetivo);
	const mostrarResultados = $derived(objetivo !== null && !alterandoObjetivo && (!resultado || trocandoResultado));

	const numero = (indice: number): string => String(indice + 1).padStart(2, '0');

	function escolherObjetivo(id: string): void {
		alterandoObjetivo = false;
		trocandoResultado = false;
		avisoDeLimite = false;
		if (id === estado.objetivoId) return;
		void cascata.escolherObjetivo(id);
	}

	function escolherResultado(id: string): void {
		trocandoResultado = false;
		avisoDeLimite = false;
		if (id === estado.resultadoId) return;
		void cascata.escolherResultado(id);
	}

	function alternarIndicador(id: number): void {
		avisoDeLimite = !cascata.alternarIndicador(id);
	}

	function mensagemDosResultados(): string | null {
		if (estado.carregandoResultados) return 'Carregando resultados esperados…';
		if (estado.erroResultados)
			return 'Não foi possível carregar os resultados esperados. Escolha o objetivo novamente para tentar de novo.';
		if (estado.resultados.length === 0) return 'Nenhum resultado esperado disponível para este objetivo.';
		return null;
	}

	function mensagemDosIndicadores(): string | null {
		if (estado.carregandoIndicadores) return 'Carregando indicadores…';
		if (estado.erroIndicadores) return 'Não foi possível carregar os indicadores deste resultado esperado.';
		if (estado.indicadores.length === 0) return 'Nenhum indicador disponível para este resultado esperado.';
		return null;
	}
</script>

{#if objetivos.length === 0}
	<p class="vazio">Nenhum objetivo disponível.</p>
{:else if mostrarObjetivos}
	<CampoDoCadastro titulo="Objetivo">
		{#snippet children(idDoRotulo)}
			<div role="radiogroup" aria-labelledby={idDoRotulo}>
				{#each objetivos as item, indice (item.id)}
					<LinhaDoCadastro
						numero={numero(indice)}
						texto={semNumeroInicial(item.descricao)}
						marcada={String(item.id) === estado.objetivoId}
						onEscolher={() => escolherObjetivo(String(item.id))}
					/>
				{/each}
			</div>
			{#if objetivo && podeRemover}
				<LinhaAcaoMobile rotulo="Remover objetivo" mais={false} fioAcima onAcionar={() => escolherObjetivo('')} />
			{/if}
		{/snippet}
	</CampoDoCadastro>
{:else if objetivo}
	<CampoDoCadastro
		titulo={`Objetivo ${numero(indiceDoObjetivo)}`}
		acao={{ rotulo: 'Alterar', aoTocar: () => (alterandoObjetivo = true) }}
	>
		{#snippet children()}
			<LinhaDoCadastro texto={semNumeroInicial(objetivo.descricao)} />
		{/snippet}
	</CampoDoCadastro>

	{#if mostrarResultados}
		{@const mensagem = mensagemDosResultados()}
		<CampoDoCadastro titulo="Qual o resultado esperado?">
			{#snippet children(idDoRotulo)}
				{#if mensagem}
					<p class="mensagem" role="status">{mensagem}</p>
				{:else}
					<div role="radiogroup" aria-labelledby={idDoRotulo}>
						{#each estado.resultados as item, indice (item.id)}
							<LinhaDoCadastro
								numero={String(indice + 1)}
								texto={item.descricao}
								marcada={String(item.id) === estado.resultadoId}
								onEscolher={() => escolherResultado(String(item.id))}
							/>
						{/each}
					</div>
				{/if}
			{/snippet}
		</CampoDoCadastro>
	{:else if resultado}
		<CampoDoCadastro
			titulo="Resultado esperado"
			acao={{ rotulo: 'Trocar', aoTocar: () => (trocandoResultado = true) }}
		>
			{#snippet children()}
				<LinhaDoCadastro texto={resultado.descricao} />
			{/snippet}
		</CampoDoCadastro>
	{/if}

	{#if estado.resultadoId && !mostrarResultados}
		{@const mensagem = mensagemDosIndicadores()}
		<CampoDoCadastro
			titulo="Indicadores"
			complemento="selecione um ou mais"
			aviso={avisoDeLimite ? AVISO_LIMITE_INDICADORES : null}
		>
			{#snippet children(idDoRotulo)}
				{#if mensagem}
					<p class="mensagem" role="status">{mensagem}</p>
				{:else}
					<div role="group" aria-labelledby={idDoRotulo}>
						{#each estado.indicadores as item (item.id)}
							<LinhaDoCadastro
								texto={item.descricao}
								multipla
								marcada={estado.indicadoresMarcados.includes(item.id)}
								onEscolher={() => alternarIndicador(item.id)}
							/>
						{/each}
					</div>
				{/if}
			{/snippet}
		</CampoDoCadastro>
	{/if}
{/if}

<style>
	.vazio,
	.mensagem {
		margin: 0;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.mensagem {
		padding: 15px 16px;
	}
</style>
