<script lang="ts">
	/**
	 * O card "Arquivar concluídas" do desktop (`ArchiveFinalizadasDialog`) no
	 * formato da confirmação do celular (`ConfirmacaoMobile`, folha de ação do
	 * iOS): a pergunta com o número ("Arquivar 3 tarefas concluídas?"), a barra
	 * "3 de 3 selecionadas" com "Revisar ⌄", "Arquivar" e, à parte, "Cancelar".
	 * O caminho rápido é só confirmar; "Revisar" abre no próprio cartão a lista
	 * (tudo marcado, toque desmarca) com "Desmarcar todas" / "Selecionar todas"
	 * no topo, e o título acompanha o que está marcado. Mesmos textos, mesma
	 * regra e mesma chamada do desktop (`confirmArchiveReview`, só os IDs
	 * marcados; o servidor revalida).
	 *
	 * Fica montado: abre com uma `revisao` e fecha quando ela volta a `null`
	 * (a saída anima com o conteúdo da última). Revisão nova recomeça do zero.
	 * A falha do lote fica no cartão, acima de "Arquivar", como o banner do card.
	 *
	 * Exemplo:
	 *   <ArquivarConcluidasConfirmacao {revisao} onCancelar={() => (revisao = null)}
	 *     onArquivadas={(resultado) => aoArquivar(resultado)} />
	 */
	import { slide } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import ConfirmacaoMobile from '$lib/components/mobile/ConfirmacaoMobile.svelte';
	import LinhaAcaoMobile from '$lib/components/mobile/LinhaAcaoMobile.svelte';
	import LinhaLista from '$lib/components/mobile/LinhaLista.svelte';
	import TarefaResponsaveisResumo from '$lib/components/tarefa-mobile/TarefaResponsaveisResumo.svelte';
	import { confirmArchiveReview, type ArchiveReview } from '$lib/utils/taskArchive';
	import {
		ERRO_AO_ARQUIVAR,
		alternarDesmarcada,
		desmarcadasAoAlternarTodas,
		mensagemDaApi,
		mostraProjetoNaRevisao,
		projetoDaCandidata,
		resumoDaSelecao,
		rotuloDeArquivar,
		rotuloDeRevisar,
		rotuloDeTodas,
		selecionadasDaRevisao,
		tituloDoArquivamento
	} from '$lib/utils/arquivarConcluidasMobile';
	import type { ArchiveFinalizadasResult } from '$lib/types/tasks';

	interface Props {
		/** Revisão consultada (`startArchiveReview`); `null` = fechado. */
		revisao: ArchiveReview | null;
		onCancelar: () => void;
		onArquivadas: (resultado: ArchiveFinalizadasResult) => void;
	}

	let { revisao, onCancelar, onArquivadas }: Props = $props();

	let vista = $state.raw<ArchiveReview | null>(null);
	let desmarcadas = $state<number[]>([]);
	let aberta = $state(false);
	let arquivando = $state(false);
	let erro = $state<string | null>(null);
	const uid = $props.id();

	// Revisão nova: tudo marcado, lista recolhida, sem erro (como o card que nasce).
	$effect.pre(() => {
		if (revisao === null || revisao === vista) return;
		vista = revisao;
		desmarcadas = [];
		aberta = false;
		erro = null;
	});

	const candidatas = $derived(vista?.candidatas ?? []);
	const selecionadas = $derived(selecionadasDaRevisao(candidatas, desmarcadas));
	const todasMarcadas = $derived(selecionadas.length === candidatas.length);
	const comProjeto = $derived(mostraProjetoNaRevisao(candidatas));
	const deslize = $derived({ duration: prefersReducedMotion.current ? 0 : 240, easing: cubicOut });

	function alternar(id: number): void {
		if (!arquivando) desmarcadas = alternarDesmarcada(desmarcadas, id);
	}

	function alternarTodas(): void {
		if (!arquivando) desmarcadas = desmarcadasAoAlternarTodas(candidatas, desmarcadas);
	}

	async function confirmar(): Promise<void> {
		if (!vista || arquivando || selecionadas.length === 0) return;
		arquivando = true;
		erro = null;
		try {
			const resultado = await confirmArchiveReview(vista, selecionadas.map((tarefa) => tarefa.id));
			arquivando = false;
			onArquivadas(resultado);
		} catch (falha) {
			erro = mensagemDaApi(falha, ERRO_AO_ARQUIVAR);
			arquivando = false;
		}
	}

	function cancelar(): void {
		if (!arquivando) onCancelar();
	}
</script>

<ConfirmacaoMobile
	open={revisao !== null}
	titulo={tituloDoArquivamento(selecionadas.length)}
	rotuloConfirmar={rotuloDeArquivar(arquivando)}
	rotuloCancelar="Cancelar"
	confirmarDesativado={selecionadas.length === 0}
	ocupado={arquivando}
	onConfirmar={() => void confirmar()}
	onCancelar={cancelar}
>
	{#snippet conteudo()}
		<div class="revisao">
			<div class="barra">
				<span class="resumo" id={`${uid}-resumo`}>{resumoDaSelecao(selecionadas.length, candidatas.length)}</span>
				<button
					type="button"
					class="revisar"
					aria-expanded={aberta}
					aria-controls={`${uid}-lista`}
					onclick={() => (aberta = !aberta)}
				>
					{rotuloDeRevisar(aberta)}
					<svg class="seta" class:girada={aberta} viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
						<path d="m6 9 6 6 6-6" />
					</svg>
				</button>
			</div>
			{#if aberta}
				<div class="aberta" id={`${uid}-lista`} transition:slide={deslize}>
					<LinhaAcaoMobile rotulo={rotuloDeTodas(todasMarcadas)} mais={false} onAcionar={alternarTodas} />
					<div class="lista" role="group" aria-labelledby={`${uid}-resumo`}>
						{#each candidatas as candidata (candidata.id)}
							<!-- A 2ª linha (projeto) só existe no lote de vários projetos. -->
							{#snippet projeto()}{projetoDaCandidata(candidata)}{/snippet}
							{#snippet responsaveis()}<TarefaResponsaveisResumo responsaveis={candidata.assignees} />{/snippet}
							<LinhaLista
								rotulo={candidata.descricao}
								marcada={!desmarcadas.includes(candidata.id)}
								multipla
								desativada={arquivando}
								onEscolher={() => alternar(candidata.id)}
								detalhe={comProjeto ? projeto : undefined}
								fim={responsaveis}
							/>
						{/each}
					</div>
				</div>
			{/if}
			{#if erro}<p class="erro" role="alert">{erro}</p>{/if}
		</div>
	{/snippet}
</ConfirmacaoMobile>

<style>
	/* Fio de 1 pixel físico embaixo de cada bloco, como o da pergunta. */
	.revisao {
		box-shadow: inset 0 calc(-1 * var(--fio-largura)) 0 var(--fio-mobile);
	}
	.barra {
		min-height: 50px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 0 16px;
	}
	.resumo {
		min-width: 0;
		font-size: 15px;
		line-height: 20px;
		font-weight: 500;
		font-variant-numeric: tabular-nums;
		color: var(--ds-color-neutral-900);
	}
	.revisar {
		flex: none;
		min-height: 44px;
		margin-right: -8px;
		padding: 0 8px;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		border: 0;
		background: transparent;
		color: var(--ds-color-primary-600);
		font: inherit;
		font-size: 15px;
		line-height: 20px;
		font-weight: 600;
	}
	.revisar:active {
		opacity: 0.6;
	}
	.revisar:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 12px;
	}
	.seta {
		transition: transform 0.2s ease-out;
	}
	.seta.girada {
		transform: rotate(180deg);
	}
	.seta path {
		fill: none;
		stroke: currentColor;
		stroke-width: 2.2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	/* Altura própria com rolagem: a folha de ação nunca passa da tela. */
	.aberta {
		max-height: min(296px, 40svh);
		overflow-y: auto;
		overscroll-behavior: contain;
		text-align: left;
		box-shadow: inset 0 var(--fio-largura) 0 var(--fio-mobile);
	}
	.lista {
		display: flex;
		flex-direction: column;
		box-shadow: inset 0 var(--fio-largura) 0 var(--fio-mobile);
	}
	.erro {
		margin: 0;
		padding: 10px 16px 12px;
		font-size: 13px;
		line-height: 18px;
		text-align: center;
		color: var(--ds-color-danger-600);
	}
	@media (prefers-reduced-motion: reduce) {
		.seta {
			transition: none;
		}
	}
</style>
