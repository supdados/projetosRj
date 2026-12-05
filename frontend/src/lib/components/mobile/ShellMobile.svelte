<script lang="ts">
	/**
	 * Shell das telas com desenho mobile (`utils/rotasMobile.ts`), montado pelo
	 * layout `(app)` no lugar de topnav + `<main>` rolável + rodapé. Um só lugar
	 * para o que vale em TODAS as telas mobile:
	 *
	 * - classe `shell-mobile` no `<html>`: fundo neutral-50 no `<body>` (o
	 *   `<html>` fica SEM fundo, de propósito: é o que deixa o Safari mostrar a
	 *   página por trás da barra de endereço), fonte do sistema, números
	 *   tabulares, sem "puxar" a página (`overscroll-behavior-y: none`);
	 * - variáveis do menu solto (`--menu-base`, `--borda`) e do fio das listas
	 *   (`--fio-mobile`), herdadas por barra de abas, aviso e folhas;
	 * - barra de status (`theme-color`) na cor do fundo enquanto montado; ao
	 *   sair volta a de antes (login e desktop seguem com o azul);
	 * - o aviso (`AvisoMobile`), um só para todas as telas.
	 *
	 * A página rola o DOCUMENTO. Alturas de tela: `alturaVisivelDaTela()`
	 * (`actions/encaixeNaAltura.ts`), nunca `100svh` direto.
	 */
	import type { Snippet } from 'svelte';
	import AvisoMobile from './AvisoMobile.svelte';

	let { children }: { children: Snippet } = $props();

	$effect(() => {
		const raiz = document.documentElement;
		raiz.classList.add('shell-mobile');
		return () => raiz.classList.remove('shell-mobile');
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

	/** `--ds-color-neutral-50` do tema aplicado; o literal só cobre token ausente. */
	function corDoFundoDaTela(): string {
		const token = getComputedStyle(document.documentElement).getPropertyValue('--ds-color-neutral-50');
		return token.trim() || '#f6f7f8';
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
		background: var(--ds-color-neutral-50);
		pointer-events: none;
	}
	:global(html.shell-mobile) {
		/* Menu solto, inteiro acima da barra do Safari (o Safari do iOS 26 trata
		   um fixo largo colado embaixo como barra do site). */
		--menu-base: calc(env(safe-area-inset-bottom) + 12px);
		--borda: max(20px, calc(50vw - 220px));
		/* Fio das linhas de lista (cor do desenho, entre neutral-100 e 200). */
		--fio-mobile: #d9dde1;
		overscroll-behavior-y: none;
		/* Fonte do aparelho em tudo no mobile (telas, folhas e modais): o Chivo
		   saiu do mobile. Sobrepõe o `html`/`h1…h6` do `@layer base`. */
		font-family: -apple-system, 'SF Pro Text', system-ui, sans-serif;
		font-variant-numeric: tabular-nums;
		-webkit-font-smoothing: antialiased;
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
		background: var(--ds-color-neutral-50);
		color: var(--ds-color-neutral-900);
		overscroll-behavior-y: none;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}
</style>
