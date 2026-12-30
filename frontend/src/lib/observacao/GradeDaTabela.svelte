<script lang="ts">
	/**
	 * Quadradinhos para escolher o tamanho da tabela nova: passar ou arrastar pinta do canto até ali;
	 * clicar ou soltar cria. O foco continua no texto: enquanto a grade está aberta, ela recebe as
	 * setas, o Enter e o Esc antes do editor; qualquer outra tecla a fecha e segue para o texto.
	 *
	 * Exemplo:
	 *   <GradeDaTabela onEscolher={(tamanho) => editor.criarTabela(tamanho)} onFechar={fechar} />
	 */
	import { untrack } from 'svelte';
	import {
		GRADE,
		GRADE_DO_CELULAR,
		nomeDoTamanho,
		tamanhoNoPonto,
		tamanhoPelaSeta,
		type TamanhoDaTabela
	} from './tabela';

	interface Props {
		/** Menos quadradinhos, no tamanho do dedo. */
		celular?: boolean;
		/** O botão que abriu a grade ainda está apertado: soltar nela já cria. */
		apertado?: boolean;
		/** O botão que a abriu: soltar nele deixa a grade aberta. */
		botao?: HTMLElement | null;
		onEscolher: (tamanho: TamanhoDaTabela) => void;
		/** `devolver`: o cursor volta ao texto. */
		onFechar: (devolver: boolean) => void;
	}

	let { celular = false, apertado = false, botao = null, onEscolher, onFechar }: Props = $props();

	const { grade, medidas } = untrack(() =>
		celular
			? { grade: GRADE_DO_CELULAR, medidas: { vao: 4, folga: 20 } }
			: { grade: GRADE, medidas: { vao: 3, folga: 6 } }
	);
	const casas = Array.from({ length: grade.colunas * grade.linhas }, (_, i) => ({
		coluna: (i % grade.colunas) + 1,
		linha: Math.floor(i / grade.colunas) + 1
	}));

	let area = $state<HTMLElement | null>(null);
	let tamanho = $state.raw<TamanhoDaTabela>({ colunas: 3, linhas: 3 });
	/** Arrastando fora da grade: soltar ali não cria nada, e nada fica pintado. */
	let fora = $state(false);
	let arrastando = untrack(() => apertado);
	/** O toque termina no `touchend`, que pode impedir o clique que cairia no texto. */
	let peloDedo = false;

	const noPonto = (ponto: { clientX: number; clientY: number }): TamanhoDaTabela | null =>
		area &&
		tamanhoNoPonto(
			{ x: ponto.clientX, y: ponto.clientY },
			area.getBoundingClientRect(),
			grade,
			medidas
		);

	function apontar(ponto: { clientX: number; clientY: number }): void {
		const novo = noPonto(ponto);
		fora = arrastando && !novo;
		if (novo && (novo.colunas !== tamanho.colunas || novo.linhas !== tamanho.linhas)) tamanho = novo;
	}

	function apertar(evento: PointerEvent): void {
		if (evento.button !== 0) return;
		arrastando = true;
		peloDedo = evento.pointerType === 'touch';
		apontar(evento);
	}

	function terminar(ponto: { clientX: number; clientY: number }): void {
		arrastando = false;
		const escolhido = noPonto(ponto);
		if (escolhido) onEscolher(escolhido);
		else onFechar(true);
	}

	function soltar(evento: PointerEvent): void {
		if (!arrastando || peloDedo) return;
		if (evento.target instanceof Node && botao?.contains(evento.target)) {
			arrastando = fora = false;
			return;
		}
		terminar(evento);
	}

	function cancelar(): void {
		arrastando = fora = false;
	}

	$effect(() => {
		const alvo = area;
		if (!alvo) return;
		const levantar = (evento: TouchEvent): void => {
			if (!arrastando) return;
			evento.preventDefault();
			terminar(evento.changedTouches[0]);
		};
		alvo.addEventListener('touchend', levantar, { passive: false });
		return () => alvo.removeEventListener('touchend', levantar);
	});

	function teclar(evento: KeyboardEvent): void {
		if (evento.isComposing || ['Shift', 'Control', 'Alt', 'Meta'].includes(evento.key)) return;
		if (evento.ctrlKey || evento.metaKey || evento.altKey) return onFechar(false);
		const novo = tamanhoPelaSeta(tamanho, evento.key, grade);
		const noTexto = evento.target instanceof HTMLElement && evento.target.isContentEditable;
		const cria = evento.key === 'Enter' || (evento.key === ' ' && !noTexto);
		if (!novo && !cria && evento.key !== 'Escape') return onFechar(false);
		evento.preventDefault();
		evento.stopPropagation();
		if (novo) tamanho = novo;
		else if (!cria) onFechar(true);
		// Segurar o Enter que abriu a grade não cria.
		else if (!evento.repeat) onEscolher(tamanho);
	}
</script>

<svelte:window
	onpointermove={apontar}
	onpointerup={soltar}
	onpointercancel={cancelar}
	onkeydowncapture={teclar}
/>

<div class="escolha" class:celular role="group" aria-label="Tamanho da tabela">
	<!-- Só para o ponteiro: o teclado é ouvido na janela, e o tamanho é dito abaixo. -->
	<div
		class="grade"
		style:--colunas={grade.colunas}
		style:--vao="{medidas.vao}px"
		aria-hidden="true"
		bind:this={area}
		onpointerdown={apertar}
	>
		{#each casas as { coluna, linha }, i (i)}
			<i class:dentro={!fora && coluna <= tamanho.colunas && linha <= tamanho.linhas}></i>
		{/each}
	</div>
	<p aria-hidden="true">{fora ? '\u00a0' : nomeDoTamanho(tamanho)}</p>
	<span class="sr-only" role="status">{fora ? '' : nomeDoTamanho(tamanho, 'e')}</span>
</div>

<style>
	.escolha {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
	}
	.grade {
		display: grid;
		grid-template-columns: repeat(var(--colunas), 17px);
		gap: var(--vao);
		cursor: pointer;
		touch-action: none;
		-webkit-user-select: none;
		user-select: none;
	}
	i {
		aspect-ratio: 1;
		border: 1px solid var(--ds-color-border-strong);
		border-radius: 3px;
	}
	i.dentro {
		border-color: var(--ds-color-border-brand);
		background: var(--ds-color-wash-brand);
	}
	p {
		margin: 0;
		color: var(--ds-color-text-secondary);
		font-size: 13px;
		font-weight: 500;
		line-height: 18px;
		white-space: nowrap;
	}
	/* O tamanho em cima: embaixo, a mão o cobriria. */
	.celular {
		flex-direction: column-reverse;
		gap: 8px;
	}
	.celular .grade {
		grid-template-columns: repeat(var(--colunas), minmax(0, 36px));
		width: 100%;
		max-width: 316px;
	}
	.celular i {
		border-radius: 5px;
	}
	.celular p {
		font-size: 15px;
		line-height: 20px;
	}
</style>
