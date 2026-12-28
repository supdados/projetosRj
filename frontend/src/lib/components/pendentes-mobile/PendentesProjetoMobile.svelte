<script lang="ts">
	/**
	 * Um projeto na lista de Pendentes do celular — o card do desktop
	 * (`PendingProjectCard`) na linguagem mobile:
	 *
	 * - cabeçalho-link para o projeto (`/projetos/<id>`): ID em cinza antes do
	 *   título (como no cartão de Projetos) e a sigla da área embaixo. Sem o
	 *   "Maior atraso: N dias" do desktop (pedido de 07/12/2026): o atraso já
	 *   está em cada etapa ("Venceu há N dias");
	 * - cartão com as etapas da janela ativa, na ordem do backend (atrasadas,
	 *   em andamento, próximas). Cada linha: ícone de situação, "114.3 - nome"
	 *   (até 3 linhas, como na tabela do desktop) e "prazo · responsável" embaixo;
	 *   tocar abre o detalhe da etapa;
	 * - as demais etapas abertas em "+ N etapas fora do escopo", que abre
	 *   "Outras etapas" no mesmo cartão ("− Recolher" fecha), como no desktop.
	 *
	 * Exemplo:
	 *   <PendentesProjetoMobile projeto={p} outrasAbertas={abertos.has(p.id)}
	 *     onAlternarOutras={() => alternar(p.id)} onAbrirEtapa={abrirEtapa} />
	 */
	import { base } from '$app/paths';
	import IconeSituacao from '$lib/components/mobile/IconeSituacao.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import { ROTULOS_SITUACAO_ETAPA } from '$lib/utils/situacaoMobile';
	import {
		textoForaDoEscopo,
		type EtapaPendenteMobile,
		type ProjetoPendenteMobile
	} from '$lib/utils/pendentesMobile';

	interface Props {
		projeto: ProjetoPendenteMobile;
		/** "Outras etapas" à vista (memória compartilhada com o desktop). */
		outrasAbertas: boolean;
		onAlternarOutras: () => void;
		onAbrirEtapa: (etapa: EtapaPendenteMobile) => void;
	}

	let { projeto, outrasAbertas, onAlternarOutras, onAbrirEtapa }: Props = $props();

	const uid = $props.id();
	const idDoTitulo = `${uid}-titulo`;
	const idDasOutras = `${uid}-outras`;
</script>

<!-- O código vai junto do nome (`codigo`), não na coluna `numero` da LinhaLista:
	 com ids de 4 dígitos ("2393.32") a coluna + o ícone comiam ~150px e os nomes
	 das etapas ficavam cortados (prévia de 06/12/2026). -->
{#snippet linhaDaEtapa(etapa: EtapaPendenteMobile)}
	{#snippet detalhe()}
		{#if etapa.prazo}<span class:perigo={etapa.prazo.perigo}>{etapa.prazo.texto}</span
			>{/if}{#if etapa.prazo && etapa.responsavel}{' · '}{/if}{etapa.responsavel}
	{/snippet}
	<LinhaLista
		codigo={etapa.codigo}
		rotulo={etapa.nome}
		detalhe={etapa.prazo || etapa.responsavel ? detalhe : undefined}
		onEscolher={() => onAbrirEtapa(etapa)}
	>
		{#snippet icone()}
			<IconeSituacao tipo="etapa" situacao={etapa.situacao} rotulo={ROTULOS_SITUACAO_ETAPA[etapa.situacao]} />
		{/snippet}
	</LinhaLista>
{/snippet}

<section class="grupo" aria-labelledby={idDoTitulo}>
	<h2 class="cabecalho" id={idDoTitulo}>
		<a href={`${base}/projetos/${projeto.id}`}>
			<span class="textos">
				<span class="titulo"><span class="id">{projeto.id}</span>{projeto.titulo}</span>
				{#if projeto.area}
					<span class="dados"><span class="sr-only">Área responsável: </span>{projeto.area}</span>
				{/if}
			</span>
			<svg class="seta" viewBox="0 0 8 14" width="8" height="14" aria-hidden="true">
				<path d="M1.5 1.5 6.5 7l-5 5.5" />
			</svg>
		</a>
	</h2>

	<div class="cartao">
		{#if projeto.visiveis.length === 0}
			<p class="sem-urgentes">Sem etapas urgentes na janela atual.</p>
		{/if}
		{#each projeto.visiveis as etapa (etapa.id)}{@render linhaDaEtapa(etapa)}{/each}

		{#if projeto.outras.length > 0}
			<button
				type="button"
				class="alternar"
				aria-expanded={outrasAbertas}
				aria-controls={idDasOutras}
				onclick={onAlternarOutras}
			>
				{outrasAbertas ? '− Recolher' : textoForaDoEscopo(projeto.outras.length)}
			</button>
			{#if outrasAbertas}
				<div class="outras" id={idDasOutras}>
					<h3 class="cabeca-outras">Outras etapas</h3>
					{#each projeto.outras as etapa (etapa.id)}{@render linhaDaEtapa(etapa)}{/each}
				</div>
			{/if}
		{/if}
	</div>
</section>

<style>
	/* Cabeçalho do grupo como o "por projeto" da página Tarefas: título 20 bold
	   (aqui até 2 linhas), dado 15 cinza embaixo e chevron — tudo um link. */
	.cabecalho {
		margin: 0 0 8px;
		font: inherit;
	}
	.cabecalho a {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 44px;
		color: inherit;
		text-decoration: none;
	}
	.textos {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	/* Até 3 linhas: os títulos da base são longos ("ATA 0010/2025 - RED HAT…"). */
	.titulo {
		font-size: 20px;
		line-height: 24px;
		font-weight: 700;
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
		overflow-wrap: anywhere;
	}
	/* O mesmo tom do código da etapa (`codigo` da LinhaLista): o "114" do cabeçalho
	   e o "114.3" da linha se leem como a mesma numeração do desktop. */
	.id {
		color: var(--ds-color-neutral-500);
		font-weight: 500;
		font-variant-numeric: tabular-nums;
		margin-right: 6px;
	}
	.dados {
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.seta {
		flex: none;
		color: var(--ds-color-neutral-400);
	}
	.seta path {
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.cabecalho a:active {
		opacity: 0.6;
	}
	.cabecalho a:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: 2px;
		border-radius: 8px;
	}
	.cartao {
		display: flex;
		flex-direction: column;
		border-radius: 16px;
		background: var(--ds-color-neutral-0);
		overflow: hidden;
	}
	.sem-urgentes {
		margin: 0;
		padding: 14px 16px;
		font-size: 15px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	/* O botão do desktop ("+ 3 etapas fora do escopo" / "− Recolher") na pele
	   da linha de ação dos cartões mobile (17, primary-600, mínimo 50). */
	.alternar {
		width: 100%;
		min-height: 50px;
		padding: 10px 16px;
		border: 0;
		background: transparent;
		color: var(--ds-color-primary-600);
		font: inherit;
		font-size: 17px;
		line-height: 22px;
		text-align: left;
	}
	.alternar:active {
		background: var(--ds-color-neutral-50);
	}
	.alternar:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 12px;
	}
	.outras {
		display: flex;
		flex-direction: column;
		box-shadow: inset 0 var(--fio-largura) 0 var(--fio-mobile);
	}
	.cabeca-outras {
		margin: 0;
		padding: 14px 16px 2px;
		font-size: 13px;
		line-height: 18px;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ds-color-neutral-600);
	}
	.perigo {
		color: var(--ds-color-danger-600);
	}
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}
</style>
