<script lang="ts">
	/**
	 * Árvore de órgãos num cartão, com a aparência da folha "Área"
	 * (`inicio/InicioFolhaArea`): chevron de 44 que gira, ponto nas unidades sem
	 * filhas, sigla e nome. Aqui nada se escolhe, só o chevron responde ao toque.
	 */
	import { buildOrgaoTree, buildOrgaoTreeRows } from '$lib/utils/orgaoTree';
	import type { UnidadeDoAdmin } from '$lib/utils/orgaosAdminMobile';
	import OrgaosEtiquetas from './OrgaosEtiquetas.svelte';

	interface Props {
		unidades: UnidadeDoAdmin[];
		abertos: ReadonlySet<number>;
		/** Sincronização em andamento (`aria-busy`). */
		ocupada: boolean;
		onAlternar: (id: number) => void;
	}

	let { unidades, abertos, ocupada, onAlternar }: Props = $props();

	/** Recuo da folha "Área": 16 por nível, parado no 5º (a árvore chega a 7). */
	const RECUO_PX = 16;
	const NIVEIS_COM_RECUO = 5;

	const arvore = $derived(buildOrgaoTree(unidades));
	const linhas = $derived(buildOrgaoTreeRows(arvore, (id) => abertos.has(id), ''));

	const recuo = (nivel: number): string => `${Math.min(nivel, NIVEIS_COM_RECUO) * RECUO_PX}px`;
</script>

<div class="cartao">
	<ul class="lista" aria-label="Hierarquia de órgãos" aria-busy={ocupada}>
		{#each linhas as linha (linha.value)}
			{@const unidade = linha.option}
			<li class="linha" style:padding-left={recuo(linha.depth)}>
				{#if linha.hasChildren}
					<button
						type="button"
						class="chevron"
						aria-expanded={linha.expanded}
						aria-label={`${linha.expanded ? 'Recolher' : 'Expandir'} ${unidade.label}`}
						onclick={() => onAlternar(linha.value)}
					>
						<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" class:girado={linha.expanded}>
							<path
								d="m9 6 6 6-6 6"
								fill="none"
								stroke="currentColor"
								stroke-width="2.2"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>
					</button>
				{:else}
					<span class="ponto" aria-hidden="true"><span></span></span>
				{/if}
				<span class="textos">
					<span class="sigla">{unidade.label}</span>
					{#if unidade.nome && unidade.sigla}<span class="nome">{unidade.nome}</span>{/if}
				</span>
				<OrgaosEtiquetas etiquetas={unidade.etiquetas} />
			</li>
		{/each}
	</ul>
</div>

<style>
	.lista {
		margin: 0;
		padding: 4px 12px;
		list-style: none;
	}
	.linha {
		display: flex;
		align-items: center;
		min-height: 56px;
	}
	.chevron,
	.ponto {
		flex: none;
		width: 44px;
		height: 48px;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.chevron {
		border: 0;
		border-radius: 12px;
		padding: 0;
		background: transparent;
		color: var(--ds-color-text-muted);
	}
	.chevron:active {
		background: var(--ds-color-surface-chip);
	}
	.chevron:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
	}
	.chevron svg {
		transition: transform 0.16s ease;
	}
	.chevron svg.girado {
		transform: rotate(90deg);
	}
	.ponto span {
		width: 6px;
		height: 6px;
		border-radius: 3px;
		background: var(--ds-color-text-brand);
	}
	.textos {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 6px 8px 6px 0;
	}
	/* A sigla quebra em vez de sumir: em 320, funda e com etiqueta, sobram ~58px. */
	.sigla {
		font-size: 17px;
		line-height: 22px;
		font-weight: 600;
		overflow-wrap: anywhere;
	}
	.nome {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	@media (prefers-reduced-motion: reduce) {
		.chevron svg {
			transition: none;
		}
	}
</style>
