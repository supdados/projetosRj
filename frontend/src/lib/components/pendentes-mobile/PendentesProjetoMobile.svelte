<script lang="ts">
	/**
	 * Um projeto na lista de Pendentes do celular — o card do desktop
	 * (`PendingProjectCard`) na linguagem mobile:
	 *
	 * - cabeçalho-link para o projeto (`/projetos/<id>`): "3 - Painel DEGASE
	 *   SUPDADOS", com o ID e a sigla da área em cinza, a sigla logo depois do
	 *   nome (pedido de 28/12/2026). Sem o "Maior atraso: N dias" do desktop (pedido de 07/12/2026): o atraso já está em cada etapa
	 *   ("Venceu há N dias");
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
	import { cortarNome } from '$lib/actions/cortarNome';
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

	let tituloEl = $state<HTMLElement>();
	let nomeEl = $state<HTMLElement>();

	// O nome pode aparecer cortado; o leitor de tela ouve inteiro.
	const nomeCompleto = $derived(
		`${projeto.id} - ${projeto.titulo}${projeto.area ? `. Área responsável: ${projeto.area}` : ''}`
	);

	$effect(() => {
		// A sigla ocupa lugar: área nova também refaz o corte.
		void projeto.area;
		if (tituloEl && nomeEl) return cortarNome(tituloEl, nomeEl, projeto.titulo);
	});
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
		<a href={`${base}/projetos/${projeto.id}`} aria-label={nomeCompleto}>
			<!-- O espaço fixo antes do comum afasta a sigla do nome sem recuá-la quando ela
			     desce de linha. -->
			<span class="titulo" bind:this={tituloEl}
				><span class="id">{projeto.id}</span>{'\u00a0- '}<span bind:this={nomeEl}>{projeto.titulo}</span
				>{#if projeto.area}{'\u00a0 '}<span class="area">{projeto.area}</span>{/if}</span
			>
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
	/* Título 20 bold em até 3 linhas, com a sigla da área em 15 cinza no fim, e o
	   chevron: tudo um link. */
	.cabecalho {
		margin: 0 0 8px;
		font: inherit;
	}
	.cabecalho a {
		display: flex;
		align-items: center;
		position: relative;
		gap: 10px;
		color: inherit;
		text-decoration: none;
	}
	/* Alvo de toque de 44 com o nome em uma linha, sem afastá-lo do cartão. */
	.cabecalho a::after {
		content: '';
		position: absolute;
		inset: -12px 0 -8px;
	}
	/* Até 3 linhas: os títulos da base são longos ("ATA 0010/2025 - RED HAT…"). Quem
	   põe o "…" é o `cortarNome`, no nome, para a sigla nunca sumir. */
	.titulo {
		flex: 1;
		min-width: 0;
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
	}
	/* Sigla não se parte; um nome de área por extenso quebra entre as palavras. */
	.area {
		font-size: 15px;
		/* Menor que a do título, para não esticar a linha dele. */
		line-height: 1;
		font-weight: 400;
		color: var(--ds-color-neutral-600);
		overflow-wrap: normal;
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
</style>
