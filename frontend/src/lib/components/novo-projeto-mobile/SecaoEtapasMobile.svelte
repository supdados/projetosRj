<script lang="ts">
	/**
	 * Seção 4 de 4 do Novo projeto no celular, "Etapas" — a mesma do desktop:
	 * "Importar modelo" (folha com busca) e "Data de início" (o calendário abre
	 * dentro do cartão, como na Nova etapa), a prévia das etapas com as datas
	 * em dias úteis e "N etapas · X dias úteis · início em … · término previsto
	 * em …". Depois de importar, a seção vira o aviso "N etapas criadas a partir
	 * do modelo X." (importar de novo duplicaria as etapas).
	 *
	 * Exemplo:
	 *   <SecaoEtapasMobile {modelos} {modeloId} bind:inicio {etapasDoModelo}
	 *     carregando={false} importadas={null} modeloImportado="" onModelo={escolher} />
	 */
	import CampoDoCadastro from './CampoDoCadastro.svelte';
	import LinhaDoCadastro from './LinhaDoCadastro.svelte';
	import FolhaEscolhaLista from './FolhaEscolhaLista.svelte';
	import CalendarioPeriodo from '$lib/components/projeto-mobile/CalendarioPeriodo.svelte';
	import { previaDoModelo } from '$lib/utils/cadastroProjeto';
	import { dataNoChip } from '$lib/utils/calendarioMobile';
	import type { TemplateOption, TemplateStage } from '$lib/api/projects';

	interface Props {
		modelos: readonly TemplateOption[];
		/** Modelo escolhido ('' = não importar). */
		modeloId: string;
		/** Data de início "AAAA-MM-DD" ('' = sem data). */
		inicio: string;
		etapasDoModelo: readonly TemplateStage[];
		carregando: boolean;
		/** Etapas criadas pela importação; `null` = ainda não importou. */
		importadas: number | null;
		modeloImportado: string;
		onModelo: (id: string) => void;
	}

	let {
		modelos,
		modeloId,
		inicio = $bindable(),
		etapasDoModelo,
		carregando,
		importadas,
		modeloImportado,
		onModelo
	}: Props = $props();

	let folhaAberta = $state(false);
	let calendarioAberto = $state(false);

	const nomeDoModelo = $derived(modelos.find((m) => String(m.id) === modeloId)?.name ?? '');
	const previa = $derived(previaDoModelo(etapasDoModelo, inicio));
	const opcoes = $derived(modelos.map((m) => ({ valor: String(m.id), rotulo: m.name })));

	function escolherData(iso: string): void {
		inicio = iso;
		calendarioAberto = false;
	}
</script>

{#if importadas !== null}
	<CampoDoCadastro>
		{#snippet children()}
			<p class="importadas">
				<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="m4.5 10.5 3.5 3.5 7.5-8" /></svg>
				<span>
					{importadas}
					{importadas === 1 ? 'etapa criada' : 'etapas criadas'} a partir do modelo
					<strong>{modeloImportado}</strong>.
				</span>
			</p>
		{/snippet}
	</CampoDoCadastro>
{:else}
	<CampoDoCadastro titulo="Importar modelo">
		{#snippet children()}
			<LinhaDoCadastro
				texto={nomeDoModelo || 'Não importar / limpar etapas'}
				apagado={!nomeDoModelo}
				onEscolher={() => (folhaAberta = true)}
			/>
		{/snippet}
	</CampoDoCadastro>

	<CampoDoCadastro titulo="Data de início" nota="As datas são calculadas em dias úteis a partir daqui.">
		{#snippet children()}
			<div class="linha-data">
				<span>Data de início</span>
				<button
					type="button"
					class="chip"
					class:vazio={!inicio}
					class:ativo={calendarioAberto}
					aria-expanded={calendarioAberto}
					onclick={() => (calendarioAberto = !calendarioAberto)}
				>
					{inicio ? dataNoChip(inicio) : 'Selecionar data'}
				</button>
			</div>
			{#if calendarioAberto}
				<CalendarioPeriodo campo="inicio" inicio={inicio || null} fim={null} onEscolher={escolherData} />
			{/if}
		{/snippet}
	</CampoDoCadastro>

	{#if carregando}
		<p class="mensagem" role="status">Carregando etapas…</p>
	{:else if previa.etapas.length > 0}
		<CampoDoCadastro
			nota={`${previa.etapas.length} ${previa.etapas.length === 1 ? 'etapa' : 'etapas'} · ${previa.totalDias} dias úteis${
				previa.inicio && previa.termino
					? ` · início em ${previa.inicio} · término previsto em ${previa.termino}`
					: ''
			}`}
		>
			{#snippet children()}
				{#each previa.etapas as etapa, indice (indice)}
					<LinhaDoCadastro numero={String(indice + 1)} texto={etapa.name} detalhe={etapa.startText || null}>
						{#snippet fim()}
							<span class="dias">{etapa.duration} {etapa.duration === 1 ? 'dia' : 'dias'}</span>
						{/snippet}
					</LinhaDoCadastro>
				{/each}
			{/snippet}
		</CampoDoCadastro>
	{:else}
		<p class="mensagem">Selecione um modelo para visualizar as etapas importadas.</p>
	{/if}
{/if}

<FolhaEscolhaLista
	open={folhaAberta}
	titulo="Importar modelo"
	{opcoes}
	valor={modeloId}
	comBusca
	onEscolher={onModelo}
	onFechar={() => (folhaAberta = false)}
/>

<style>
	.linha-data {
		position: relative;
		min-height: 52px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 0 16px;
		font-size: 17px;
		line-height: 22px;
	}
	.chip {
		position: relative;
		min-height: 32px;
		padding: 0 10px;
		border: 0;
		border-radius: 8px;
		background: var(--ds-color-neutral-100);
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
		font-variant-numeric: tabular-nums;
	}
	.chip::after {
		content: '';
		position: absolute;
		inset: -6px 0;
	}
	.chip.vazio {
		color: var(--ds-color-neutral-600);
	}
	.chip.ativo {
		background: var(--ds-color-primary-50);
		color: var(--ds-color-primary-700);
		font-weight: 600;
	}
	.chip:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
	.mensagem {
		margin: 24px 0 0;
		padding: 0 16px;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.dias {
		flex: none;
		padding: 3px 10px;
		border-radius: 12px;
		background: var(--ds-color-neutral-100);
		color: var(--ds-color-neutral-600);
		font-size: 13px;
		line-height: 18px;
		font-variant-numeric: tabular-nums;
	}
	.importadas {
		display: flex;
		align-items: flex-start;
		gap: 12px;
		margin: 0;
		padding: 15px 16px;
		font-size: 17px;
		line-height: 22px;
		color: var(--ds-color-neutral-900);
	}
	.importadas svg {
		flex: none;
		margin-top: 1px;
		color: var(--ds-color-success-600);
		fill: none;
		stroke: currentColor;
		stroke-width: 2.4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
