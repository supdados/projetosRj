<script lang="ts">
	/**
	 * "Áreas e Papéis" da ficha: uma linha por vínculo (sigla, nome, papel) que abre
	 * a folha do papel, e "Adicionar área", que abre a árvore. Mesmas regras do
	 * `OrgaoPapelRepeater` do desktop (`utils/orgaoPapel`); tudo fica no rascunho.
	 *
	 * Exemplo:
	 *   <SecaoVinculos {opcoes} vinculos={rascunho.orgaos} onMudar={(v) => (rascunho.orgaos = v)} />
	 */
	import LinhaAcaoMobile from '$lib/components/mobile/LinhaAcaoMobile.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import type { AdminOrgaoOption, AdminUserOrgaoVinculo, OrgaoPapel } from '$lib/types/adminUsers';
	import { mergeVinculosComSelecao, papelLabel, setVinculoPapel } from '$lib/utils/orgaoPapel';
	import { buildOrgaoTree, computeCoveringAncestors } from '$lib/utils/orgaoTree';
	import { opcoesDeArea, textoDosVinculos } from '$lib/utils/usuariosMobile';
	import EtiquetaMobile from './EtiquetaMobile.svelte';
	import FolhaAreas from './FolhaAreas.svelte';
	import FolhaPapel from './FolhaPapel.svelte';

	interface Props {
		opcoes: AdminOrgaoOption[];
		vinculos: AdminUserOrgaoVinculo[];
		onMudar: (vinculos: AdminUserOrgaoVinculo[]) => void;
	}

	let { opcoes, vinculos, onMudar }: Props = $props();

	let folha = $state<'papel' | 'areas' | null>(null);
	// Fica com a última área enquanto a folha do papel sai da tela.
	let areaDoPapel = $state<number | null>(null);

	const areas = $derived(opcoesDeArea(opcoes));
	const areaPorId = $derived(new Map(areas.map((area) => [area.value, area])));
	const ids = $derived(vinculos.map((vinculo) => vinculo.orgao_id));
	const dentroDe = $derived(computeCoveringAncestors(buildOrgaoTree(areas), new Set(ids)));

	function sigla(id: number): string {
		return areaPorId.get(id)?.sigla ?? `#${id}`;
	}

	function abrirPapel(id: number): void {
		areaDoPapel = id;
		folha = 'papel';
	}

	function trocarPapel(papel: OrgaoPapel): void {
		if (areaDoPapel !== null) onMudar(setVinculoPapel(vinculos, areaDoPapel, papel));
		folha = null;
	}

	function remover(): void {
		onMudar(vinculos.filter((vinculo) => vinculo.orgao_id !== areaDoPapel));
		folha = null;
	}
</script>

<section aria-labelledby="ficha-areas">
	<div class="topo">
		<h2 id="ficha-areas">Áreas e Papéis</h2>
		<span class="conta" role="status">{textoDosVinculos(opcoes, vinculos)}</span>
	</div>
	<div class="cartao">
		{#if opcoes.length === 0}
			<p class="vazio">Nenhuma área ativa disponível.</p>
		{:else}
			{#each vinculos as vinculo (vinculo.orgao_id)}
				{@const area = areaPorId.get(vinculo.orgao_id)}
				{@const acima = dentroDe.get(vinculo.orgao_id) ?? null}
				<div class="vinculo">
					<LinhaLista
						rotulo={sigla(vinculo.orgao_id)}
						valor={papelLabel(vinculo.papel)}
						semFio
						onEscolher={() => abrirPapel(vinculo.orgao_id)}
					>
						{#snippet detalhe()}
							{#if area?.nome && area.nome !== area.sigla}<span class="nome">{area.nome}</span>{/if}
							{#if acima !== null}<EtiquetaMobile texto={`dentro de ${sigla(acima)}`} />{/if}
						{/snippet}
					</LinhaLista>
				</div>
			{:else}
				<p class="vazio">Nenhuma área vinculada.</p>
			{/each}
			<LinhaAcaoMobile rotulo="Adicionar área" abreDialogo onAcionar={() => (folha = 'areas')} />
		{/if}
	</div>
</section>

<FolhaPapel
	open={folha === 'papel'}
	area={areaDoPapel === null ? null : (areaPorId.get(areaDoPapel) ?? null)}
	{areas}
	papel={vinculos.find((vinculo) => vinculo.orgao_id === areaDoPapel)?.papel ?? null}
	onEscolher={trocarPapel}
	onRemover={remover}
	onFechar={() => (folha = null)}
/>

<FolhaAreas
	open={folha === 'areas'}
	{areas}
	escolhidas={ids}
	onConfirmar={(novos) => onMudar(mergeVinculosComSelecao(vinculos, novos))}
	onFechar={() => (folha = null)}
/>

<style>
	.topo {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0 12px;
		margin: 0 16px 8px;
		font-size: 13px;
		line-height: 18px;
		color: var(--ds-color-neutral-600);
	}
	h2 {
		margin: 0;
		font-size: 13px;
		line-height: 18px;
		font-weight: 400;
		text-transform: uppercase;
	}
	.conta {
		white-space: nowrap;
	}
	/* O fio é daqui: a `LinhaLista` o esconde quando é a última do contêiner dela. */
	.vinculo,
	.vazio {
		position: relative;
	}
	.vinculo::after,
	.vazio:not(:last-child)::after {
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
	.vinculo :global(.rotulo) {
		font-weight: 600;
	}
	.nome {
		display: block;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.vazio {
		margin: 0;
		padding: 14px 16px;
		font-size: 17px;
		line-height: 22px;
		color: var(--ds-color-neutral-600);
	}
</style>
