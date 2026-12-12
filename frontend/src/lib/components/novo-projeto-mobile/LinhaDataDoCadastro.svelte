<script lang="ts">
	/**
	 * Linha de data dentro de um cartão do celular: o rótulo à esquerda e, à
	 * direita, o chip com a data ("11/12/2026"); tocar no chip abre o
	 * calendário logo abaixo, no próprio cartão (como na Nova etapa), e escolher
	 * um dia fecha. Usada na "Data de início" da seção Etapas do Novo projeto e
	 * do "Importar modelo de etapas" do detalhe.
	 *
	 * Exemplo:
	 *   <LinhaDataDoCadastro rotulo="Data de início" valor={inicio} onEscolher={(iso) => (inicio = iso)} />
	 */
	import CalendarioPeriodo from '$lib/components/projeto-mobile/CalendarioPeriodo.svelte';
	import { dataNoChip } from '$lib/utils/calendarioMobile';

	interface Props {
		rotulo: string;
		/** "AAAA-MM-DD" ('' = sem data). */
		valor: string;
		onEscolher: (iso: string) => void;
		/** Chip sem data (o texto do botão do desktop). */
		vazio?: string;
		desativada?: boolean;
	}

	let { rotulo, valor, onEscolher, vazio = 'Selecionar data', desativada = false }: Props = $props();

	let aberto = $state(false);

	function escolher(iso: string): void {
		onEscolher(iso);
		aberto = false;
	}
</script>

<div class="linha-data">
	<span>{rotulo}</span>
	<button
		type="button"
		class="chip"
		class:vazio={!valor}
		class:ativo={aberto}
		aria-expanded={aberto}
		aria-label={`${rotulo}: ${valor ? dataNoChip(valor) : vazio}`}
		disabled={desativada}
		onclick={() => (aberto = !aberto)}
	>
		{valor ? dataNoChip(valor) : vazio}
	</button>
</div>
{#if aberto}
	<CalendarioPeriodo campo="inicio" inicio={valor || null} fim={null} onEscolher={escolher} />
{/if}

<style>
	.linha-data {
		position: relative;
		min-height: 52px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 0 16px;
		font-size: 17px;
		line-height: 22px;
	}
	.chip {
		position: relative;
		min-height: 32px;
		padding: 0 10px;
		border: 0;
		border-radius: 8px;
		background: var(--ds-color-neutral-100);
		color: var(--ds-color-neutral-900);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
		font-variant-numeric: tabular-nums;
	}
	.chip::after {
		content: '';
		position: absolute;
		inset: -6px 0;
	}
	.chip.vazio {
		color: var(--ds-color-neutral-600);
	}
	.chip.ativo {
		background: var(--ds-color-primary-50);
		color: var(--ds-color-primary-700);
		font-weight: 600;
	}
	.chip:disabled {
		opacity: 0.6;
	}
	.chip:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
	}
</style>
