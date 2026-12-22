<script lang="ts">
	/**
	 * Ícone da grade de Nova/Editar coleção, que troca de cor em onda: apaga na
	 * cor ANTIGA, troca a imagem apagado e volta com um pulo na nova.
	 *
	 * A imagem só troca com o ícone apagado e já baixada; a cor nova nunca aparece
	 * inteira antes da animação (era o clarão). Trocas seguidas não empilham: a
	 * mais nova assume, o ícone que já estava apagado continua apagado, e a volta
	 * acontece uma vez só, na cor final. `atraso` é a vez dele na onda.
	 *
	 * Exemplo: `<ColecaoIconeDaGrade icone="metas" {cor} atraso={90} animar />`
	 */
	import { onDestroy, tick, untrack } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { imagemDoIcone } from '$lib/icons/collectionIdentity';
	import type { CollectionColorId, CollectionIconId } from '$lib/types/collections';

	interface Props {
		icone: CollectionIconId;
		cor: CollectionColorId;
		/** Espera, em ms desde a troca, até este ícone voltar. */
		atraso: number;
		/** `false` = a cor muda sem onda (a folha acabou de abrir). */
		animar: boolean;
	}

	let { icone, cor, atraso, animar }: Props = $props();

	const APAGAR_MS = 90;
	const VOLTAR_MS = 320;
	const APAGADO = { transform: 'scale(.72)', opacity: 0.35 };

	let imagemEl = $state<HTMLImageElement | null>(null);
	/** Cor da imagem na tela (atrasada em relação a `cor` durante a onda). */
	let corNaTela = $state(untrack(() => cor));
	let corPedida = untrack(() => cor);
	let apagado = false;
	let vez = 0;
	let animacao: Animation | null = null;
	/** Imagens já pedidas, guardadas para a troca não baixar de novo. */
	const baixadas = new Map<CollectionColorId, { imagem: HTMLImageElement; pronta: Promise<boolean> }>();

	$effect(() => {
		const nova = cor;
		untrack(() => {
			if (nova === corPedida) return;
			corPedida = nova;
			if (animar) void trocarEmOnda(nova);
			else trocarDireto(nova);
		});
	});

	onDestroy(() => (vez += 1));

	/** `false` = não baixou (sem rede): fica a imagem que está na tela. */
	function baixar(nova: CollectionColorId): Promise<boolean> {
		const pedida = baixadas.get(nova);
		if (pedida) return pedida.pronta;
		const imagem = new Image();
		imagem.src = imagemDoIcone(icone, nova);
		const pronta = imagem.decode().then(
			() => true,
			() => {
				baixadas.delete(nova);
				return false;
			}
		);
		baixadas.set(nova, { imagem, pronta });
		return pronta;
	}

	function trocarDireto(nova: CollectionColorId): void {
		vez += 1;
		apagado = false;
		animacao?.cancel();
		corNaTela = nova;
	}

	/** Troca a animação sem salto: a nova parte de onde a anterior deixou o ícone. */
	function tocar(quadros: Keyframe[], opcoes: KeyframeAnimationOptions): void {
		const anterior = animacao;
		animacao = imagemEl?.animate(quadros, opcoes) ?? null;
		anterior?.cancel();
	}

	async function trocarEmOnda(nova: CollectionColorId): Promise<void> {
		const minha = ++vez;
		const espera = Math.max(APAGAR_MS, atraso);
		const semMovimento = prefersReducedMotion.current;
		if (!apagado && imagemEl && !semMovimento) {
			const { transform, opacity } = getComputedStyle(imagemEl);
			tocar([{ transform, opacity }, APAGADO], { duration: APAGAR_MS, easing: 'ease-out', fill: 'forwards' });
			apagado = true;
		}
		const [baixou] = await Promise.all([
			baixar(nova),
			semMovimento ? null : new Promise((resolver) => setTimeout(resolver, espera))
		]);
		if (minha !== vez) return;
		if (baixou) corNaTela = nova;
		await tick();
		if (minha !== vez || semMovimento) return;
		apagado = false;
		tocar(
			[APAGADO, { transform: 'scale(1.08)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }],
			{ duration: VOLTAR_MS, easing: 'ease-out' }
		);
	}
</script>

<img
	bind:this={imagemEl}
	src={imagemDoIcone(icone, corNaTela)}
	width="54"
	height="54"
	alt=""
	decoding="async"
	draggable="false"
/>
