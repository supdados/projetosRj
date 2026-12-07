<script lang="ts">
	/**
	 * Folha "Mais filtros" da lista de Projetos no celular, aberta pela pílula
	 * "+N filtros": mostra os filtros do desktop que vieram pela URL e não têm
	 * controle no celular (status, tipo de entrega, coleção, objetivo EEGD…),
	 * cada um com o rótulo e o valor do desktop. Só leitura; "Limpar" tira esses
	 * filtros (Área, Situação e Prioridade ficam) e a tela fecha a folha.
	 *
	 * Os nomes de coleção e objetivo vêm dos mesmos catálogos que o desktop usa
	 * (`GET /api/colecoes`, `GET /api/catalogos/objetivos`), pedidos só quando
	 * o filtro existe, antes de a folha abrir (os nomes já estão lá no toque).
	 *
	 * Exemplo:
	 *   <ProjetosFolhaMaisFiltros open={aberta} {deFora} {area} siglaDaArea="GERII"
	 *     abep={opcoes?.abep_indicadores_options ?? []} onLimpar={limpar}
	 *     onFechar={() => (aberta = false)} />
	 */
	import FolhaInferior from '$lib/components/mobile/FolhaInferior.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import { fetchObjetivosCatalogo, type ObjetivoCatalogo } from '$lib/api/projects';
	import { fetchColecoes, peekColecoes } from '$lib/api/collections';
	import type { ColecaoResumo } from '$lib/types/collections';
	import type { AbepIndicadorOption } from '$lib/types/projects';
	import { linhasDosFiltrosDeFora } from '$lib/utils/projetosFiltrosDeFora';
	import type { FiltrosDeFora } from '$lib/utils/projetosMobile';

	interface Props {
		open: boolean;
		deFora: FiltrosDeFora;
		/** Área em vigor (`apenas_orgao` só vale com ela). */
		area: number | null;
		siglaDaArea: string | null;
		/** `options.abep_indicadores_options` da lista (código → rótulo). */
		abep: readonly AbepIndicadorOption[];
		onLimpar: () => void;
		onFechar: () => void;
	}

	let { open, deFora, area, siglaDaArea, abep, onLimpar, onFechar }: Props = $props();

	let colecoes = $state.raw<ColecaoResumo[] | null>(peekColecoes());
	let objetivos = $state.raw<ObjetivoCatalogo[] | null>(null);

	const linhas = $derived(
		linhasDosFiltrosDeFora(deFora, area, { siglaDaArea, colecoes, objetivos, abep })
	);

	// Catálogo que falhar fica `null`: a linha mostra só o rótulo (o filtro segue valendo).
	$effect(() => {
		if (deFora.colecao === undefined || colecoes !== null) return;
		const controle = new AbortController();
		fetchColecoes(controle.signal)
			.then((lista) => (colecoes = lista))
			.catch(() => undefined);
		return () => controle.abort();
	});

	$effect(() => {
		if (!deFora.objetivo || objetivos !== null) return;
		const controle = new AbortController();
		fetchObjetivosCatalogo(controle.signal)
			.then((lista) => (objetivos = lista))
			.catch(() => undefined);
		return () => controle.abort();
	});
</script>

<FolhaInferior {open} titulo="Mais filtros" {onFechar} acao={{ rotulo: 'Limpar', aoTocar: onLimpar }}>
	<div class="linhas">
		{#each linhas as linha (linha.chave)}
			<LinhaLista rotulo={linha.rotulo}>
				{#snippet detalhe()}{linha.valor}{/snippet}
			</LinhaLista>
		{/each}
	</div>
</FolhaInferior>

<style>
	/* Respiro do desenho entre o cabeçalho e a 1ª linha; fio recuado dos dois
	   lados, como na folha "Filtros". */
	.linhas {
		margin-top: 4px;
	}
	.linhas :global(.linha::after) {
		right: 20px;
	}
	/* O valor (nome da coleção, objetivo EEGD) é o que importa: quebra inteiro. */
	.linhas :global(.detalhe) {
		overflow-wrap: anywhere;
	}
</style>
