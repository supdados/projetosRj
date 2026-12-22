<script lang="ts">
	/**
	 * Botão largo no pé da ficha ("Salvar Alterações", "Criar Usuário"). Apagado é
	 * cinza opaco, como no desenho: o apagado do `BotaoAcaoRodape` é translúcido e
	 * aqui deixaria a lista rolando por trás do texto.
	 *
	 * Exemplo: `<RodapeDaFicha rotulo="Criar Usuário" pronto={podeCriar} {salvando} onAcionar={criar} />`
	 */
	import BotaoAcaoRodape from '$lib/components/mobile/BotaoAcaoRodape.svelte';

	interface Props {
		rotulo: string;
		pronto: boolean;
		salvando: boolean;
		onAcionar: () => void;
	}

	let { rotulo, pronto, salvando, onAcionar }: Props = $props();
</script>

<div class="pe">
	<BotaoAcaoRodape
		rotulo={salvando ? 'Salvando…' : rotulo}
		enviando={salvando}
		desativado={!pronto}
		{onAcionar}
	/>
</div>

<style>
	.pe :global(.botao:disabled:not([aria-busy='true'])) {
		opacity: 1;
		background: var(--ds-color-neutral-200);
		color: var(--ds-color-neutral-500);
	}
</style>
