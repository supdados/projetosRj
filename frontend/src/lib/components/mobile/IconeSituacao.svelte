<script lang="ts">
	/**
	 * Ícone de situação (22pt) de TAREFA ou de ETAPA, do desenho mobile.
	 *
	 * Tarefa (`situacao` = status real, `utils/taskStatus.ts`): não iniciada =
	 * anel cinza; em andamento = anel azul com metade preenchida; para validação
	 * = anel âmbar com ¾; para ajustes = anel vermelho tracejado; finalizada =
	 * círculo verde com check.
	 * Etapa (`situacao` de `situacaoDaEtapa`, `utils/situacaoMobile.ts`): não
	 * iniciada = anel cinza; em andamento = anel azul; vencida = anel vermelho
	 * com fundo danger-50; concluída = círculo verde com check.
	 *
	 * Decorativo por padrão (o rótulo vem escrito ao lado); com `rotulo` vira
	 * imagem com nome acessível.
	 *
	 * Exemplo:
	 *   <IconeSituacao tipo="tarefa" situacao={tarefa.status} />
	 *   <IconeSituacao tipo="etapa" situacao={situacaoDaEtapa(etapa, hojeIsoUtc())} />
	 */
	import { desenhoDaSituacao, type SituacaoEtapa } from '$lib/utils/situacaoMobile';

	type Props = {
		/** Nome acessível quando o ícone aparece sem texto ao lado. */
		rotulo?: string;
		tamanho?: number;
	} & ({ tipo: 'tarefa'; situacao: string | null | undefined } | { tipo: 'etapa'; situacao: SituacaoEtapa });

	let { tipo, situacao, rotulo, tamanho = 22 }: Props = $props();

	const desenho = $derived(desenhoDaSituacao(tipo, situacao));
</script>

<svg
	class="icone tom-{desenho.tom}"
	viewBox="0 0 22 22"
	width={tamanho}
	height={tamanho}
	role={rotulo ? 'img' : undefined}
	aria-label={rotulo}
	aria-hidden={rotulo ? undefined : 'true'}
>
	{#if desenho.forma === 'check'}
		<circle cx="11" cy="11" r="11" fill="currentColor" />
		<path
			d="M6.6 11.4 9.5 14.2 15.4 8.2"
			fill="none"
			stroke="var(--ds-color-neutral-0)"
			stroke-width="2"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
	{:else}
		<circle
			cx="11"
			cy="11"
			r="10"
			fill={desenho.fundoDePerigo ? 'var(--ds-color-danger-50)' : 'none'}
			stroke="currentColor"
			stroke-width="2"
			pathLength={desenho.forma === 'tracejado' ? 16 : undefined}
			stroke-dasharray={desenho.forma === 'tracejado' ? '1.15 0.85' : undefined}
		/>
		{#if desenho.forma === 'meio'}
			<!-- Metade esquerda do miolo, com folga até o anel. -->
			<path d="M11 4.5a6.5 6.5 0 0 0 0 13z" fill="currentColor" />
		{:else if desenho.forma === 'tres_quartos'}
			<!-- ¾ do miolo, do meio-dia ao nove horas no sentido do relógio. -->
			<path d="M11 11V4.5a6.5 6.5 0 1 1-6.5 6.5z" fill="currentColor" />
		{/if}
	{/if}
</svg>

<style>
	.icone {
		flex: none;
		display: block;
	}
	.tom-neutro {
		color: var(--ds-color-neutral-400);
	}
	.tom-primario {
		color: var(--ds-color-primary-600);
	}
	.tom-atencao {
		color: var(--ds-color-attention-600);
	}
	.tom-perigo {
		color: var(--ds-color-danger-600);
	}
	.tom-sucesso {
		color: var(--ds-color-success-600);
	}
</style>
