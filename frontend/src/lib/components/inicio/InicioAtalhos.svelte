<script lang="ts">
	/**
	 * Lista agrupada de atalhos do Início mobile (cartão branco, linhas de 50px
	 * separadas por fio): Pendentes N ›, Minhas tarefas N › e Favoritos N ›. Os
	 * números só aparecem quando chegam (nunca um 0 provisório). Projetos não
	 * entra: já está no menu inferior.
	 *
	 * Ícones do desktop, que respondem ao toque uma vez — o triângulo
	 * dá um tranco, a prancheta marca o visto e a estrela assenta com um pulso.
	 * A navegação não espera por eles.
	 */
	import { base } from '$app/paths';
	import type { ColecaoResumo } from '$lib/types/collections';
	import { formatarContagem } from '$lib/utils/inicioMobile';
	import ColecaoIconeSvg from '$lib/components/ColecaoIconeSvg.svelte';
	import TopnavIcon from '$lib/components/TopnavIcon.svelte';
	import NumeroVivo from './NumeroVivo.svelte';
	import { toqueVivo } from '$lib/actions/toqueVivo';

	interface Props {
		/** Quantos projetos a tela Pendentes lista (`contagemDePendentes`); `null` enquanto carrega (ou se falhou). */
		pendentes: number | null;
		/** Tarefas abertas comigo de responsável; `null` enquanto carrega (ou se falhou). */
		minhasTarefas: number | null;
		hrefTarefas: string;
		favoritos: ColecaoResumo | null;
	}

	let { pendentes, minhasTarefas, hrefTarefas, favoritos }: Props = $props();

	let pendentesVivo = $state(false);
	let tarefasVivo = $state(false);
	let favoritosVivo = $state(false);

	const hrefFavoritos = $derived(favoritos ? `${base}/colecoes/${favoritos.id}` : `${base}/colecoes`);

	function rotuloComNumero(nome: string, numero: number | null): string {
		return numero === null ? nome : `${nome}, ${formatarContagem(numero)}`;
	}
</script>

<ul class="lista" aria-label="Atalhos">
	<li>
		<a
			class="linha"
			href={`${base}/projetos/pendentes`}
			aria-label={rotuloComNumero('Pendentes', pendentes)}
			use:toqueVivo={(ativo) => (pendentesVivo = ativo)}
		>
			<span class="ico alerta" class:tranco={pendentesVivo} aria-hidden="true">
				<TopnavIcon kind="pendentes" active={false} />
			</span>
			<span class="corpo">
				<span class="nome">Pendentes</span>
				{#if pendentes !== null}<span class="qtd"><NumeroVivo chave="pendentes" valor={pendentes} /></span>{/if}
				{@render seta()}
			</span>
		</a>
	</li>
	<li>
		<a
			class="linha"
			href={hrefTarefas}
			aria-label={rotuloComNumero('Minhas tarefas', minhasTarefas)}
			use:toqueVivo={(ativo) => (tarefasVivo = ativo)}
		>
			<span class="ico" aria-hidden="true">
				<TopnavIcon kind="tarefas" active={tarefasVivo} />
			</span>
			<span class="corpo">
				<span class="nome">Minhas tarefas</span>
				{#if minhasTarefas !== null}<span class="qtd"><NumeroVivo chave="minhas-tarefas" valor={minhasTarefas} /></span>{/if}
				{@render seta()}
			</span>
		</a>
	</li>
	<li>
		<a
			class="linha"
			href={hrefFavoritos}
			aria-label={rotuloComNumero('Favoritos', favoritos?.projetos ?? null)}
			use:toqueVivo={(ativo) => (favoritosVivo = ativo)}
		>
			<span class="ico" class:pulso={favoritosVivo} aria-hidden="true">
				<ColecaoIconeSvg icone="estrela" size={22} />
			</span>
			<span class="corpo">
				<span class="nome">Favoritos</span>
				{#if favoritos}<span class="qtd"><NumeroVivo chave="favoritos" valor={favoritos.projetos} /></span>{/if}
				{@render seta()}
			</span>
		</a>
	</li>
</ul>

{#snippet seta()}
	<svg class="seta" viewBox="0 0 7 12" aria-hidden="true">
		<path
			d="m1 1 5 5-5 5"
			fill="none"
			stroke="currentColor"
			stroke-width="1.8"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
	</svg>
{/snippet}

<style>
	/* Medidas do desenho aprovado; a distância até o cartão de cima cresce com o
	   que o palco não usou da sobra da tela (a conta está em `InicioVigentes`). */
	.lista {
		--resto: max(0px, var(--e) * 0.6 - 47px);
		margin: calc(12px + var(--resto) * 0.3) 0 0;
		padding: 0 16px;
		list-style: none;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
	}
	/* A linha ocupa a largura toda do cartão (margem negativa) para o toque
	   acender a faixa inteira; o conteúdo fica no lugar pelo padding. */
	.linha {
		min-height: 50px;
		margin: 0 -16px;
		padding: 0 16px;
		display: flex;
		align-items: center;
		gap: 12px;
		color: var(--ds-color-neutral-900);
		text-decoration: none;
	}
	li:first-child .linha {
		border-radius: 16px 16px 0 0;
	}
	li:last-child .linha {
		border-radius: 0 0 16px 16px;
	}
	.linha:active {
		background: var(--ds-color-neutral-100);
	}
	.linha:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
	}
	.ico {
		flex: none;
		width: 22px;
		height: 22px;
		color: var(--ds-color-primary-600);
	}
	.ico.alerta {
		color: var(--ds-color-danger-600);
	}
	/* O TopnavIcon nasce com 20; aqui todos têm 22. */
	.ico :global(svg) {
		display: block;
		width: 22px;
		height: 22px;
	}
	/* O tranco gira pela base, como uma placa fincada. */
	.tranco {
		transform-origin: 50% 82%;
		animation: tranco 0.38s ease-out;
	}
	.pulso {
		animation: pulso 0.42s ease-out;
	}
	@keyframes tranco {
		20% {
			transform: rotate(-11deg);
		}
		45% {
			transform: rotate(8deg);
		}
		70% {
			transform: rotate(-4deg);
		}
	}
	@keyframes pulso {
		25% {
			transform: scale(0.8);
		}
		60% {
			transform: scale(1.16);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.tranco,
		.pulso {
			animation: none;
		}
	}
	/* O fio entre as linhas começa no texto (não sob o ícone), como no iOS. */
	.corpo {
		flex: 1;
		min-width: 0;
		align-self: stretch;
		display: flex;
		align-items: center;
		gap: 8px;
		box-shadow: inset 0 var(--fio-largura) 0 var(--fio-mobile);
	}
	li:first-child .corpo {
		box-shadow: none;
	}
	.nome {
		flex: 1;
		min-width: 0;
		font-size: 17px;
		line-height: 20px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.qtd {
		flex: none;
		font-size: 17px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	.seta {
		flex: none;
		width: 7px;
		height: 12px;
		color: var(--ds-color-neutral-400);
	}
</style>
