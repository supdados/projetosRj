<script lang="ts">
	/**
	 * Observação em tela cheia no celular. Quem edita escreve com os comandos colados ao teclado
	 * (`ObservacaoComandosMobile`), a faixa de processos ao digitar "SEI" ou um número, e a lista em
	 * grupos do "@" no lugar da barra; quem só lê vê o texto e "Concluir". Grava sozinha (`viva`).
	 *
	 * Texto pronto abre para ler; em branco, já com o teclado (`comTeclado`). O editor chega depois do
	 * toque e, até lá, a leitura fica no lugar dele, com as mesmas medidas.
	 *
	 * A tela ocupa só o que está à vista: o teclado encolhe o `visualViewport`, e a barra, que é o fim
	 * dela, sobe junto. Por isso a página de trás some (`onCobriu`): sem nada para rolar, o Safari não
	 * empurra a tela ao abrir o teclado.
	 *
	 * Montar fora de `AbasDeslizantes`: o `transform` das abas prenderia o `position: fixed`.
	 *
	 * Exemplo:
	 *   <ObservacaoTelaCheia {viva} {itens} {podeEditar} comTeclado={vazia} animar
	 *     onCobriu={esconderPagina} onFechar={fecharCamada} onMencao={irParaMencao} />
	 */
	import { onMount, untrack } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { dialogoMobile } from '$lib/actions/dialogoMobile';
	import { anteciparTeclado, entregarFocoAoCampo } from '$lib/actions/tecladoAntecipado';
	import AvisoDaGravacao from '$lib/observacao/AvisoDaGravacao.svelte';
	import ObservacaoLeitura from '$lib/observacao/ObservacaoLeitura.svelte';
	import { carregarEditor } from '$lib/observacao/carregarEditor';
	import { iconeDeTraco, TRACOS } from '$lib/observacao/comandos';
	import { marcarCaixinha } from '$lib/observacao/documento';
	import type { EditorDaObservacao, EstadoDoTexto } from '$lib/observacao/editor/criarEditor';
	import type { ObservacaoViva } from '$lib/observacao/observacaoViva.svelte';
	import type { ItemDeMencao, RefDaMencao } from '$lib/observacao/tipos';
	import ObservacaoComandosMobile, { type PainelDaBarra } from './ObservacaoComandosMobile.svelte';

	interface Props {
		viva: ObservacaoViva;
		itens: readonly ItemDeMencao[];
		podeEditar: boolean;
		/** Observação em branco: o toque que abriu já chamou o teclado (`anteciparTeclado`). */
		comTeclado: boolean;
		/** Sobe de baixo; falso quando volta pelo histórico, sem toque. */
		animar: boolean;
		/** A tela cobriu tudo: a página de trás pode sumir. */
		onCobriu: () => void;
		onFechar: () => void;
		onMencao: (ref: RefDaMencao) => void;
	}

	let { viva, itens, podeEditar, comTeclado, animar, onCobriu, onFechar, onMencao }: Props = $props();

	type Lugar = 'fim' | { x: number; y: number };

	/** Diferença de altura que já é teclado, e não barra do navegador. */
	const MINIMO_DO_TECLADO_PX = 120;
	const TITULO_ID = 'observacao-tela-cheia';
	const ATRIBUTOS = {
		'aria-labelledby': TITULO_ID,
		role: 'textbox',
		'aria-multiline': 'true',
		autocapitalize: 'sentences',
		spellcheck: 'true',
		lang: 'pt-BR'
	};

	let tela: HTMLElement;
	let rolo = $state<HTMLElement | null>(null);
	let lugarDaLista = $state<HTMLElement | null>(null);
	let editor = $state.raw<EditorDaObservacao | null>(null);
	let estado = $state.raw<EstadoDoTexto | null>(null);
	let painel = $state<PainelDaBarra>(null);
	/** A lista do "@" está aberta no lugar da barra; a função a fecha. */
	let fecharLista = $state.raw<(() => void) | null>(null);
	let comTecladoNaTela = $state(false);
	let falhouAoAbrir = $state(false);
	let tentativa = $state(0);
	/** Onde pôr o cursor assim que o editor chegar. */
	let focoPedido: Lugar | null = untrack(() => (comTeclado && podeEditar ? 'fim' : null));

	// --- Editor -------------------------------------------------------------------

	$effect(() => {
		void tentativa;
		const alvo = rolo;
		if (!podeEditar || !alvo) return;
		let saiu = false;
		let montado: EditorDaObservacao | null = null;
		falhouAoAbrir = false;
		carregarEditor()
			.then(({ criarEditor }) => {
				if (saiu) return;
				montado = criarEditor({
					elemento: alvo,
					doc: viva.doc,
					editavel: true,
					atributos: ATRIBUTOS,
					itens: () => itens,
					gatilho: 'celular',
					realcarBusca: false,
					montarSugestoes,
					aoMudar: (doc) => viva.mudar(doc),
					aoClicarMencao: onMencao,
					// Depois da vez: ao fechar, o campo perde o foco no meio da troca de tela do Svelte, que
					// não aceita mudar estado ali.
					aoEstado: (novo) =>
						queueMicrotask(() => {
							if (!saiu) estado = novo;
						}),
					aoDesfocar: voltarAoTopo,
					aoEsc: () => {
						onFechar();
						return true;
					},
					aoRolarAteCursor: () => {
						mostrarCursor();
						return true;
					}
				});
				revisaoNoEditor = viva.revisao;
				editor = montado;
				if (focoPedido) focar(montado, focoPedido);
				focoPedido = null;
			})
			.catch(() => {
				if (!saiu) falhouAoAbrir = true;
			});
		return () => {
			saiu = true;
			montado?.destruir();
			editor = null;
			estado = null;
			fecharLista = null;
			painel = null;
		};
	});

	/** O texto que o editor mostra; muda por fora só em "Usar a dela" e em gravação de outra tela. */
	let revisaoNoEditor = 0;
	$effect(() => {
		const { revisao } = viva;
		if (!editor || revisao === revisaoNoEditor) return;
		revisaoNoEditor = revisao;
		editor.trocar(viva.doc, { desfazivel: viva.trocaDesfazivel });
	});

	$effect(() => {
		void itens;
		editor?.itensMudaram();
	});

	function focar(no: EditorDaObservacao, onde: Lugar): void {
		entregarFocoAoCampo(no.dom);
		no.focar(onde);
	}

	/** Toque no texto antes de o editor chegar: o teclado sobe já, e o cursor vai para lá depois. */
	function tocarNaFolha(evento: MouseEvent): void {
		if (!podeEditar) return;
		if (editor) {
			if (evento.target !== rolo) return;
			const acima = evento.clientY < editor.dom.getBoundingClientRect().top;
			editor.focar(acima ? 'inicio' : 'fim');
			return;
		}
		if (falhouAoAbrir) return;
		focoPedido = { x: evento.clientX, y: evento.clientY };
		anteciparTeclado();
	}

	function marcarNaLeitura(indice: number, marcada: boolean): void {
		if (viva.doc) viva.mudar(marcarCaixinha(viva.doc, indice, marcada));
	}

	/**
	 * Sem "@", uma faixa acima da barra; com "@", a lista em grupos no lugar da barra. Nos dois casos
	 * o texto encolhe, nada o cobre.
	 */
	function montarSugestoes(
		caixa: HTMLElement,
		{ comArroba, fechar }: { comArroba: boolean; fechar: () => void }
	): () => void {
		lugarDaLista?.replaceChildren(caixa);
		painel = null;
		fecharLista = comArroba ? fechar : null;
		return () => {
			caixa.remove();
			fecharLista = null;
		};
	}

	// --- Altura, teclado e cursor ---------------------------------------------------

	function encaixar(): void {
		const vv = window.visualViewport;
		const semZoom = vv && vv.scale <= 1.01 ? vv : null;
		const alto = semZoom?.height ?? window.innerHeight;
		tela.style.height = `${alto}px`;
		tela.style.top = `${semZoom?.offsetTop ?? 0}px`;
		tela.style.setProperty('--lista', `${Math.round((alto - 60) * 0.55)}px`);
		comTecladoNaTela = window.innerHeight - alto > MINIMO_DO_TECLADO_PX;
	}

	function mostrarCursor(): void {
		if (!editor || !rolo) return;
		const cursor = editor.coordenadasDoCursor();
		const caixa = rolo.getBoundingClientRect();
		if (cursor.bottom > caixa.bottom - 14) rolo.scrollTop += cursor.bottom - caixa.bottom + 14;
		else if (cursor.top < caixa.top + 8) rolo.scrollTop -= caixa.top + 8 - cursor.top;
	}

	/** O Safari deixa a página deslocada quando o teclado desce. */
	function voltarAoTopo(): void {
		setTimeout(() => {
			if (tela?.isConnected && !editor?.focado) window.scrollTo(0, 0);
		});
	}

	onMount(() => {
		encaixar();
		const vv = window.visualViewport;
		vv?.addEventListener('resize', encaixar);
		vv?.addEventListener('scroll', encaixar);
		window.addEventListener('resize', encaixar);
		const observador = new ResizeObserver(() => {
			if (editor?.focado) mostrarCursor();
		});
		if (rolo) observador.observe(rolo);
		// Com o teclado a caminho o foco é do campo provisório; tirá-lo dali o fecharia.
		if (!comTeclado) tela.focus({ preventScroll: true });
		subir();
		return () => {
			vv?.removeEventListener('resize', encaixar);
			vv?.removeEventListener('scroll', encaixar);
			window.removeEventListener('resize', encaixar);
			observador.disconnect();
			void viva.salvarAgora();
		};
	});

	function subir(): void {
		if (!animar || comTeclado || prefersReducedMotion.current) return onCobriu();
		const cobrir = (): void => {
			if (tela?.isConnected) onCobriu();
		};
		tela
			.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], {
				duration: 260,
				easing: 'cubic-bezier(.2,.8,.2,1)'
			})
			.finished.then(cobrir, cobrir);
	}

	/** Tocar num botão não tira o cursor do texto: sem isso o teclado fecharia. */
	const segurarFoco = (evento: MouseEvent): void => evento.preventDefault();

	function historico(acao: 'desfazer' | 'refazer', pode: boolean | undefined): void {
		painel = null;
		if (pode) editor?.executar(acao);
	}
</script>

<div
	bind:this={tela}
	class="tela-cheia"
	class:com-teclado={comTecladoNaTela}
	role="dialog"
	aria-modal="true"
	aria-labelledby={TITULO_ID}
	tabindex="-1"
	use:dialogoMobile={{ aoEsc: onFechar }}
>
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<header onmousedown={segurarFoco}>
		<h2 id={TITULO_ID}>Observação</h2>
		{#if podeEditar}
			<button
				type="button"
				class="icone"
				aria-label="Desfazer"
				aria-disabled={!estado?.podeDesfazer}
				onclick={() => historico('desfazer', estado?.podeDesfazer)}
			>
				{@html iconeDeTraco(TRACOS.desfazer, 22)}
			</button>
			<button
				type="button"
				class="icone"
				aria-label="Refazer"
				aria-disabled={!estado?.podeRefazer}
				onclick={() => historico('refazer', estado?.podeRefazer)}
			>
				{@html iconeDeTraco(TRACOS.refazer, 22)}
			</button>
		{/if}
		<button type="button" class="concluir" onclick={onFechar}>Concluir</button>
	</header>

	<div class="aviso">
		<AvisoDaGravacao {viva} />
		{#if falhouAoAbrir}
			<p class="falha" role="alert">
				Não foi possível abrir para edição.
				<button type="button" onclick={() => (tentativa += 1)}>Tentar de novo</button>
			</p>
		{/if}
	</div>

	<!-- Atalho do toque: o campo de texto é o editor, com teclado e leitor de tela próprios. -->
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div class="rolo" bind:this={rolo} onclick={tocarNaFolha}>
		{#if !editor}
			<ObservacaoLeitura
				doc={viva.doc}
				{itens}
				aoClicarMencao={onMencao}
				aoMarcar={podeEditar ? marcarNaLeitura : undefined}
				idDoRotulo={TITULO_ID}
			/>
		{/if}
	</div>

	{#if podeEditar}
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div class="sugestao" onmousedown={segurarFoco}>
			<div bind:this={lugarDaLista}></div>
			{#if fecharLista}
				<button type="button" class="icone fechar-lista" aria-label="Fechar lista" onclick={fecharLista}>
					<span class="circulo">{@html iconeDeTraco(TRACOS.fechar, 14)}</span>
				</button>
			{/if}
		</div>
		<div class="barra" hidden={fecharLista !== null}>
			<ObservacaoComandosMobile {editor} {estado} bind:painel />
		</div>
	{/if}
</div>

<style>
	/* Acima de tudo da página (abas 30, aviso 35) e abaixo das folhas (1050). */
	.tela-cheia {
		position: fixed;
		z-index: 1040;
		top: 0;
		left: 0;
		right: 0;
		height: 100dvh;
		max-width: 480px;
		margin: 0 auto;
		display: flex;
		flex-direction: column;
		background: var(--ds-color-neutral-0);
		color: var(--ds-color-neutral-900);
		--base-segura: env(safe-area-inset-bottom);
	}
	.tela-cheia.com-teclado {
		--base-segura: 0px;
	}
	.tela-cheia:focus {
		outline: none;
	}
	header {
		flex: none;
		display: flex;
		align-items: center;
		padding: calc(env(safe-area-inset-top) + 4px) 4px 4px 16px;
		box-shadow: inset 0 calc(-1 * var(--fio-largura)) 0 var(--fio-mobile);
		touch-action: none;
	}
	h2 {
		flex: 1;
		margin: 0;
		font-size: 17px;
		line-height: 22px;
		font-weight: 600;
		letter-spacing: 0;
	}
	button {
		border: 0;
		background: transparent;
		font: inherit;
		touch-action: manipulation;
		-webkit-user-select: none;
		user-select: none;
	}
	.icone {
		flex: none;
		width: 44px;
		height: 44px;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0;
		color: var(--ds-color-neutral-600);
	}
	.icone[aria-disabled='true'] {
		color: var(--ds-color-neutral-300);
	}
	.concluir {
		height: 44px;
		padding: 0 12px;
		color: var(--ds-color-primary-600);
		font-size: 17px;
		line-height: 22px;
		font-weight: 600;
	}
	.icone:not([aria-disabled='true']):active,
	.concluir:active {
		opacity: 0.6;
	}
	button:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
		border-radius: 12px;
	}
	.aviso {
		--aviso-letra: 15px;
		--aviso-botao: 44px;
		flex: none;
		padding: 0 16px;
	}
	/* A frase na largura toda e os botões lado a lado embaixo. */
	.aviso > :global(div > p) {
		flex-basis: 100%;
	}
	.aviso > :global(*) {
		margin: 8px 0 0;
	}
	.falha {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		color: var(--ds-color-neutral-600);
		font-size: 15px;
		line-height: 20px;
	}
	.falha button {
		min-height: 44px;
		padding: 0;
		color: var(--ds-color-primary-600);
		white-space: nowrap;
	}
	.rolo {
		--obs-fonte: 17px;
		--obs-linha: 24px;
		--obs-titulo: 19px;
		--obs-titulo-linha: 26px;
		--obs-recuo: 20px;
		--obs-recuo-num: 26px;
		--obs-caixinha: 20px;
		--obs-vao: 10px;
		--obs-icone: 16px;
		--obs-arte: 18px;
		--obs-feito: var(--texto-suave-mobile);
		flex: 1;
		min-height: 0;
		padding: 16px 16px 24px;
		overflow-y: auto;
		overscroll-behavior: contain;
		-webkit-overflow-scrolling: touch;
	}
	/* Um pixel a mais: com texto curto, o arrasto fica no campo em vez de puxar a página. */
	.rolo > :global(.obs-rica) {
		min-height: calc(100% + 1px);
	}
	/* O dedo acerta a caixinha sem mirar nos 20px dela. */
	.rolo :global(li[data-checked] > label::before) {
		content: '';
		position: absolute;
		inset: -6px -10px -6px -16px;
	}
	.sugestao {
		position: relative;
		flex: none;
	}
	.barra {
		flex: none;
	}
	.fechar-lista {
		position: absolute;
		top: -2px;
		right: 4px;
		z-index: 2;
	}
	.circulo {
		width: 30px;
		height: 30px;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 15px;
		background: var(--ds-color-neutral-100);
	}
</style>
