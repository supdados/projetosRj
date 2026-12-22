<script lang="ts">
	/**
	 * Admin › Órgãos no celular (até 767px): cartão da última sincronização com o
	 * SIORG, busca, contagem com "Expandir tudo / Recolher tudo" e a árvore num
	 * cartão. Com busca, a árvore dá lugar a resultados planos com o caminho curto.
	 *
	 * Só apresentação: a página (`routes/(app)/admin/orgaos`) carrega, sincroniza e
	 * guarda os nós abertos, iguais aos do desktop. A busca mora aqui porque o
	 * resultado é outro: não abre a árvore, que volta como estava ao limpar.
	 */
	import { onDestroy } from 'svelte';
	import { base } from '$app/paths';
	import type { OrgaoTreeData, SiorgStatusData } from '$lib/types/adminOrgaos';
	import { contagemDeUnidades, resultadosDaBusca, unidadesDaArvore } from '$lib/utils/orgaosAdminMobile';
	import AdminMenuIcon from '$lib/components/AdminMenuIcon.svelte';
	import CampoBuscaMobile from '$lib/components/mobile/CampoBuscaMobile.svelte';
	import CartaoErroMobile from '$lib/components/mobile/CartaoErroMobile.svelte';
	import CartaoVazio from '$lib/components/mobile/CartaoVazio.svelte';
	import EsqueletoLinhas from '$lib/components/mobile/EsqueletoLinhas.svelte';
	import SubpaginaMobile from '$lib/components/mobile/SubpaginaMobile.svelte';
	import OrgaosArvoreMobile from './OrgaosArvoreMobile.svelte';
	import OrgaosResultadosMobile from './OrgaosResultadosMobile.svelte';
	import OrgaosSiorgCartao from './OrgaosSiorgCartao.svelte';

	interface Props {
		/** `null` antes da 1ª carga. */
		dados: OrgaoTreeData | null;
		/** Falha que toma o lugar da árvore; vazio = sem falha. */
		erro: string;
		podeTentar: boolean;
		siorg: SiorgStatusData | null;
		statusIndisponivel: boolean;
		sincronizando: boolean;
		erroDaSync: string;
		abertos: ReadonlySet<number>;
		onRecarregar: () => void;
		onConsultarStatus: () => void;
		onSincronizar: () => void;
		onAlternar: (id: number) => void;
		onExpandirTudo: () => void;
		onRecolherTudo: () => void;
	}

	let {
		dados,
		erro,
		podeTentar,
		siorg,
		statusIndisponivel,
		sincronizando,
		erroDaSync,
		abertos,
		onRecarregar,
		onConsultarStatus,
		onSincronizar,
		onAlternar,
		onExpandirTudo,
		onRecolherTudo
	}: Props = $props();

	/** Mesma espera da busca do desktop. */
	const ATRASO_DA_BUSCA_MS = 120;

	let busca = $state('');
	let termo = $state('');
	let espera: ReturnType<typeof setTimeout> | undefined;

	function agendarBusca(valor: string): void {
		clearTimeout(espera);
		espera = setTimeout(() => (termo = valor.trim()), ATRASO_DA_BUSCA_MS);
	}

	onDestroy(() => clearTimeout(espera));

	const unidades = $derived(unidadesDaArvore(dados?.arvore ?? []));
	const resultados = $derived(termo ? resultadosDaBusca(unidades, termo) : null);
	const contagem = $derived(contagemDeUnidades(dados?.total ?? 0, resultados?.length ?? null));
</script>

<SubpaginaMobile
	titulo="Hierarquia de Órgãos"
	voltar={{ rotulo: 'Voltar para Administração', href: `${base}/administracao` }}
	carregando={!dados && !erro}
>
	<OrgaosSiorgCartao
		{siorg}
		{statusIndisponivel}
		{sincronizando}
		{erroDaSync}
		{onConsultarStatus}
		{onSincronizar}
	/>

	{#if erro}
		<CartaoErroMobile mensagem={erro} onTentar={podeTentar ? onRecarregar : undefined} />
	{:else if !dados}
		<EsqueletoLinhas linhas={6} comDetalhe anuncio="Carregando árvore de órgãos…" />
	{:else if dados.arvore.length === 0}
		<CartaoVazio texto="Nenhum órgão cadastrado">
			{#snippet iconeProprio()}<span class="icone"><AdminMenuIcon kind="orgaos" /></span>{/snippet}
		</CartaoVazio>
	{:else}
		<div>
			<CampoBuscaMobile
				bind:valor={busca}
				semMargem
				placeholder="Buscar por sigla ou nome…"
				rotulo="Buscar órgãos por sigla ou nome"
				onDigitar={agendarBusca}
			/>
			<div class="contagem">
				<p role="status">{contagem}</p>
				{#if !resultados}
					<div class="acoes">
						<button type="button" onclick={onExpandirTudo}>Expandir tudo</button>
						<button type="button" onclick={onRecolherTudo}>Recolher tudo</button>
					</div>
				{/if}
			</div>
		</div>
		{#if resultados}
			<OrgaosResultadosMobile {resultados} />
		{:else}
			<OrgaosArvoreMobile {unidades} {abertos} ocupada={sincronizando} {onAlternar} />
		{/if}
	{/if}
</SubpaginaMobile>

<style>
	.contagem {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		column-gap: 12px;
		margin-top: 14px;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.contagem p {
		margin: 0;
	}
	/* O alvo de 44 avança sobre os respiros de cima e de baixo, sem empurrar a linha. */
	.acoes {
		display: flex;
		margin: -12px -8px;
	}
	.acoes button {
		min-height: 44px;
		padding: 0 8px;
		border: 0;
		border-radius: 10px;
		background: transparent;
		color: var(--ds-color-primary-600);
		font: inherit;
		white-space: nowrap;
	}
	.acoes button:active {
		opacity: 0.6;
	}
	.acoes button:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
	}
	/* O ícone do menu vem numa caixa de 16 com a cor de lá. */
	.icone {
		display: flex;
	}
	.icone > :global(span) {
		width: 40px;
		height: 40px;
		color: var(--ds-color-neutral-400);
	}
</style>
