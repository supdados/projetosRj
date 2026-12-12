<script lang="ts">
	/**
	 * Folha de escolha única do Novo projeto no celular (Tipo de entrega,
	 * Projetos especiais, Importar modelo): a lista do select do desktop em
	 * linhas com check, busca opcional fixa no topo e "Limpar" no cabeçalho
	 * quando há algo escolhido (o "Selecione…" do desktop, que zera o campo).
	 * Tocar numa linha escolhe e fecha.
	 *
	 * Editar projeto (detalhe do desktop): `opcaoVazia` põe a opção que zera o
	 * campo como 1ª linha, com o texto do menu do desktop ("Sem prioridade",
	 * "Sem tipo", "Sem categoria"), e tira o "Limpar" (seria a mesma função
	 * duas vezes); `obrigatoria` tira o "Limpar" de campo que não fica vazio
	 * (Status, Modelo).
	 *
	 * Exemplo:
	 *   <FolhaEscolhaLista open={folha === 'tipo'} titulo="Tipo de entrega"
	 *     opcoes={tipos.map((t) => ({ valor: t, rotulo: t }))} valor={tipo}
	 *     onEscolher={(v) => (tipo = v)} onFechar={fechar} />
	 */
	import type { Snippet } from 'svelte';
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import CampoBuscaMobile from '$lib/components/mobile/CampoBuscaMobile.svelte';
	import { normalizeSearchText } from '$lib/utils/orgaoTree';
	import type { OpcaoDaFolha } from './tipos';

	interface Props {
		open: boolean;
		titulo: string;
		opcoes: readonly OpcaoDaFolha[];
		/** Valor escolhido; '' = nada. */
		valor: string;
		comBusca?: boolean;
		onEscolher: (valor: string) => void;
		onFechar: () => void;
		/** Ícone de 22 de cada opção (tipo de entrega, projeto especial). */
		iconeDaOpcao?: Snippet<[string]>;
		/** 1ª linha que zera o campo ('' = valor), no lugar do "Limpar". */
		opcaoVazia?: string;
		/** Campo sem valor vazio: nada de "Limpar". */
		obrigatoria?: boolean;
	}

	let {
		open,
		titulo,
		opcoes,
		valor,
		comBusca = false,
		onEscolher,
		onFechar,
		iconeDaOpcao,
		opcaoVazia,
		obrigatoria = false
	}: Props = $props();

	let termo = $state('');

	const todas = $derived<readonly OpcaoDaFolha[]>(
		opcaoVazia === undefined ? opcoes : [{ valor: '', rotulo: opcaoVazia }, ...opcoes]
	);
	const comLimpar = $derived(Boolean(valor) && opcaoVazia === undefined && !obrigatoria);

	const visiveis = $derived.by(() => {
		const busca = normalizeSearchText(termo.trim());
		if (!busca) return todas;
		return todas.filter((opcao) => normalizeSearchText(opcao.rotulo).includes(busca));
	});

	$effect(() => {
		if (open) termo = '';
	});

	function escolher(novo: string): void {
		onEscolher(novo);
		onFechar();
	}
</script>

{#snippet busca()}
	<CampoBuscaMobile bind:valor={termo} placeholder="Buscar" rotulo={`Buscar em ${titulo}`} />
{/snippet}

<FolhaInferior
	{open}
	{titulo}
	{onFechar}
	fixoNoTopo={comBusca ? busca : undefined}
	acao={comLimpar ? { rotulo: 'Limpar', aoTocar: () => escolher('') } : undefined}
>
	<div role="radiogroup" aria-label={titulo}>
		{#each visiveis as opcao (opcao.valor)}
			{#if iconeDaOpcao}
				<LinhaLista rotulo={opcao.rotulo} marcada={opcao.valor === valor} onEscolher={() => escolher(opcao.valor)}>
					{#snippet icone()}{@render iconeDaOpcao(opcao.valor)}{/snippet}
				</LinhaLista>
			{:else}
				<LinhaLista rotulo={opcao.rotulo} marcada={opcao.valor === valor} onEscolher={() => escolher(opcao.valor)} />
			{/if}
		{/each}
	</div>
	{#if visiveis.length === 0}
		<p class="vazio">Nenhum resultado</p>
	{/if}
</FolhaInferior>

<style>
	.vazio {
		margin: 0;
		padding: 24px 20px;
		text-align: center;
		color: var(--ds-color-neutral-600);
		font-size: 15px;
	}
</style>
