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

	let { chave, valor }: { chave: string; valor: number } = $props();

	const DURACAO_MS = 700;
	let mostrado = $state(untrack(() => ultimos.get(chave) ?? 0));

	$effect(() => {
		const alvo = valor;
		const inicio = untrack(() => mostrado);
		ultimos.set(chave, alvo);
		if (inicio === alvo) return;
		return countUp(inicio, alvo, DURACAO_MS, (numero) => (mostrado = numero));
	});
</script>

{formatarContagem(mostrado)}
