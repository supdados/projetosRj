<script lang="ts">
	/**
	 * Aviso (toast) do app mobile, montado UMA vez pelo `ShellMobile`; as telas
	 * só chamam `avisoMobile.mostrar({ texto, acao? })`. Fundo neutral-900, raio
	 * 14, altura 52, acima da barra de abas; check verde, texto semibold e o
	 * link opcional à direita ("Ver") em primary-300. Some sozinho. Com `fim`,
	 * quem encolhe é o `texto`: "Portal de Transpar… excluído".
	 *
	 * A região `role="status"` fica sempre no DOM (vazia quando não há aviso):
	 * leitores de tela só anunciam mudanças numa região que já existia.
	 * Telas sem a barra de abas podem baixar o aviso com `--aviso-base`.
	 */
	import { fly } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import { avisoMobile, type AcaoDoAviso } from '$lib/stores/avisoMobile';

	const duracao = (ms: number): number => (prefersReducedMotion.current ? 0 : ms);

	function tocarNaAcao(acao: AcaoDoAviso): void {
		avisoMobile.fechar();
		acao.aoTocar?.();
	}
</script>

<div class="regiao" role="status" aria-live="polite">
	{#if $avisoMobile}
		{#key $avisoMobile.id}
			<div class="aviso" class:alto={$avisoMobile.quebra} transition:fly={{ y: 16, duration: duracao(220), easing: cubicOut }}>
				<span class="check" aria-hidden="true">
					<svg viewBox="0 0 12 12" width="12" height="12">
						<path
							d="M2.5 6.3 5 8.6l4.6-5"
							fill="none"
							stroke="currentColor"
							stroke-width="1.9"
							stroke-linecap="round"
							stroke-linejoin="round"
						/>
					</svg>
				</span>
				{#if $avisoMobile.fim}
					<span class="texto com-fim">
						<span class="nome">{$avisoMobile.texto}</span><span class="fim">{` ${$avisoMobile.fim}`}</span>
					</span>
				{:else}
					<span class="texto" class:quebra={$avisoMobile.quebra}>{$avisoMobile.texto}</span>
				{/if}
				{#if $avisoMobile.acao}
					{@const acao = $avisoMobile.acao}
					{#if acao.href}
						<a class="acao" href={acao.href} onclick={() => tocarNaAcao(acao)}>{acao.rotulo}</a>
					{:else}
						<button type="button" class="acao" onclick={() => tocarNaAcao(acao)}>
							{acao.rotulo}
						</button>
					{/if}
				{/if}
			</div>
		{/key}
	{/if}
</div>

<style>
	/* Acima da pílula de abas (62px) com 16px de folga, como no desenho; abaixo das folhas. */
	.regiao {
		position: fixed;
		z-index: 35;
		left: var(--borda, 20px);
		right: var(--borda, 20px);
		bottom: var(--aviso-base, calc(var(--menu-base, 12px) + 78px));
		pointer-events: none;
	}
	.aviso {
		height: 52px;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 0 6px 0 16px;
		border-radius: 14px;
		background: var(--ds-color-neutral-900);
		color: var(--ds-color-neutral-0);
		box-shadow: var(--sombra-flutuante-mobile);
		pointer-events: auto;
	}
	.aviso.alto {
		height: auto;
		min-height: 52px;
		padding: 10px 16px;
	}
	.check {
		flex: none;
		width: 22px;
		height: 22px;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 11px;
		background: var(--ds-color-success-600);
		color: var(--ds-color-neutral-0);
	}
	.texto {
		flex: 1;
		min-width: 0;
		font-size: 17px;
		line-height: 22px;
		font-weight: 600;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	/* O fim vai até a direita: o mesmo respiro de 16 da esquerda. */
	.com-fim {
		display: flex;
		padding-right: 10px;
	}
	.nome {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.fim {
		flex: none;
		white-space: pre;
	}
	.texto.quebra {
		font-size: 15px;
		line-height: 20px;
		white-space: normal;
		overflow-wrap: anywhere;
	}
	.acao {
		flex: none;
		min-width: 44px;
		height: 44px;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0 10px;
		border: 0;
		border-radius: 10px;
		background: transparent;
		color: var(--ds-color-primary-300);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
		font-weight: 600;
		text-decoration: none;
	}
	.acao:active {
		opacity: 0.6;
	}
	.acao:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
	}
</style>
