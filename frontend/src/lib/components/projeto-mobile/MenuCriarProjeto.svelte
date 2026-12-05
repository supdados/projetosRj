<script lang="ts">
	/**
	 * Menu do "+" dentro do projeto (celular): véu claro (neutral-50 a 82% com
	 * desfoque leve) sobre a tela e, acima do botão, alinhadas à direita, as
	 * opções com rótulo e círculo branco de 52 — "Nova tarefa" e "Nova etapa".
	 * O "+" vira "×" na própria `BarraAbasMobile` (`maisAberto`).
	 *
	 * Camadas (README de `components/mobile`): véu 40, opções 41, "×" 45.
	 * Esc ou toque no véu fecham; setas ↑/↓ andam entre as opções; o foco vai
	 * para a primeira opção ao abrir.
	 */
	import { fade, fly } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';

	interface Props {
		aberto: boolean;
		podeNovaTarefa: boolean;
		podeNovaEtapa: boolean;
		onNovaTarefa: () => void;
		onNovaEtapa: () => void;
		onFechar: () => void;
	}

	let { aberto, podeNovaTarefa, podeNovaEtapa, onNovaTarefa, onNovaEtapa, onFechar }: Props =
		$props();

	let menuEl = $state<HTMLDivElement | null>(null);

	const duracao = (ms: number): number => (prefersReducedMotion.current ? 0 : ms);

	function opcoes(): HTMLButtonElement[] {
		return Array.from(menuEl?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []);
	}

	$effect(() => {
		if (!aberto || !menuEl) return;
		// Quem abriu (o "+") recebe o foco de volta se ele se perder ao fechar.
		const quemAbriu = document.activeElement as HTMLElement | null;
		opcoes()[0]?.focus();
		const aoTeclar = (evento: KeyboardEvent): void => {
			if (evento.key !== 'Escape' || evento.defaultPrevented) return;
			evento.preventDefault();
			onFechar();
		};
		window.addEventListener('keydown', aoTeclar);
		return () => {
			window.removeEventListener('keydown', aoTeclar);
			queueMicrotask(() => {
				const foco = document.activeElement;
				if (!foco || foco === document.body) quemAbriu?.focus();
			});
		};
	});

	function andarComSetas(evento: KeyboardEvent): void {
		if (evento.key !== 'ArrowDown' && evento.key !== 'ArrowUp') return;
		evento.preventDefault();
		const lista = opcoes();
		const atual = lista.indexOf(document.activeElement as HTMLButtonElement);
		const passo = evento.key === 'ArrowDown' ? 1 : -1;
		lista[(atual + passo + lista.length) % lista.length]?.focus();
	}
</script>

{#if aberto}
	<div
		class="veu"
		role="presentation"
		onclick={onFechar}
		transition:fade={{ duration: duracao(160) }}
	></div>
	<div
		bind:this={menuEl}
		class="opcoes"
		role="menu"
		aria-label="Criar no projeto"
		tabindex="-1"
		onkeydown={andarComSetas}
	>
		{#if podeNovaTarefa}
			<button
				type="button"
				class="opcao"
				role="menuitem"
				onclick={onNovaTarefa}
				transition:fly={{ y: 12, duration: duracao(180), easing: cubicOut }}
			>
				<span class="rotulo">Nova tarefa</span>
				<span class="circulo" aria-hidden="true">
					<svg viewBox="0 0 24 24" width="24" height="24">
						<path
							d="M6.5 3h7.2L18.5 8v11a2 2 0 0 1-2 2h-10a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM13.5 3v5h5M8.5 13h7M8.5 16.5h4.5"
						/>
					</svg>
				</span>
			</button>
		{/if}
		{#if podeNovaEtapa}
			<button
				type="button"
				class="opcao"
				role="menuitem"
				onclick={onNovaEtapa}
				transition:fly={{ y: 12, duration: duracao(160), easing: cubicOut }}
			>
				<span class="rotulo">Nova etapa</span>
				<span class="circulo" aria-hidden="true">
					<svg viewBox="0 0 24 24" width="24" height="24">
						<path d="M6 21V4M6 4.5h11.5l-2.6 4 2.6 4H6" />
					</svg>
				</span>
			</button>
		{/if}
	</div>
{/if}

<style>
	.veu {
		position: fixed;
		inset: 0;
		z-index: 40;
		background: color-mix(in srgb, var(--ds-color-neutral-50) 82%, transparent);
		-webkit-backdrop-filter: blur(6px);
		backdrop-filter: blur(6px);
	}
	/* Acima do "×" (62 + 14 de folga), na mesma borda direita dele. */
	.opcoes {
		position: fixed;
		z-index: 41;
		right: var(--borda, 20px);
		bottom: calc(var(--menu-base, 12px) + 62px + 14px);
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 14px;
	}
	.opcoes:focus {
		outline: none;
	}
	.opcao {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 52px;
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--ds-color-neutral-900);
		font: inherit;
	}
	.rotulo {
		font-size: 17px;
		line-height: 22px;
		font-weight: 600;
	}
	.circulo {
		flex: none;
		width: 52px;
		height: 52px;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 26px;
		background: var(--ds-color-neutral-0);
		color: var(--ds-color-primary-600);
		box-shadow:
			0 0 0 0.5px color-mix(in srgb, var(--ds-color-neutral-900) 10%, transparent),
			0 4px 14px color-mix(in srgb, var(--ds-color-neutral-900) 12%, transparent);
	}
	.circulo path {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.opcao:active .circulo {
		background: var(--ds-color-neutral-100);
	}
	.opcao:focus-visible {
		outline: none;
	}
	.opcao:focus-visible .circulo {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
</style>
