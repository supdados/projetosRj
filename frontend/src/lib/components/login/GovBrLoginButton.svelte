<script lang="ts">
	/**
	 * Botão "Entrar com gov.br": link para `/login/govbr`, que redireciona ao IdP.
	 * Portado de templates/auth/login.html:222-230 e static/css/auth/login.css:258-306.
	 *
	 * `data-sveltekit-reload`: o fluxo OIDC é navegação de página inteira entre
	 * origens; sem o atributo o router do Kit interceptaria o clique (mesma origem)
	 * antes de cair na navegação nativa — mesmo padrão do link de logout no topnav.
	 *
	 * `variante="celular"`: o mesmo botão na medida da tela do celular (56px de
	 * altura, texto 17px, borda de 1px, marca com 22px), com retorno ao toque. O
	 * desenho do desktop (`painel`) não muda.
	 *
	 * Exemplo:
	 *   <GovBrLoginButton next="/projetos/1" />  →  href="/login/govbr?next=%2Fprojetos%2F1"
	 *   <GovBrLoginButton {next} variante="celular" />
	 */
	import { buildGovbrLoginHref } from '$lib/utils/loginParams';

	interface Props {
		/** Destino depois do login, repassado ao servidor (que o valida). */
		next: string;
		/** `painel` (desktop, padrão) ou `celular` (tela de login até 767px). */
		variante?: 'painel' | 'celular';
	}

	let { next, variante = 'painel' }: Props = $props();

	const href = $derived(buildGovbrLoginHref(next));

	// Classes literais: o Tailwind só gera o que aparece inteiro no fonte.
	const ESTILO = {
		painel: {
			botao:
				'govbr-btn flex h-[50px] w-full items-center justify-center gap-2 rounded-lg text-base font-semibold no-underline transition-ui duration-fast',
			marca: 'block h-5 w-auto shrink-0'
		},
		celular: {
			botao:
				'govbr-btn govbr-btn--celular flex h-14 w-full items-center justify-center gap-2.5 rounded-lg px-4 text-[17px] font-bold no-underline transition-ui duration-fast',
			marca: 'block h-[22px] w-auto shrink-0'
		}
	} as const;

	const estilo = $derived(ESTILO[variante]);
</script>

<a {href} data-sveltekit-reload aria-label="Entrar com GOV.BR" class={estilo.botao}>
	<span class="leading-none">Entrar com</span>
	<img src="/static/img/govbr-colorido-b.png" alt="gov.br" class={estilo.marca} />
</a>

<style>
	/* Azul oficial do gov.br e o fundo do hover: identidade visual de TERCEIRO
	   (padrão de botão do gov.br), não papel da régua do app — por isso vivem aqui,
	   como custom properties locais, e não em app.css/tailwind.config.ts. */
	.govbr-btn {
		--govbr-azul: #1351b4;
		--govbr-azul-fundo-hover: #f0f5ff;
		border: 1.5px solid var(--govbr-azul);
		background: var(--ds-color-surface-base);
		color: var(--govbr-azul);
	}

	.govbr-btn:hover {
		background: var(--govbr-azul-fundo-hover);
		box-shadow: 0 6px 20px color-mix(in srgb, var(--govbr-azul) 18%, transparent);
		transform: translateY(-1px);
	}

	.govbr-btn:active {
		transform: translateY(0);
		box-shadow: none;
	}

	.govbr-btn:focus-visible {
		outline: 2px solid var(--govbr-azul);
		outline-offset: 2px;
	}

	/* Tema escuro (hoje desligado em app.html): sem isto o hover clareia para
	   quase branco sobre o painel escuro e o logo gov.br some no fundo. Valores
	   da tela antiga (login.css, regras dark do .lp-govbr-btn). */
	:global([data-theme='dark']) .govbr-btn {
		background: rgba(19, 81, 180, 0.12);
		border-color: rgba(99, 166, 219, 0.6);
		color: #a9ccec;
	}

	:global([data-theme='dark']) .govbr-btn:hover {
		background: rgba(78, 149, 204, 0.2);
		color: #cce0f5;
		box-shadow: 0 6px 20px rgba(19, 81, 180, 0.3);
	}

	:global([data-theme='dark']) .govbr-btn img {
		filter: brightness(1.6) saturate(0.8);
	}

	@media (prefers-reduced-motion: reduce) {
		.govbr-btn:hover {
			transform: none;
		}
	}

	/* Celular: borda de 1px do desenho aprovado. No toque o :hover "gruda" depois
	   do toque (iOS) e deixaria o botão subido; o retorno é o fundo do hover só
	   enquanto o dedo está no botão. */
	.govbr-btn--celular {
		border-width: 1px;
	}

	.govbr-btn--celular:hover {
		transform: none;
		box-shadow: none;
	}

	.govbr-btn--celular:active {
		background: var(--govbr-azul-fundo-hover);
	}
</style>
