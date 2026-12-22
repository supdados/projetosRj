<script lang="ts">
	/**
	 * Shell das telas com desenho mobile (`utils/rotasMobile.ts`), montado pelo
	 * layout `(app)` no lugar de topnav + `<main>` rolável + rodapé. Um só lugar
	 * para o que vale em TODAS as telas mobile:
	 *
	 * - classe `shell-mobile` no `<html>`: fundo `--fundo-mobile` no `<body>` (o
	 *   `<html>` fica SEM fundo, de propósito: é o que deixa o Safari mostrar a
	 *   página por trás da barra de endereço), fonte do sistema, números
	 *   tabulares, sem "puxar" a página (`overscroll-behavior-y: none`);
	 * - topo das telas com `TopoMobile` (`--topo-titulo-mobile`);
	 * - variáveis do menu solto (`--menu-base`, `--borda`) e do tema claro do
	 *   celular (fundo, bloco, campo, fio, seleção e a sombra do que flutua),
	 *   herdadas por todas as peças mobile — ver o bloco de estilo abaixo;
	 * - barra de status (`theme-color`) na cor do fundo enquanto montado; ao
	 *   sair volta a de antes (login e desktop seguem com o azul);
	 * - a proteção da rolagem: cada toque solta a página que ficou travada sem
	 *   folha aberta (`conferirTravaDaRolagem`);
	 * - o aviso (`AvisoMobile`), um só para todas as telas.
	 *
	 * A página rola o DOCUMENTO. Alturas de tela: `alturaVisivelDaTela()`
	 * (`actions/encaixeNaAltura.ts`), nunca `100svh` direto.
	 */
	import type { Snippet } from 'svelte';
	import AvisoMobile from './AvisoMobile.svelte';
	import { conferirTravaDaRolagem } from '$lib/actions/dialogoMobile';
	import { corEmHexadecimal } from '$lib/utils/corResolvida';

	let { children }: { children: Snippet } = $props();

	$effect(() => {
		const raiz = document.documentElement;
		raiz.classList.add('shell-mobile');
		return () => raiz.classList.remove('shell-mobile');
	});

	$effect(() => {
		const opcoes = { capture: true, passive: true };
		document.addEventListener('touchstart', conferirTravaDaRolagem, opcoes);
		return () => document.removeEventListener('touchstart', conferirTravaDaRolagem, opcoes);
	});

	$effect(() => {
		const meta = document.querySelector<HTMLMetaElement>('#appThemeColorMeta');
		if (!meta) return;
		const anterior = meta.content;
		meta.content = corDoFundoDaTela();
		return () => {
			meta.content = anterior;
		};
	});

	/**
	 * Fundo do `<body>` já resolvido em `#rrggbb`. O `--fundo-mobile` é um
	 * `color-mix()`: ler a variável devolve o TEXTO da função, e a cor computada
	 * pode vir como `oklab(...)`, que o `theme-color` não garante aceitar.
	 */
	function corDoFundoDaTela(): string {
		const computada = getComputedStyle(document.body).backgroundColor;
		return corEmHexadecimal(computada) ?? computada;
	}
</script>

<!-- Faixa da cor do fundo atrás da barra de status: o conteúdo que rola não passa
     por baixo dela. Sem um fixo opaco no topo, o Safari do iOS 26 desfoca o que
     estiver sob a barra de status (o Início não sofria disso porque tem o topo
     fixo/sticky dele). -->
<div class="faixa-status" aria-hidden="true"></div>
{@render children()}
<AvisoMobile />

<style>
	.faixa-status {
		position: fixed;
		z-index: 25;
		top: 0;
		left: 0;
		right: 0;
		height: env(safe-area-inset-top);
		background: var(--fundo-mobile);
		pointer-events: none;
	}
	:global(html.shell-mobile) {
		/* Menu solto, inteiro acima da barra do Safari (o Safari do iOS 26 trata
		   um fixo largo colado embaixo como barra do site). */
		--menu-base: calc(env(safe-area-inset-bottom) + 12px);
		--borda: max(20px, calc(50vw - 220px));
		/* Topo das telas com `TopoMobile` (todas fora do Início e da Busca). O Safari do iOS 26 desenha sob a barra de status uma borda
		   suave (desfoque progressivo) que avança uns 20px página adentro, por cima
		   do conteúdo, mesmo parada. Com a linha do título a 10–12px, o alto das
		   letras ficava embaçado (pedido de 07/12); a 24px a letra começa abaixo
		   dele. */
		--topo-titulo-mobile: calc(env(safe-area-inset-top) + 24px);
		/* Tema claro do celular (estudo de cores de 2026-12-06, proposta A,
		   "agrupado nítido"). A ELEVAÇÃO É DEGRAU DE CLARIDADE: fundo < bloco <
		   cartão branco PLANO (sem sombra nem contorno); sombra só no que flutua.
		   Tudo misturado da régua, sem hex novo; o desktop não lê nada disto. */
		/* Fundo da tela (#eff1f3): body, faixa da barra de status, topos fixos, folhas de página. */
		--fundo-mobile: color-mix(in oklab, var(--ds-color-neutral-50) 40%, var(--ds-color-neutral-100));
		/* Bloco dentro do cartão branco (#f6f7f8), ex.: "Total" e "Com atraso" do Início. */
		--bloco-mobile: var(--ds-color-neutral-50);
		/* Preenchimento cinza (#e4e7ea): campo de busca, trilhos, selo de contagem. */
		--campo-mobile: color-mix(in oklab, var(--ds-color-neutral-100) 70%, var(--ds-color-neutral-200));
		/* Fio entre linhas (#c7cdd2), sempre com 1 pixel físico: ver --fio-escala. */
		--fio-mobile: color-mix(in oklab, var(--ds-color-neutral-200) 50%, var(--ds-color-neutral-300));
		/* Seleção (#e6f4ff): aba ativa da barra. */
		--selecao-mobile: color-mix(in srgb, var(--ds-color-primary-100) 75%, var(--ds-color-neutral-0));
		/* A ÚNICA sombra do que flutua (barra de abas, "+", menu de criar, aviso,
		   botão do rodapé): aresta de 0,5px + contato + ambiente, sempre neutral-900. */
		--sombra-flutuante-mobile:
			0 0 0 0.5px color-mix(in srgb, var(--ds-color-neutral-900) 6%, transparent),
			0 1px 2px color-mix(in srgb, var(--ds-color-neutral-900) 6%, transparent),
			0 8px 24px color-mix(in srgb, var(--ds-color-neutral-900) 10%, transparent);
		/* Espessura do fio = 1 pixel físico (1px ÷ densidade da tela). Borda e
		   caixa de 0,5px não servem: o Chrome engrossa borda < 1px para 1px CSS
		   e a caixa oscila entre 1 e 2 pixels físicos. Fio em pseudo-elemento:
		   `height: 1px; transform: scaleY(var(--fio-escala))`; fio em sombra:
		   `box-shadow: inset 0 var(--fio-largura) 0 var(--fio-mobile)`. */
		--fio-escala: 1;
		--fio-largura: 1px;
		overscroll-behavior-y: none;
		/* Fonte do aparelho em tudo no mobile (telas, folhas e modais): o Chivo
		   saiu do mobile. Sobrepõe o `html`/`h1…h6` do `@layer base`. */
		font-family: -apple-system, 'SF Pro Text', system-ui, sans-serif;
		font-variant-numeric: tabular-nums;
		-webkit-font-smoothing: antialiased;
	}
	@media (min-resolution: 2dppx), (-webkit-min-device-pixel-ratio: 2) {
		:global(html.shell-mobile) {
			--fio-escala: 0.5;
			--fio-largura: 0.5px;
		}
	}
	@media (min-resolution: 3dppx), (-webkit-min-device-pixel-ratio: 3) {
		:global(html.shell-mobile) {
			--fio-escala: 0.3334;
			--fio-largura: 0.3334px;
		}
	}
	/* No app instalado não há barra do Safari: o menu desce para perto da borda. */
	@media (display-mode: standalone) {
		:global(html.shell-mobile) {
			--menu-base: max(22px, calc(env(safe-area-inset-bottom) - 12px));
		}
	}
	:global(html.shell-mobile :is(h1, h2, h3, h4, h5, h6)) {
		font-family: inherit;
	}
	:global(html.shell-mobile body) {
		background: var(--fundo-mobile);
		color: var(--ds-color-neutral-900);
		overscroll-behavior-y: none;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}
</style>
