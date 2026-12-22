<script lang="ts">
	/**
	 * Tela de uma etapa, na MESMA folha do modelo: nome inteiro, duração em − N +,
	 * "Posição: Depois de …" (a folha Posição da Nova etapa, no lugar do arrastar
	 * do desktop) e "Remover etapa", que não pergunta: nada é gravado até salvar.
	 */
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import CampoDoModelo from './CampoDoModelo.svelte';
	import DuracaoEmDias from './DuracaoEmDias.svelte';
	import { etapaAnterior, type EtapaDoRascunho } from '$lib/utils/modelosMobile';

	interface Props {
		etapa: EtapaDoRascunho;
		etapas: readonly EtapaDoRascunho[];
		onNome: (nome: string) => void;
		onDias: (dias: number) => void;
		onPosicao: () => void;
		onRemover: () => void;
	}

	let { etapa, etapas, onNome, onDias, onPosicao, onRemover }: Props = $props();

	const rotuloDaPosicao = $derived.by(() => {
		const anterior = etapas.find((item) => item.id === etapaAnterior(etapas, etapa.id));
		return anterior ? `Depois de ${anterior.name.trim() || 'etapa sem nome'}` : 'No início';
	});
</script>

<div class="cartao">
	<CampoDoModelo rotulo="Nome da etapa" valor={etapa.name} umaLinha onMudar={onNome} />
</div>

<div class="cartao linhas">
	<DuracaoEmDias dias={etapa.duration_days} onMudar={onDias} />
	{#if etapas.length > 1}
		<LinhaLista rotulo="Posição" rotuloInteiro valor={rotuloDaPosicao} onEscolher={onPosicao} />
	{/if}
</div>

<div class="cartao remover">
	<LinhaLista rotulo="Remover etapa" chevron={false} onEscolher={onRemover} />
</div>

<style>
	.cartao {
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	.cartao + .cartao {
		margin-top: 12px;
	}
	/* O valor ocupa o resto da linha e só corta se não couber (como na Nova etapa). */
	.linhas :global(.valor) {
		flex: 1;
		max-width: none;
		text-align: right;
	}
	.remover :global(.linha) {
		color: var(--ds-color-danger-600);
	}
</style>
