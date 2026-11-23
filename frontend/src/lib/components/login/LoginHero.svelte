<script lang="ts">
	/**
	 * Coluna esquerda da tela de login: chamada do produto e os quatro números
	 * públicos (Áreas, Projetos Vigentes, Concluídos, Tarefas). Portado de
	 * templates/auth/login.html:170-193 e static/css/auth/login.css:85-155.
	 *
	 * O bloco dos números tem altura FIXA nos três estados (carregando, pronto,
	 * falhou): o título está centrado na coluna e saltaria se o bloco nascesse ou
	 * sumisse depois do `GET /api/login/contexto`. Na falha, os números ficam
	 * ocultos (espaço vazio). Só a partir de 960px — abaixo disso a tela é só o
	 * painel de acesso.
	 *
	 * `min-w-0` na coluna: sem ele a largura mínima dela era a da faixa de
	 * números (~680px) e, com o painel fixo em 540px, a página rolava na
	 * horizontal entre 960 e ~1240px, cortando o painel. Os números quebram
	 * linha no lugar de estourar.
	 */
	import Skeleton from '$lib/components/Skeleton.svelte';
	import type { LoginEstatisticas } from '$lib/types/login';

	interface Props {
		/** Números do contexto; `null` enquanto carrega ou se a busca falhou. */
		estatisticas: LoginEstatisticas | null;
		/** Mostra o skeleton no lugar dos números enquanto o contexto não chega. */
		carregando?: boolean;
	}

	let { estatisticas, carregando = false }: Props = $props();

	interface ItemEstatistica {
		rotulo: string;
		valor: number;
	}

	const ROTULOS = ['Áreas', 'Projetos Vigentes', 'Concluídos', 'Tarefas'] as const;
	const formatador = new Intl.NumberFormat('pt-BR');

	const itens = $derived<ItemEstatistica[]>(
		estatisticas
			? [
					{ rotulo: ROTULOS[0], valor: estatisticas.areas },
					{ rotulo: ROTULOS[1], valor: estatisticas.projetos_vigentes },
					{ rotulo: ROTULOS[2], valor: estatisticas.projetos_finalizados },
					{ rotulo: ROTULOS[3], valor: estatisticas.tarefas }
				]
			: []
	);

	// Todo item leva o separador à esquerda; a lista recua 89px (44 de margem +
	// 1 de borda + 44 de recuo) dentro de um pai com overflow oculto, então o
	// separador do PRIMEIRO item de cada linha fica fora da área visível. Com
	// quebra de linha, `.lp-stat + .lp-stat` deixaria um traço no início da 2ª.
	const listaCls = '-ml-[89px] flex flex-wrap gap-y-4';
	const itemCls = 'ml-[44px] border-l border-border-subtle pl-[44px]';
</script>

<section
	class="hidden min-w-0 flex-1 flex-col justify-center px-[72px] pb-[140px] pt-[60px] min-[960px]:flex"
	aria-label="Sobre o ProjetosRJ"
>
	<div class="lp-hero">
		<h1
			class="mb-[15px] font-heading text-[length:clamp(1.5rem,3.5vw,2rem)] font-extrabold leading-tight tracking-tight text-text-primary"
		>
			Gerencie seus <span class="text-brand">projetos digitais</span> <br /> do Estado do Rio de Janeiro.
		</h1>
	</div>

	<!-- 49px = número (28px, line-height 1) + 5px + rótulo (16px): reserva a altura
	     nos três estados. Abaixo de 1366px a faixa pode quebrar em 2 linhas
	     (49 + 16 de gap + 49 = 114px) e o skeleton, mais estreito que os números
	     reais, pode caber em 1: reservar as 2 linhas ali evita o salto do título
	     quando os números chegam. -->
	<div class="lp-stats mt-[52px] min-h-[114px] overflow-hidden min-[1366px]:min-h-[49px]">
		{#if itens.length > 0}
			<ul class={listaCls}>
				{#each itens as item (item.rotulo)}
					<li class={itemCls}>
						<div
							class="font-heading text-3xl font-extrabold leading-none tracking-tight text-text-primary"
						>
							{formatador.format(item.valor)}
						</div>
						<div class="mt-[5px] text-xs font-semibold uppercase tracking-caps text-text-muted">
							{item.rotulo}
						</div>
					</li>
				{/each}
			</ul>
		{:else if carregando}
			<ul class={listaCls} aria-hidden="true">
				{#each ROTULOS as rotulo (rotulo)}
					<li class={itemCls}>
						<Skeleton class="h-7 w-16 rounded-md" />
						<Skeleton class="mt-[9px] h-3 w-20 rounded-sm" />
					</li>
				{/each}
			</ul>
		{/if}
	</div>
</section>

<style>
	.lp-hero {
		opacity: 0;
		animation: lp-slide-up 0.8s ease forwards 0.4s;
	}

	.lp-stats {
		opacity: 0;
		animation: lp-slide-up 0.8s ease forwards 0.85s;
	}

	@keyframes lp-slide-up {
		from {
			opacity: 0;
			transform: translateY(20px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}

	/* Movimento reduzido: chamada e números já no lugar, sem subida. */
	@media (prefers-reduced-motion: reduce) {
		.lp-hero,
		.lp-stats {
			animation: none;
			opacity: 1;
		}
	}
</style>
