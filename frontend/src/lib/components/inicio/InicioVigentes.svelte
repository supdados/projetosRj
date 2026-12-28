<script lang="ts">
	/**
	 * Cartão "Projetos" do Início mobile: vigentes, em atraso, concluídos e todos,
	 * um por vez no palco que desliza (`InicioPalco`); o toque abre a lista já
	 * filtrada. A pílula da área abre a folha que troca o escopo e, com ele, todos
	 * os números.
	 *
	 * Números de `GET /api/dashboard`, já no escopo; o atraso nunca passa do total
	 * de vigentes (`situacaoDosVigentes`).
	 *
	 * ALTURA: o respiro do palco sai dos vãos entre os blocos, nunca da página. Este
	 * cartão, os atalhos e as coleções dividem 60% da sobra da tela (`--e`): os
	 * primeiros 47px vão para a cena e só o resto (`--resto`, a mesma conta nos três
	 * arquivos) abre os vãos. As margens fixas cederam 14px (4 aqui, 10 nas coleções),
	 * que a cena também ganhou. A soma é a de sempre: o fim da página fica no MESMO
	 * lugar e nada passa por baixo da barra de abas. Não dê altura própria à cena.
	 */
	import type { DashboardData } from '$lib/types/dashboard';
	import { situacaoDosVigentes } from '$lib/utils/inicioMobile';
	import InicioPalco from './InicioPalco.svelte';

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

	const valores = $derived.by((): [number, number, number, number] | null => {
		if (!dados) return null;
		const { total, comAtraso } = situacaoDosVigentes(dados.count_vigente, dados.projetos_em_atraso);
		return [total, comAtraso, dados.count_finalizado, dados.num_projects];
	});
</script>

<section
	class="cartao"
	aria-labelledby="inicio-vigentes-titulo"
	aria-busy={!valores && estado === 'loading'}
>
	<div class="cab">
		<h2 id="inicio-vigentes-titulo">Projetos</h2>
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

	{#if valores}
		<div class="cena"><InicioPalco {valores} /></div>
	{:else if estado === 'error'}
		<div class="cena erro" role="alert">
			<span>Não foi possível carregar.</span>
			<button type="button" class="recarregar" onclick={onRecarregar}>Tentar de novo</button>
		</div>
	{:else}
		<!-- Esqueleto com a MESMA altura: o encaixe na tela não pula quando o dado chega. -->
		<div class="cena espera" aria-hidden="true">
			<span class="esqueleto objeto"></span>
			<span class="esqueleto numero"></span>
		</div>
		<span class="sr-only" role="status">Carregando…</span>
	{/if}
</section>

<style>
	/* `--e` é a sobra da tela, medida em JS; a conta está no topo do arquivo. */
	.cartao {
		--cresce: calc(14px + min(47px, var(--e) * 0.6));
		--resto: max(0px, var(--e) * 0.6 - 47px);
		position: relative;
		isolation: isolate;
		margin-top: calc(8px + var(--resto) * 0.25);
		padding: 16px 0 0;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
	}
	.cab {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		height: 34px;
		padding: 0 16px;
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
	/* Acima da faixa do palco, que sobe por trás do cabeçalho. */
	.area {
		position: relative;
		z-index: 2;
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
	/* 110,8 = o que ficava abaixo do cabeçalho com as duas caixas (14 + 80,8 + 16). */
	.cena {
		--sobe: 50px;
		height: calc(110.8px + var(--cresce));
	}
	/* Nos lugares do palco (`utils/palcoDoInicio`): objeto no eixo dele, número na coluna. */
	.espera {
		position: relative;
		display: flex;
		align-items: center;
	}
	.esqueleto {
		display: block;
		border-radius: 12px;
		background: var(--ds-color-neutral-100);
	}
	.esqueleto.objeto {
		width: 64px;
		height: 74px;
		margin-left: calc(24.5% - 32px);
	}
	.esqueleto.numero {
		position: absolute;
		left: 44%;
		width: 104px;
		height: 46px;
	}
	.erro {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 0 16px;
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
	.recarregar:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
</style>
