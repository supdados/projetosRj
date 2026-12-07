<script lang="ts">
	/**
	 * Barra de abas do app mobile: pílula branca com Início, Projetos e Tarefas
	 * e, ao lado, o botão redondo "+" (a ação de criar da tela).
	 *
	 * Pílula e "+" são fixos e SOLTOS — nada de contêiner de largura total nem
	 * degradê por trás — e ficam inteiros acima da barra do Safari: o Safari do
	 * iOS 26 trata um fixo largo colado embaixo como barra do site e fecha com
	 * cor sólida a área atrás da barra de endereço. Distâncias (`--menu-base`,
	 * `--borda`) vêm do `ShellMobile`.
	 *
	 * Com `maisAberto` o "+" vira "×" num círculo neutral-900 e sobe acima do
	 * véu do menu de criar (z-index 45; o véu usa 40, a pílula fica em 30).
	 *
	 * Sem `onMais` (a pessoa não pode criar nada na tela, ex.: detalhe do projeto
	 * para quem só lê) o "+" não existe e a pílula ocupa a largura toda, com a
	 * mesma margem `--borda` dos dois lados: fica centrada, sem o vão do "+".
	 *
	 * Exemplo:
	 *   <BarraAbasMobile ativa="projetos" rotuloMais="Criar" maisAberto={menuAberto}
	 *     onMais={() => (menuAberto = !menuAberto)} />
	 */
	import { base } from '$app/paths';
	import type { AbaMobile } from './tipos';

	interface Props {
		ativa: AbaMobile;
		/** Toque no "+". Ausente = sem "+" (nada a criar) e a pílula de ponta a ponta. */
		onMais?: () => void;
		/** Nome acessível do "+" (ex.: "Novo projeto"). */
		rotuloMais?: string;
		/** O menu de criar está aberto: o "+" vira "×". `undefined` = o "+" não abre menu. */
		maisAberto?: boolean;
		/** Enquanto a ação carrega, o "+" não reage de novo. */
		maisOcupado?: boolean;
		/** Telas com ação fixa no rodapé (ex.: próximo passo da etapa/tarefa) escondem a barra. */
		oculta?: boolean;
	}

	let {
		ativa,
		onMais,
		rotuloMais = 'Criar',
		maisAberto = undefined,
		maisOcupado = false,
		oculta = false
	}: Props = $props();

	const abreMenu = $derived(maisAberto !== undefined);
</script>

{#if !oculta}
	<nav class="abas" class:sem-mais={!onMais} aria-label="Navegação principal">
		<a class="aba" href={`${base}/dashboard`} aria-current={ativa === 'inicio' ? 'page' : undefined}>
			<svg viewBox="0 0 24 24" aria-hidden="true">
				{#if ativa === 'inicio'}
					<path class="cheio" d="M12 3.2 3 10.8V20a1 1 0 0 0 1 1h5v-6h6v6h5a1 1 0 0 0 1-1v-9.2z" />
				{:else}
					<path class="traco" d="M4 10.4 12 4l8 6.4V19a1 1 0 0 1-1 1h-4.2v-5.6H9.2V20H5a1 1 0 0 1-1-1z" />
				{/if}
			</svg>
			<span>Início</span>
		</a>
		<a
			class="aba"
			href={`${base}/projetos`}
			aria-current={ativa === 'projetos' ? 'page' : undefined}
		>
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<path
					class={ativa === 'projetos' ? 'cheio' : 'traco'}
					d="M3 7.2A2.2 2.2 0 0 1 5.2 5h3.9l2 2.2h7.7A2.2 2.2 0 0 1 21 9.4v8.4a2.2 2.2 0 0 1-2.2 2.2H5.2A2.2 2.2 0 0 1 3 17.8z"
				/>
			</svg>
			<span>Projetos</span>
		</a>
		<a class="aba" href={`${base}/tarefas`} aria-current={ativa === 'tarefas' ? 'page' : undefined}>
			<svg viewBox="0 0 24 24" aria-hidden="true">
				{#if ativa === 'tarefas'}
					<path class="cheio" d="M6.5 3h7.2L18.5 8v11a2 2 0 0 1-2 2h-10a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
					<path class="vazado" d="M8.5 13h7M8.5 16.5h4.5" />
				{:else}
					<path
						class="traco"
						d="M6.5 3h7.2L18.5 8v11a2 2 0 0 1-2 2h-10a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM13.5 3v5h5M8.5 13h7M8.5 16.5h4.5"
					/>
				{/if}
			</svg>
			<span>Tarefas</span>
		</a>
	</nav>
	{#if onMais}
		<button
			type="button"
			class="mais"
			class:aberto={maisAberto === true}
			aria-label={rotuloMais}
			aria-haspopup={abreMenu ? 'menu' : 'dialog'}
			aria-expanded={abreMenu ? maisAberto : undefined}
			aria-busy={maisOcupado}
			disabled={maisOcupado}
			onclick={onMais}
		>
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<path
					d="M12 4.5v15M4.5 12h15"
					fill="none"
					stroke="currentColor"
					stroke-width="2.4"
					stroke-linecap="round"
				/>
			</svg>
		</button>
	{/if}
{/if}

<style>
	/* Medidas do desenho aprovado: pílula de 62px e "+" de 62px, 22px entre os dois. */
	.abas {
		position: fixed;
		z-index: 30;
		left: var(--borda, 20px);
		right: calc(var(--borda, 20px) + 84px);
		bottom: var(--menu-base, 12px);
		height: 62px;
		padding: 5px;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		border-radius: 31px;
		background: var(--ds-color-neutral-0);
		box-shadow: var(--sombra-flutuante-mobile);
	}
	/* Sem o "+": a pílula vai de borda a borda e fica centrada na tela. */
	.abas.sem-mais {
		right: var(--borda, 20px);
	}
	.aba {
		min-width: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 3px;
		border-radius: 26px;
		color: var(--ds-color-neutral-600);
		font-size: 11px;
		line-height: 13px;
		font-weight: 500;
		text-decoration: none;
		transition: background-color 0.15s ease;
	}
	.aba[aria-current='page'] {
		background: var(--selecao-mobile);
		color: var(--ds-color-primary-600);
		font-weight: 600;
	}
	.aba:not([aria-current='page']):active {
		background: var(--ds-color-neutral-100);
	}
	.aba svg {
		flex: none;
		width: 22px;
		height: 22px;
		display: block;
	}
	.cheio {
		fill: currentColor;
	}
	.traco,
	.vazado {
		fill: none;
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.traco {
		stroke: currentColor;
	}
	/* Linhas do documento "recortadas" no ícone cheio: na cor do fundo da aba ativa. */
	.vazado {
		stroke: var(--selecao-mobile);
	}
	.mais {
		position: fixed;
		z-index: 30;
		right: var(--borda, 20px);
		bottom: var(--menu-base, 12px);
		width: 62px;
		height: 62px;
		display: flex;
		align-items: center;
		justify-content: center;
		border: 0;
		border-radius: 31px;
		padding: 0;
		background: var(--ds-color-primary-600);
		color: var(--ds-color-neutral-0);
		/* A mesma sombra neutra da barra: sem halo azul. */
		box-shadow: var(--sombra-flutuante-mobile);
		transition:
			transform 0.12s ease,
			background-color 0.18s ease;
	}
	.mais svg {
		width: 24px;
		height: 24px;
		transition: transform 0.18s ease;
	}
	.mais:active {
		transform: scale(0.94);
		background: var(--ds-color-primary-700);
	}
	.mais:disabled {
		opacity: 0.85;
	}
	/* Menu de criar aberto: "×" escuro por cima do véu claro. */
	.mais.aberto {
		z-index: 45;
		background: var(--ds-color-neutral-900);
	}
	.mais.aberto svg {
		transform: rotate(45deg);
	}
	.aba:focus-visible,
	.mais:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
	@media (prefers-reduced-motion: reduce) {
		.aba,
		.mais,
		.mais svg {
			transition: none;
		}
	}
</style>
