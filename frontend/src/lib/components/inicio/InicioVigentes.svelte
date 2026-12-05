<script lang="ts">
	/**
	 * Cartão "Projetos vigentes" do Início mobile: o total e os com atraso, em
	 * duas caixas que abrem a lista de Projetos (Total = vigentes; Com atraso =
	 * já filtrada por atraso). A pílula da área abre a folha que troca o escopo
	 * e, com ele, todos os números.
	 *
	 * Números de `GET /api/dashboard` (`counts.projects.vigente` e `em_atraso`,
	 * já no escopo); o atraso nunca passa do total (`situacaoDosVigentes`).
	 */
	import { base } from '$app/paths';
	import type { DashboardData } from '$lib/types/dashboard';
	import {
		formatarContagem,
		hrefProjetosComAtraso,
		hrefProjetosVigentes,
		situacaoDosVigentes
	} from '$lib/utils/inicioMobile';

	interface Props {
		dados: DashboardData | null;
		estado: 'loading' | 'ready' | 'error';
		rotuloArea: string;
		/** Sem nenhuma área visível (pessoa sem vínculo) a pílula não aparece. */
		mostrarArea: boolean;
		onArea: () => void;
		onRecarregar: () => void;
	}

	let { dados, estado, rotuloArea, mostrarArea, onArea, onRecarregar }: Props = $props();

	const situacao = $derived(
		dados ? situacaoDosVigentes(dados.count_vigente, dados.projetos_em_atraso) : null
	);
</script>

<section
	class="cartao"
	aria-labelledby="inicio-vigentes-titulo"
	aria-busy={!situacao && estado === 'loading'}
>
	<div class="cab">
		<h2 id="inicio-vigentes-titulo">Projetos vigentes</h2>
		{#if mostrarArea}
			<button
				type="button"
				class="area"
				aria-haspopup="dialog"
				aria-label={`Área: ${rotuloArea}. Trocar área`}
				onclick={onArea}
			>
				<span class="area-nome">{rotuloArea}</span>
				<svg viewBox="0 0 12 8" aria-hidden="true">
					<path
						d="M1.5 1.5 6 6l4.5-4.5"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
				</svg>
			</button>
		{/if}
	</div>

	{#if situacao}
		<div class="blocos">
			<a
				class="bloco"
				href={hrefProjetosVigentes(base)}
				aria-label={`Total: ${formatarContagem(situacao.total)} projetos vigentes. Ver lista`}
			>
				<span class="rotulo">Total</span>
				<span class="numero">{formatarContagem(situacao.total)}</span>
			</a>
			<a
				class="bloco"
				href={hrefProjetosComAtraso(base)}
				aria-label={`Com atraso: ${formatarContagem(situacao.comAtraso)} projetos. Ver lista`}
			>
				<span class="rotulo">Com atraso</span>
				<span class="numero atraso">{formatarContagem(situacao.comAtraso)}</span>
			</a>
		</div>
	{:else if estado === 'error'}
		<div class="erro" role="alert">
			<span>Não foi possível carregar.</span>
			<button type="button" class="recarregar" onclick={onRecarregar}>Tentar de novo</button>
		</div>
	{:else}
		<!-- Esqueleto com a MESMA altura: o encaixe na tela não pula quando o dado chega. -->
		<div class="blocos" aria-hidden="true">
			<div class="bloco">
				<span class="rotulo">Total</span>
				<span class="numero"><span class="esqueleto"></span></span>
			</div>
			<div class="bloco">
				<span class="rotulo">Com atraso</span>
				<span class="numero"><span class="esqueleto"></span></span>
			</div>
		</div>
		<span class="sr-only" role="status">Carregando…</span>
	{/if}
</section>

<style>
	/* Medidas do desenho aprovado; a distância até o topo cresce com a sobra
	   da tela (`--e`, medida em JS). */
	.cartao {
		margin-top: calc(12px + var(--e) * 0.2);
		padding: 16px;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
	}
	.cab {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		min-height: 34px;
	}
	/* O título nunca encolhe; nome de área longo encolhe a pílula (reticências). */
	.cab h2 {
		flex: none;
		margin: 0;
		font-family: inherit;
		font-size: 20px;
		line-height: 23px;
		font-weight: 700;
		letter-spacing: 0;
	}
	.area {
		position: relative;
		flex: 0 1 auto;
		min-width: 0;
		height: 34px;
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 0 12px 0 14px;
		border: 1px solid var(--ds-color-neutral-200);
		border-radius: 17px;
		background: var(--ds-color-neutral-0);
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 15px;
		line-height: 18px;
		font-weight: 600;
	}
	/* Alvo de toque de 44px sem engordar a pílula. */
	.area::after {
		content: '';
		position: absolute;
		inset: -5px -2px;
	}
	.area:active {
		background: var(--ds-color-neutral-50);
	}
	.area-nome {
		min-width: 0;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.area svg {
		flex: none;
		width: 11px;
		height: 7px;
		color: var(--ds-color-neutral-600);
	}
	.blocos {
		margin: 14px 0 0;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
	}
	.bloco {
		display: block;
		min-width: 0;
		padding: 12px 0 14px;
		border-radius: 12px;
		background: var(--ds-color-neutral-50);
		color: inherit;
		text-align: center;
		text-decoration: none;
		transition: background-color 0.15s ease;
	}
	a.bloco:active {
		background: var(--ds-color-neutral-100);
	}
	.rotulo {
		display: block;
		font-size: 13px;
		line-height: 16px;
		color: var(--ds-color-neutral-600);
	}
	.numero {
		display: block;
		margin-top: 2px;
		font-size: 32px;
		line-height: 1.15;
		font-weight: 600;
		letter-spacing: -0.4px;
	}
	.numero.atraso {
		color: var(--ds-color-danger-600);
	}
	.esqueleto {
		display: inline-block;
		width: 72px;
		height: 28px;
		vertical-align: middle;
		border-radius: 8px;
		background: var(--ds-color-neutral-100);
	}
	/* Erro: mesma altura dos blocos, com a ação de tentar de novo. */
	.erro {
		margin-top: 14px;
		min-height: 80.8px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 0 12px 0 16px;
		border-radius: 12px;
		background: var(--ds-color-neutral-50);
		font-size: 15px;
		line-height: 18px;
		color: var(--ds-color-neutral-600);
	}
	.recarregar {
		flex: none;
		min-height: 44px;
		padding: 0 16px;
		border: 1px solid var(--ds-color-neutral-200);
		border-radius: 22px;
		background: var(--ds-color-neutral-0);
		color: var(--ds-color-primary-600);
		font: inherit;
		font-weight: 600;
	}
	.recarregar:active {
		background: var(--ds-color-neutral-100);
	}
	.area:focus-visible,
	a.bloco:focus-visible,
	.recarregar:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
	@media (prefers-reduced-motion: reduce) {
		.bloco {
			transition: none;
		}
	}
</style>
