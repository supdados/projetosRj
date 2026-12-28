<script lang="ts">
	/**
	 * Aba "Etapas" do projeto no celular (desenho 5A de 05/12/2026): os grupos
	 * Vencidas (selo vermelho), Em andamento, A fazer e Concluídas (recolhido),
	 * cada um com selo de contagem, começando logo abaixo do controle
	 * segmentado (o total já está em "Etapas N"). Cada linha: ícone de situação,
	 * "3.19 - nome" (até 3 linhas, como em Pendentes), legenda de prazo ("Venceu
	 * há 12 dias" em vermelho) · siglas das áreas responsáveis, e chevron para o
	 * detalhe.
	 *
	 * Criar: a linha "Nova etapa +" fecha o cartão do ÚLTIMO grupo aberto (só
	 * para quem pode criar); sem etapas abertas, ela vai num cartão próprio
	 * antes de Concluídas; projeto sem nenhuma etapa mostra o `CartaoVazio`.
	 *
	 * "Importar modelo" só aparece aqui no vazio, como a ação principal, com
	 * "Nova etapa +" embaixo. Com etapas, ele fica no "⋯" do projeto
	 * (`ProjetoAcoesMobile`): é raro depois que o projeto começou.
	 *
	 * Grupos pela regra de `utils/etapasMobile.ts` (`iniciada`/`done`/prazo);
	 * reuniões Google não entram. `destaqueId` pinta a linha de primary-50
	 * (etapa recém-criada).
	 *
	 * Exemplo:
	 *   <ProjetoEtapasAba etapas={dados.etapas} {codigos} {hojeIso} podeCriar={podeEditar}
	 *     {destaqueId} onNovaEtapa={abrirNovaEtapa} onAbrirEtapa={abrirEtapa}
	 *     onImportarModelo={abrirImportar} />
	 */
	import CartaoVazio from '$lib/components/mobile/CartaoVazio.svelte';
	import IconeSituacao from '$lib/components/mobile/IconeSituacao.svelte';
	import LinhaAcaoMobile from '$lib/components/mobile/LinhaAcaoMobile.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import TituloDoGrupo from '$lib/components/mobile/TituloDoGrupo.svelte';
	import { situacaoDaEtapa } from '$lib/utils/situacaoMobile';
	import { agruparEtapas, legendaDoPrazo, siglasDosResponsaveis } from '$lib/utils/etapasMobile';
	import type { EtapaDetail } from '$lib/types/projectDetail';

	interface Props {
		etapas: readonly EtapaDetail[];
		/** Código de cada etapa ("3.19"), por id (`codigosDasEtapas`). */
		codigos: ReadonlyMap<number, string>;
		hojeIso: string;
		podeCriar: boolean;
		destaqueId: number | null;
		onNovaEtapa: () => void;
		onAbrirEtapa: (etapaId: number) => void;
		/** Abre "Importar modelo" (botão do vazio, para quem pode criar etapas). */
		onImportarModelo: () => void;
	}

	let {
		etapas,
		codigos,
		hojeIso,
		podeCriar,
		destaqueId,
		onNovaEtapa,
		onAbrirEtapa,
		onImportarModelo
	}: Props = $props();

	let concluidasAbertas = $state(false);

	const grupos = $derived(agruparEtapas(etapas, hojeIso));
	/** Grupo cujo cartão termina com "Nova etapa +" (`null` = não há etapa aberta). */
	const grupoDaNovaEtapa = $derived(
		[...grupos].reverse().find((g) => g.grupo !== 'concluidas')?.grupo ?? null
	);
	const idDoGrupo = $props.id();
</script>

{#snippet novaEtapa()}
	<LinhaAcaoMobile rotulo="Nova etapa" abreDialogo onAcionar={onNovaEtapa} />
{/snippet}

<div class="etapas">
	{#if grupos.length === 0}
		<CartaoVazio
			icone="etapas"
			texto="Nenhuma etapa neste projeto."
			acaoPrincipal={podeCriar
				? { rotulo: 'Importar modelo', aoTocar: onImportarModelo, abreDialogo: true }
				: undefined}
			acao={podeCriar ? { rotulo: 'Nova etapa', aoTocar: onNovaEtapa, abreDialogo: true } : undefined}
		/>
	{:else if podeCriar && grupoDaNovaEtapa === null}
		<div class="cartao sozinho">{@render novaEtapa()}</div>
	{/if}

	{#each grupos as grupo (grupo.grupo)}
		{@const recolhivel = grupo.grupo === 'concluidas'}
		{@const aberto = !recolhivel || concluidasAbertas}
		<section class="grupo" aria-labelledby={`${idDoGrupo}-${grupo.grupo}`}>
			<TituloDoGrupo
				id={`${idDoGrupo}-${grupo.grupo}`}
				rotulo={grupo.rotulo}
				contagem={grupo.etapas.length}
				perigo={grupo.grupo === 'vencidas'}
				recolher={recolhivel
					? {
							aberto: concluidasAbertas,
							controla: `${idDoGrupo}-${grupo.grupo}-lista`,
							onAlternar: () => (concluidasAbertas = !concluidasAbertas)
						}
					: undefined}
			/>
			{#if aberto}
				<div class="cartao" id={`${idDoGrupo}-${grupo.grupo}-lista`}>
					{#each grupo.etapas as etapa (etapa.id)}
						{@const legenda = legendaDoPrazo(etapa, hojeIso)}
						{@const siglas = siglasDosResponsaveis(etapa)}
						<div class="item" class:destaque={etapa.id === destaqueId} data-etapa-id={etapa.id}>
							<LinhaLista
								codigo={codigos.get(etapa.id)}
								rotulo={etapa.descricao?.trim() || 'Etapa sem nome'}
								onEscolher={() => onAbrirEtapa(etapa.id)}
							>
								{#snippet icone()}
									<IconeSituacao tipo="etapa" situacao={situacaoDaEtapa(etapa, hojeIso)} />
								{/snippet}
								{#snippet detalhe()}
									{#if legenda}<span class:perigo={legenda.perigo}>{legenda.texto}</span>{/if}{legenda && siglas
										? ' · '
										: ''}{siglas}
								{/snippet}
							</LinhaLista>
						</div>
					{/each}
					{#if podeCriar && grupo.grupo === grupoDaNovaEtapa}{@render novaEtapa()}{/if}
				</div>
			{/if}
		</section>
	{/each}
</div>

<style>
	.grupo {
		margin-top: 4px;
	}
	.grupo + .grupo {
		margin-top: 24px;
	}
	.cartao.sozinho {
		margin: 4px 0 20px;
	}
	.cartao {
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	/* Cada LinhaLista é a única filha do seu .item (o fio dela sumiria em
	   todas): o fio volta em todas menos na última linha do grupo. */
	.item:not(:last-child) :global(.linha::after) {
		display: block;
	}
	.item.destaque {
		background: var(--ds-color-primary-50);
		transition: background-color 0.6s ease;
	}
	.perigo {
		color: var(--ds-color-danger-600);
	}
	@media (prefers-reduced-motion: reduce) {
		.item.destaque {
			transition: none;
		}
	}
</style>
