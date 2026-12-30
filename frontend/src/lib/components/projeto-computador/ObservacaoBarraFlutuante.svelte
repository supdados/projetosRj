<script lang="ts">
	/** Negrito, lista e checklist junto do texto selecionado, no tamanho normal da Observação. */
	import { TRACOS, iconeDeTraco } from '$lib/observacao/comandos';
	import type { EditorDaObservacao, EstadoDoTexto } from '$lib/observacao/editor/criarEditor';
	import { noCorpo } from './noCorpo';

	interface Props {
		editor: EditorDaObservacao;
		estado: EstadoDoTexto;
		/** A área rolável do texto: a barra não sai de perto dela. */
		rolo: HTMLElement;
	}

	let { editor, estado, rolo }: Props = $props();

	const ACOES = [
		{ acao: 'negrito', nome: 'Negrito', traco: TRACOS.negrito },
		{ acao: 'lista', nome: 'Lista', traco: TRACOS.lista },
		{ acao: 'caixinhas', nome: 'Checklist', traco: TRACOS.checklist }
	] as const;

	/** Célula de tabela não tem lista. */
	const acoes = $derived(estado.tabela ? ACOES.slice(0, 1) : ACOES);

	let barra = $state<HTMLElement | null>(null);
	/** Enquanto o botão do mouse está apertado, a seleção ainda está sendo feita. */
	let apertado = $state(false);
	let lugar = $state({ x: 0, y: 0 });
	const visivel = $derived(estado.temSelecao && !apertado);

	function posicionar(): void {
		if (!barra || !visivel) return;
		const { inicio, fim } = editor.coordenadasDaSelecao();
		const r = rolo.getBoundingClientRect();
		const { offsetWidth: largura, offsetHeight: altura } = barra;
		const meio = inicio.top === fim.top ? (inicio.left + fim.right) / 2 : (r.left + r.right) / 2;
		const acima = Math.max(inicio.top, r.top) - altura - 6;
		lugar = {
			x: Math.max(8, Math.min(meio - largura / 2, innerWidth - largura - 8)),
			y: acima > 50 ? acima : Math.min(fim.bottom, r.bottom) + 6
		};
	}

	$effect(() => {
		void estado; // a cada transação o texto pode ter andado
		posicionar();
	});

	$effect(() => {
		const apertar = (): void => void (apertado = true);
		rolo.addEventListener('mousedown', apertar);
		window.addEventListener('scroll', posicionar, { capture: true, passive: true });
		return () => {
			rolo.removeEventListener('mousedown', apertar);
			window.removeEventListener('scroll', posicionar, { capture: true });
		};
	});

	/** Depois do navegador: a seleção final chega logo em seguida ao soltar. */
	const soltar = (): void => void setTimeout(() => (apertado = false));
</script>

<svelte:window onresize={posicionar} />
<svelte:document onmouseup={soltar} />

<!-- svelte-ignore a11y_interactive_supports_focus -->
<div
	bind:this={barra}
	use:noCorpo
	class="barra"
	hidden={!visivel}
	role="toolbar"
	aria-label="Formatação"
	style:left="{lugar.x}px"
	style:top="{lugar.y}px"
	onmousedown={(e) => e.preventDefault()}
>
	{#each acoes as { acao, nome, traco } (acao)}
		<button
			type="button"
			data-comando={acao}
			title={nome}
			aria-label={nome}
			aria-pressed={estado[acao]}
			onclick={() => editor.executar(acao)}
		>
			{@html iconeDeTraco(traco)}
		</button>
	{/each}
</div>

<style>
	.barra {
		position: fixed;
		z-index: 50;
		display: flex;
		gap: 2px;
		padding: 3px;
		border: 1px solid var(--ds-color-neutral-200);
		border-radius: 8px;
		background: var(--ds-color-surface-base);
		box-shadow: 0 4px 14px rgb(28 30 33 / 0.16);
	}
	.barra[hidden] {
		display: none;
	}
	button {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 28px;
		height: 28px;
		border-radius: 6px;
		color: var(--ds-color-neutral-600);
	}
	button:hover {
		background: var(--ds-color-neutral-100);
		color: var(--ds-color-neutral-900);
	}
	button[aria-pressed='true'] {
		background: var(--ds-color-primary-100);
		color: var(--ds-color-primary-600);
	}
</style>
