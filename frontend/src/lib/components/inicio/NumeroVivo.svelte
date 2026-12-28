<script module lang="ts">
	/** Último valor mostrado de cada número: a volta ao Início não conta do zero. */
	const ultimos = new Map<string, number>();
</script>

<script lang="ts">
	/**
	 * Número que CONTA até o valor: do zero na 1ª carga da sessão e do valor
	 * anterior quando a área muda (o olho vê se subiu ou desceu). Igual ao último
	 * mostrado, aparece parado. O leitor de tela recebe o valor final pelo link.
	 */
	import { untrack } from 'svelte';
	import { countUp } from '$lib/utils/countUp';
	import { formatarContagem } from '$lib/utils/inicioMobile';

	interface Props {
		chave: string;
		valor: number;
		/** Maior valor de onde a contagem pode partir, para não passar do espaço reservado. */
		teto?: number;
	}

	let { chave, valor, teto = Infinity }: Props = $props();

	const DURACAO_MS = 700;
	let mostrado = $state(untrack(() => Math.min(ultimos.get(chave) ?? 0, teto)));

	$effect(() => {
		const alvo = valor;
		const inicio = untrack(() => Math.min(mostrado, teto));
		ultimos.set(chave, alvo);
		mostrado = inicio;
		if (inicio === alvo) return;
		return countUp(inicio, alvo, DURACAO_MS, (numero) => (mostrado = numero));
	});
</script>

{formatarContagem(mostrado)}
