<script lang="ts">
	/**
	 * Segura QUALQUER saída da ficha (voltar da tela, do navegador ou gesto) quando
	 * há alterações não salvas e pergunta antes de descartá-las.
	 *
	 * Exemplo: `<PerguntaAoSair alterado={mudou && !gravou} />`
	 */
	import { beforeNavigate, goto } from '$app/navigation';
	import type { BeforeNavigate } from '@sveltejs/kit';
	import ConfirmacaoMobile from '$lib/components/mobile/ConfirmacaoMobile.svelte';

	interface Props {
		alterado: boolean;
	}

	let { alterado }: Props = $props();

	let saida = $state.raw<BeforeNavigate | null>(null);
	let descartando = false;

	beforeNavigate((navegacao) => {
		// Fechar a aba ou cair no login sai do app: ali a folha nem chegaria a abrir.
		if (!alterado || descartando || navegacao.willUnload) return;
		navegacao.cancel();
		saida = navegacao;
	});

	/** Refaz a saída que foi segurada, do mesmo jeito (histórico ou link). */
	function descartar(): void {
		const segurada = saida;
		descartando = true;
		saida = null;
		if (segurada?.type === 'popstate') history.go(segurada.delta);
		// O único `goto` da ficha é a volta à lista, que troca a ficha no histórico.
		else if (segurada?.to) void goto(segurada.to.url, { replaceState: segurada.type === 'goto' });
	}
</script>

<ConfirmacaoMobile
	open={saida !== null}
	titulo="Descartar alterações?"
	rotuloConfirmar="Descartar"
	rotuloCancelar="Continuar editando"
	perigo
	onConfirmar={descartar}
	onCancelar={() => (saida = null)}
/>
