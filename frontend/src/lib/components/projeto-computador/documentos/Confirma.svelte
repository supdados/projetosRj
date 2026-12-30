<script lang="ts">
	/**
	 * A pergunta antes de excluir, junto da lixeira que foi clicada: embaixo dela na prévia (ou ao
	 * lado do arquivo, se faltar espaço) e à esquerda dela na janela. Responde antes de tudo: clique
	 * fora e Esc só cancelam, sem fechar a prévia nem abrir outro arquivo.
	 */
	import { tick } from 'svelte';
	import type { Pergunta } from './acoes';
	import { PESO, calmo } from './movimento';
	import { cortarNome, medidor } from './nomes';

	interface Props {
		pergunta: Pergunta | null;
	}

	let { pergunta = $bindable() }: Props = $props();

	const VAO = 6;
	const CLIQUE_DUPLO_MS = 400;

	let no = $state<HTMLElement | null>(null);
	let cancelar = $state<HTMLButtonElement | null>(null);
	let confirmar = $state<HTMLButtonElement | null>(null);
	let volta: Element | null = null;
	let desde = 0;
	let engole = false;

	const emLinha = $derived(pergunta?.arquivo === null);
	const nome = $derived(
		pergunta ? cortarNome(pergunta.nome, emLinha ? 210 : 150, medidor('500 13.5px')) : ''
	);

	export async function perguntar(nova: Pergunta): Promise<void> {
		volta = document.activeElement;
		desde = performance.now();
		pergunta = nova;
		await tick();
		posicionar();
		cancelar?.focus({ preventScroll: true });
		if (calmo()) return;
		no?.animate(
			[
				{ opacity: 0, transform: 'scale(.96)' },
				{ opacity: 1, transform: 'none' }
			],
			{ duration: 130, easing: PESO }
		);
	}

	export function fechar(devolverFoco = true): void {
		if (!pergunta) return;
		pergunta = null;
		if (devolverFoco && volta instanceof HTMLElement && volta.isConnected) {
			volta.focus({ preventScroll: true });
		}
	}

	export function posicionar(): void {
		if (!pergunta || !no) return;
		const lixo = pergunta.lixeira()?.getBoundingClientRect();
		if (!lixo) return fechar(false);
		const { offsetWidth: larg, offsetHeight: alt } = no;
		const meio = lixo.left + lixo.width / 2;
		const item = pergunta.arquivo?.()?.getBoundingClientRect();
		const [x, y] = item
			? juntoDoArquivo(lixo, item, larg, alt)
			: [lixo.left - VAO - larg, lixo.top + (lixo.height - alt) / 2];
		no.style.left = `${x}px`;
		no.style.top = `${y}px`;
		no.style.transformOrigin = `${meio - x}px ${lixo.top + lixo.height / 2 - y}px`;
	}

	function juntoDoArquivo(lixo: DOMRect, item: DOMRect, larg: number, alt: number): [number, number] {
		const embaixo = lixo.bottom + VAO;
		if (embaixo + alt <= innerHeight - 8) {
			const x = lixo.left + lixo.width / 2 - larg / 2;
			return [Math.max(8, Math.min(innerWidth - 8 - larg, x)), embaixo];
		}
		const cabeADireita = item.right + VAO + larg <= innerWidth - 8;
		const x = cabeADireita ? item.right + VAO : item.left - VAO - larg;
		return [x, Math.min(innerHeight - 8, item.bottom) - alt];
	}

	function confirmou(): void {
		const sim = pergunta?.sim;
		fechar(false);
		sim?.();
	}

	function apontar(evento: PointerEvent): void {
		engole = false;
		if (!pergunta || no?.contains(evento.target as Node)) return;
		engole = true;
		evento.stopImmediatePropagation();
		evento.preventDefault();
		// O segundo toque de um clique duplo na lixeira não fecha a pergunta que acabou de abrir.
		const naLixeira = pergunta.lixeira()?.contains(evento.target as Node);
		if (naLixeira && performance.now() - desde < CLIQUE_DUPLO_MS) return;
		fechar();
	}

	/** O clique que cancelou não chega ao que estava embaixo dele. */
	function clicar(evento: MouseEvent): void {
		if (!engole || !evento.detail) return;
		evento.stopImmediatePropagation();
		evento.preventDefault();
	}

	function teclar(evento: KeyboardEvent): void {
		if (!pergunta) return;
		evento.stopImmediatePropagation();
		if (evento.key === 'Escape') {
			evento.preventDefault();
			return fechar();
		}
		if (evento.key === 'Enter' || evento.key === ' ') {
			if (evento.repeat) evento.preventDefault();
			return;
		}
		if (['Tab', 'ArrowLeft', 'ArrowRight'].includes(evento.key)) {
			(document.activeElement === cancelar ? confirmar : cancelar)?.focus();
		}
		if (!evento.metaKey && !evento.ctrlKey) evento.preventDefault();
	}
</script>

<svelte:window onpointerdowncapture={apontar} onclickcapture={clicar} onkeydowncapture={teclar} />

{#if pergunta}
	<div
		bind:this={no}
		class="confirma"
		class:em-linha={emLinha}
		role="alertdialog"
		aria-label="Excluir {pergunta.nome}?"
	>
		<p>Excluir {nome}?</p>
		<div class="respostas">
			<button bind:this={cancelar} type="button" class="bt" onclick={() => fechar()}>Cancelar</button>
			<button bind:this={confirmar} type="button" class="bt perigo" onclick={confirmou}>Excluir</button>
		</div>
	</div>
{/if}

<style>
	.confirma {
		position: absolute;
		z-index: 14;
		padding: 12px 12px 10px;
		border-radius: 10px;
		background: var(--papel);
		box-shadow:
			0 0 0 1px rgb(28 30 33 / 0.12),
			0 10px 30px rgb(28 30 33 / 0.24);
		font-size: 13.5px;
		font-weight: 500;
		white-space: nowrap;
		pointer-events: auto;
	}
	p {
		margin: 0;
		padding: 0 2px;
		line-height: 20px;
	}
	.respostas {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
		margin-top: 10px;
	}
	.confirma .bt {
		height: 32px;
		padding: 0 12px;
		font-size: 13.5px;
	}
	.confirma.em-linha {
		display: flex;
		align-items: center;
		gap: 16px;
		padding: 6px 6px 6px 14px;
	}
	.em-linha .respostas {
		margin: 0;
	}
</style>
