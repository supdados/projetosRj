<script lang="ts">
	/**
	 * Passo 3 de 3 do Novo projeto no celular, "Prioridade e responsável" (o
	 * mesmo passo do desktop):
	 *
	 * - PRIORIDADE: as 4 opções em linhas com o ícone de prioridade do app e o
	 *   check (Baixa já vem marcada);
	 * - ÁREA RESPONSÁVEL: com uma área só, ela aparece travada ("Definida pelo
	 *   seu perfil"); sem nenhuma, "Nenhuma área atribuída"; com várias,
	 *   "Selecionar área" abre a árvore COMPLETA das áreas em que a pessoa pode
	 *   criar projetos (`orgaos_assignable_options`), com busca quando a lista é
	 *   longa — a mesma folha de área do Início.
	 *
	 * Exemplo:
	 *   <PassoPrioridadeArea {prioridade} {areas} {areaId} {erroArea} comBusca
	 *     onPrioridade={(p) => (prioridade = p)} onArea={(id) => (areaId = id)} />
	 */
	import StateIcon from '$lib/components/StateIcon.svelte';
	import InicioFolhaArea from '$lib/components/inicio/InicioFolhaArea.svelte';
	import CampoDoCadastro from './CampoDoCadastro.svelte';
	import LinhaDoCadastro from './LinhaDoCadastro.svelte';
	import { PRIORIDADES_DO_PROJETO } from '$lib/utils/cadastroProjeto';
	import { priorityDotColor, priorityIconId } from '$lib/utils/taskLabels';
	import type { OrgaoSelectOption } from '$lib/types/orgaoTreeSelect';

	interface Props {
		prioridade: string;
		/** Áreas em que a pessoa pode criar projetos. */
		areas: OrgaoSelectOption[];
		/** Área escolhida ('' = nenhuma). */
		areaId: string;
		comBusca: boolean;
		erroArea: string | null;
		onPrioridade: (valor: string) => void;
		onArea: (id: string) => void;
	}

	let { prioridade, areas, areaId, comBusca, erroArea, onPrioridade, onArea }: Props = $props();

	let folhaAberta = $state(false);

	const escolhida = $derived(areas.find((area) => String(area.value) === areaId) ?? null);
	const unica = $derived(areas.length === 1 ? areas[0] : null);

	function escolher(opcao: OrgaoSelectOption | null): void {
		folhaAberta = false;
		if (opcao) onArea(String(opcao.value));
	}
</script>

<CampoDoCadastro titulo="Prioridade">
	{#snippet children(idDoRotulo)}
		<div role="radiogroup" aria-labelledby={idDoRotulo}>
			{#each PRIORIDADES_DO_PROJETO as opcao (opcao.value)}
				<LinhaDoCadastro
					texto={opcao.label}
					marcada={prioridade === opcao.value}
					onEscolher={() => onPrioridade(opcao.value)}
				>
					{#snippet icone()}
						<span class="prioridade" style:color={priorityDotColor(opcao.value)}>
							<StateIcon id={priorityIconId(opcao.value)} size={18} />
						</span>
					{/snippet}
				</LinhaDoCadastro>
			{/each}
		</div>
	{/snippet}
</CampoDoCadastro>

<CampoDoCadastro
	titulo="Área responsável"
	erro={erroArea}
	nota={unica ? 'Definida pelo seu perfil' : null}
>
	{#snippet children()}
		{#if areas.length === 0}
			<LinhaDoCadastro texto="Nenhuma área atribuída" desativada />
		{:else if unica}
			<LinhaDoCadastro texto={unica.sigla ?? unica.label} detalhe={unica.nome}>
				{#snippet fim()}
					<svg class="cadeado" viewBox="0 0 20 20" width="16" height="16" aria-label="Travada">
						<rect x="4.5" y="9" width="11" height="7.5" rx="1.5" />
						<path d="M7 9V6.5a3 3 0 0 1 6 0V9" />
					</svg>
				{/snippet}
			</LinhaDoCadastro>
		{:else if escolhida}
			<LinhaDoCadastro
				texto={escolhida.sigla ?? escolhida.label}
				detalhe={escolhida.nome}
				onEscolher={() => (folhaAberta = true)}
			/>
		{:else}
			<LinhaDoCadastro texto="Selecionar área" apagado onEscolher={() => (folhaAberta = true)} />
		{/if}
	{/snippet}
</CampoDoCadastro>

<InicioFolhaArea
	open={folhaAberta}
	titulo="Área responsável"
	comTodas={false}
	opcoes={areas}
	valor={escolhida ? escolhida.value : null}
	{comBusca}
	onEscolher={escolher}
	onFechar={() => (folhaAberta = false)}
/>

<style>
	.prioridade {
		display: flex;
	}
	.cadeado {
		flex: none;
		color: var(--ds-color-neutral-400);
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
	}
</style>
