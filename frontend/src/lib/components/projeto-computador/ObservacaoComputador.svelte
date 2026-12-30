<script lang="ts">
	/**
	 * A Observação do projeto no computador. Fechada, mostra a leitura com degradê no fim quando o
	 * texto não cabe; clicar carrega o editor e põe o cursor no lugar do clique. Expandida, o mesmo
	 * campo cobre o cartão inteiro, com uma ou duas colunas e a barra de comandos no pé.
	 *
	 * O campo é absoluto dentro da célula: a altura vem da coluna de Links, e nada do que se escreve
	 * aqui empurra o resto da página.
	 */
	import { flushSync, onDestroy, tick, untrack } from 'svelte';
	import ProjectIcon from '$lib/components/ProjectIcon.svelte';
	import AvisoDaGravacao from '$lib/observacao/AvisoDaGravacao.svelte';
	import { carregarEditor } from '$lib/observacao/carregarEditor';
	import { TRACOS, iconeDeTraco } from '$lib/observacao/comandos';
	import {
		OBSERVACAO_PRESA,
		VAZIO_DA_OBSERVACAO,
		documentoVazio,
		marcarCaixinha,
		mesmoDocumento
	} from '$lib/observacao/documento';
	import type { EditorDaObservacao, EstadoDoTexto } from '$lib/observacao/editor/criarEditor';
	import { itensDeMencao } from '$lib/observacao/itens';
	import { fimDoTexto } from '$lib/observacao/mencoesNaTela';
	import ObservacaoLeitura from '$lib/observacao/ObservacaoLeitura.svelte';
	import { ObservacaoViva } from '$lib/observacao/observacaoViva.svelte';
	import type { DocObservacao, ObservacaoSalva, RefDaMencao } from '$lib/observacao/tipos';
	import { flash } from '$lib/stores/flash';
	import type { ProjectDetailData } from '$lib/types/projectDetail';
	import { destinoNaPagina } from './destinoDaMencao';
	import { temJanelaAberta } from './janelas';
	import ObservacaoBarraFlutuante from './ObservacaoBarraFlutuante.svelte';
	import ObservacaoComandos from './ObservacaoComandos.svelte';
	import { rolagemParaMostrar } from './mostrarCartao';
	import { guardarPreferencia, lerPreferencia } from './preferenciaDeColunas';
	import { guardarPontos, lerPontos } from './preferenciaDePontos';
	import { selecionarTrecho, trechoSelecionado } from './selecaoDoTexto';

	interface Props {
		dados: ProjectDetailData;
		podeEditar: boolean;
		/** O cartão que a Observação cobre ao expandir; precisa ser `position: relative`. */
		cartao: HTMLElement | null;
		onSalva: (salva: ObservacaoSalva) => void;
		onMencao: (ref: RefDaMencao) => void;
	}

	let { dados, podeEditar, cartao, onSalva, onMencao }: Props = $props();

	const ID_DO_ROTULO = 'project-observacao-rotulo';

	// Lidos uma vez: a página recria este componente a cada projeto, e a última gravação pode
	// terminar depois de a pessoa já ter ido para outro.
	const projetoId = untrack(() => dados.project.id);
	const entregar = untrack(() => onSalva);
	const viva = new ObservacaoViva({ projetoId, aoSalvar: entregar });
	untrack(() => viva.receber(dados.project));

	const preferencia = lerPreferencia(projetoId);
	const itens = $derived(itensDeMencao(dados));
	const vazia = $derived(documentoVazio(viva.doc));

	let vivo = true;
	let editor = $state.raw<EditorDaObservacao | null>(null);
	let estado = $state.raw<EstadoDoTexto | null>(null);
	/** O mesmo que `estado`, já na hora em que o editor avisa. */
	let ultimoEstado: EstadoDoTexto | null = null;
	let comEditor = $state(false);
	let editando = $state(false);
	let expandida = $state(false);
	/** Continua ligado até a animação de voltar acabar. */
	let cobrindo = $state(false);
	let temMais = $state(false);
	/** Fora da animação de expandir e de voltar. */
	let assentada = $state(false);
	let comPontos = $state(lerPontos());

	let celula = $state<HTMLElement | null>(null);
	let campo = $state<HTMLElement | null>(null);
	let rolo = $state<HTMLElement | null>(null);
	let lugar = $state<HTMLElement | null>(null);
	let comandos = $state<ReturnType<typeof ObservacaoComandos> | null>(null);

	const rotuloDoBotao = $derived(expandida ? 'Voltar ao tamanho normal' : 'Expandir');
	const rotuloDosPontos = $derived(
		comPontos ? 'Tirar os pontos do fundo' : 'Mostrar os pontos do fundo'
	);
	/** Antes do editor, a leitura já se apresenta como campo: o Tab entra nela para escrever. */
	const atributosDoRolo = $derived(
		podeEditar && !comEditor
			? { role: 'textbox', tabindex: 0, 'aria-multiline': true, 'aria-labelledby': ID_DO_ROTULO }
			: {}
	);

	/** Manda o que falta gravar; `false` se não deu. Finalizado, o projeto não aceitaria mais. */
	export function gravarPendente(): Promise<boolean> {
		return viva.tentarDeNovo();
	}

	// --- Por fora do teclado (o assistente) ----------------------------------------

	export const texto = (): DocObservacao | null => viva.doc;
	export const estaExpandida = (): boolean => expandida;
	export const editorAberto = (): EditorDaObservacao | null => editor;

	export async function abrirSemFocar(): Promise<EditorDaObservacao | null> {
		await abrirEditor(null);
		return editor;
	}

	export async function porExpandida(sim: boolean): Promise<void> {
		if (sim !== expandida) await alternar();
	}

	/** Troca o texto e grava já, com a mesma versão e o mesmo conflito da digitação. */
	export async function escrever(doc: DocObservacao | null): Promise<void> {
		if (!podeEditar || viva.fase === 'conflito') throw new Error(OBSERVACAO_PRESA);
		if (!mesmoDocumento(viva.doc, doc)) {
			viva.mudar(doc);
			editor?.trocar(doc, { desfazivel: true });
		}
		if (!(await viva.salvarAgora())) throw new Error(viva.mensagem ?? OBSERVACAO_PRESA);
	}

	// --- Editor -----------------------------------------------------------------

	/** `null`: só abre, sem pôr o cursor. */
	type OndeFocar = 'atual' | { x: number; y: number } | null;

	/** Troca a leitura pelo editor. A pessoa pode ter ido a outro campo enquanto ele carregava. */
	async function abrirEditor(onde: OndeFocar): Promise<void> {
		if (editor || !podeEditar) return;
		const focoAntes = document.activeElement;
		try {
			const { criarEditor } = await carregarEditor();
			if (editor || !vivo || !podeEditar || !rolo || !lugar) return;
			const foco = document.activeElement;
			const continuaAqui = foco === focoAntes || rolo.contains(foco);
			const trecho = trechoSelecionado(rolo);
			comEditor = true;
			flushSync();
			editor = criarEditor(opcoesDoEditor(lugar));
			if (!continuaAqui || !onde) return;
			editor.focar(onde);
			// O editor só assume o foco no próximo quadro, e aí põe a seleção dele por cima.
			const { dom } = editor;
			if (trecho) requestAnimationFrame(() => selecionarTrecho(dom, trecho));
		} catch {
			comEditor = false;
			if (vivo) flash.warning('Não foi possível abrir o editor da observação. Tente de novo.');
		}
	}

	function opcoesDoEditor(elemento: HTMLElement) {
		return {
			elemento,
			doc: viva.doc,
			editavel: true,
			atributos: {
				'aria-labelledby': ID_DO_ROTULO,
				role: 'textbox',
				'aria-multiline': 'true',
				spellcheck: 'true',
				lang: 'pt-BR'
			},
			itens: () => itens,
			expandida: () => expandida,
			aoMudar,
			aoClicarMencao: (ref: RefDaMencao) => void irParaMencao(ref),
			// Depois da vez: ao sair da tela com o cursor no texto, o campo perde o foco no meio da
			// troca do Svelte, que não aceita mudar estado ali.
			aoEstado: (novo: EstadoDoTexto) => {
				ultimoEstado = novo;
				queueMicrotask(() => {
					if (vivo && editor) estado = novo;
				});
			},
			aoFocar: () => (editando = true),
			aoDesfocar: () => setTimeout(depoisDeSair),
			aoEsc,
			aoRolarAteCursor
		};
	}

	function fecharEditor(): void {
		editor?.destruir();
		editor = null;
		estado = null;
		comEditor = editando = false;
	}

	function aoMudar(doc: DocObservacao | null, { textoMudou }: { textoMudou: boolean }): void {
		viva.mudar(doc);
		if (expandida) preferencia.colunas = ultimoEstado?.duasColunas ? 2 : 1;
		else if (textoMudou) preferencia.lado = null;
		guardarPreferencia(projetoId, preferencia);
	}

	function depoisDeSair(): void {
		if (!editor || editor.dom === document.activeElement) return; // só a janela perdeu o foco
		editando = false;
		if (!expandida && rolo) rolo.scrollTop = 0;
	}

	// O projeto foi finalizado ou a permissão mudou com o editor aberto: o texto volta a ser leitura.
	$effect(() => {
		if (podeEditar) return;
		untrack(() => {
			if (editor) void viva.salvarAgora();
			fecharEditor();
		});
	});

	$effect(() => {
		const projeto = dados.project;
		untrack(() => viva.receber(projeto));
	});

	// Texto trocado de fora: "Usar a dela", ou outra pessoa gravou enquanto ninguém escrevia aqui.
	let revisaoNaTela = untrack(() => viva.revisao);
	$effect(() => {
		const { revisao } = viva;
		untrack(() => {
			if (revisao === revisaoNaTela) return;
			revisaoNaTela = revisao;
			editor?.trocar(viva.doc, { desfazivel: viva.trocaDesfazivel });
			if (expandida) porColunas();
		});
	});

	$effect(() => {
		void itens;
		untrack(() => editor?.itensMudaram());
	});

	onDestroy(() => {
		vivo = false;
		cobrirOResto(false);
		fecharEditor();
		viva.destruir();
	});

	// --- Clique e teclado ---------------------------------------------------------

	function clicarNaLeitura(evento: MouseEvent): void {
		if (!comEditor) void abrirEditor({ x: evento.clientX, y: evento.clientY });
	}

	/** Só pelo teclado: pelo mouse, quem abre é o clique, que sabe o lugar do cursor. */
	function focarNaLeitura(): void {
		if (!comEditor && rolo?.matches(':focus-visible')) void abrirEditor('atual');
	}

	/** A borda do campo, fora do texto. */
	function apertarForaDoTexto(evento: MouseEvent): void {
		if (!editor || evento.target === null) return;
		if (![evento.currentTarget, rolo, lugar].includes(evento.target as HTMLElement)) return;
		evento.preventDefault();
		editor.focar(expandida ? noTexto(editor.dom, evento) : 'fim');
	}

	/** Expandida, a margem do papel recebe o clique: o cursor vai para a linha ao lado dele. */
	function noTexto(dom: HTMLElement, { clientX, clientY }: MouseEvent): { x: number; y: number } {
		const { left, right, top, bottom } = dom.getBoundingClientRect();
		return {
			x: Math.min(Math.max(clientX, left + 1), right - 1),
			y: Math.min(Math.max(clientY, top + 1), bottom - 1)
		};
	}

	function alternarPontos(): void {
		comPontos = !comPontos;
		guardarPontos(comPontos);
	}

	function marcar(indice: number, marcada: boolean): void {
		if (viva.doc) viva.mudar(marcarCaixinha(viva.doc, indice, marcada));
	}

	/** Com o cursor no texto, o Esc chega aqui depois da lista de menções, que tem prioridade. */
	function aoEsc(): boolean {
		if (comandos?.fecharMenu()) return true;
		if (expandida) void expandir(false);
		else editor?.desfocar();
		return true;
	}

	function teclarNaPagina(evento: KeyboardEvent): void {
		if (evento.key !== 'Escape' || evento.defaultPrevented || !expandida || temJanelaAberta()) return;
		evento.preventDefault();
		if (!comandos?.fecharMenu()) void expandir(false);
	}

	async function irParaMencao(ref: RefDaMencao): Promise<void> {
		if (expandida && destinoNaPagina(ref.tipo)) {
			editor?.desfocar();
			await expandir(false);
		}
		if (vivo) onMencao(ref);
	}

	// --- Expandir -----------------------------------------------------------------

	async function alternar(): Promise<void> {
		if (!expandida) await abrirEditor('atual');
		if (vivo) await expandir(!expandida);
	}

	/** Onde a célula está, medida a partir das bordas do cartão. */
	function recorte(moldura: HTMLElement, daCelula: HTMLElement): string {
		const c = moldura.getBoundingClientRect();
		const a = daCelula.getBoundingClientRect();
		const borda = moldura.clientLeft;
		const lados = [a.top - c.top, c.right - a.right, c.bottom - a.bottom, a.left - c.left];
		return lados.map((lado) => `${lado - borda}px`).join(' ');
	}

	/**
	 * Devolve como soltar o último quadro, que fica preso até a tela trocar de estado: sem isso o
	 * Chrome pode pintar um quadro com a Observação grande de novo ao encolher.
	 */
	async function animar(crescendo: boolean): Promise<() => void> {
		if (!cartao || !celula || !campo) return () => undefined;
		if (matchMedia('(prefers-reduced-motion:reduce)').matches) return () => undefined;
		const quadros = [{ inset: recorte(cartao, celula) }, { inset: '0px' }];
		const forcas = [{ '--obs-forca': '0%' }, { '--obs-forca': '100%' }];
		if (!crescendo) [quadros, forcas].forEach((lista) => lista.reverse());
		const opcoes: KeyframeAnimationOptions = {
			duration: 170,
			easing: 'cubic-bezier(.2,.7,.2,1)',
			fill: 'both'
		};
		const tamanho = campo.animate(quadros, opcoes);
		// A cor anda nos filhos: no mesmo elemento, o Safari deixa de animar o tamanho.
		const cores = [...campo.children].map((filho) => filho.animate(forcas, opcoes));
		await tamanho.finished.catch(() => undefined);
		return () => [tamanho, ...cores].forEach((animacao) => animacao.cancel());
	}

	async function expandir(sim: boolean): Promise<void> {
		if (sim === expandida || !cartao) return;
		expandida = sim;
		assentada = false;
		comandos?.fecharMenu();
		let coube = true;
		cobrirOResto(sim);
		if (sim) {
			cobrindo = true;
			flushSync();
			porColunas();
			editor?.focar('atual');
			coube = mostrarCartao();
			(await animar(true))();
		} else {
			const soltar = await animar(false);
			if (!expandida && vivo) {
				cobrindo = false;
				flushSync();
				soltarColunaVazia();
			}
			soltar();
		}
		if (sim !== expandida || !vivo || !rolo) return;
		if (!sim && !editor?.focado) rolo.scrollTop = 0;
		else mostrarCursor();
		assentada = sim;
		if (!coube) mostrarOAlto();
		medirFim();
	}

	let coberto: HTMLElement[] = [];
	/** O que fica embaixo da Observação expandida sai do Tab e do leitor de tela. */
	function cobrirOResto(sim: boolean): void {
		coberto.forEach((elemento) => (elemento.inert = false));
		coberto = [];
		if (!sim) return;
		for (let no = celula; no && no !== cartao; no = no.parentElement) {
			for (const irmao of no.parentElement?.children ?? []) {
				if (irmao !== no && irmao instanceof HTMLElement && !irmao.inert) coberto.push(irmao);
			}
		}
		coberto.forEach((elemento) => (elemento.inert = true));
	}

	/** Começa em duas. Texto que ainda não foi dividido se divide ao abrir. */
	function porColunas(): void {
		if (preferencia.colunas === 1) editor?.unir({ automatica: true });
		else {
			const lado = vazia ? 'esquerda' : (preferencia.lado ?? undefined);
			editor?.dividir({ lado, automatica: true });
		}
	}

	/** Uma coluna vazia seria uma linha em branco no tamanho normal: sai, e volta ao expandir. */
	function soltarColunaVazia(): void {
		const vaga = ultimoEstado?.ladoVazio;
		if (!editor || !vaga) return;
		editor.unir({ automatica: true });
		preferencia.lado = vaga === 'direita' ? 'esquerda' : 'direita';
		guardarPreferencia(projetoId, preferencia);
	}

	// --- Rolagem ------------------------------------------------------------------

	/** Quanto o cabeçalho compacto do projeto cobre no alto da área que rola. */
	function alturaCoberta(): number {
		const compacto = document.querySelector<HTMLElement>('.project-compact-header');
		const pagina = celula?.closest('main');
		if (!compacto || !pagina) return 0;
		const base = compacto.offsetTop + compacto.offsetHeight;
		return Math.max(0, Math.round(base - pagina.getBoundingClientRect().top));
	}

	/** Até onde o cabeçalho compacto, quando está à vista, tapa a página. */
	function fimDoCabecalho(): number {
		const alto = celula?.closest('main')?.getBoundingClientRect().top ?? 0;
		return alto + (document.querySelector('.project-compact-header.is-visible') ? alturaCoberta() : 0);
	}

	/** Rola a página só o que falta para ver o cartão inteiro, com a barra do pé; `false` se não cabe. */
	function mostrarCartao(): boolean {
		const pagina = celula?.closest('main');
		if (!pagina || !cartao) return false;
		const area = pagina.getBoundingClientRect().top;
		const { top, bottom } = cartao.getBoundingClientRect();
		const cabecalho = document.querySelector('.project-header')?.getBoundingClientRect().bottom;
		const medidas = {
			topo: top,
			fim: bottom,
			area,
			janela: innerHeight,
			fimDoResumo: area + alturaCoberta(),
			fimDoCabecalho: cabecalho ?? area,
			rolado: pagina.scrollTop,
			aRolar: pagina.scrollHeight - pagina.clientHeight - pagina.scrollTop
		};
		// Com um respiro embaixo, se couber: colado na borda da janela, o cartão parece cortado.
		const falta =
			rolagemParaMostrar({ ...medidas, janela: innerHeight - 12 }) ?? rolagemParaMostrar(medidas);
		if (falta === null) return false;
		const parado = matchMedia('(prefers-reduced-motion:reduce)').matches;
		if (falta !== 0) pagina.scrollBy({ top: falta, behavior: parado ? 'instant' : 'smooth' });
		return true;
	}

	/**
	 * O cartão não cabe na janela. Se o alto dele está embaixo do cabeçalho, a página desce até ele;
	 * se o cursor não couber junto, vale o cursor.
	 */
	function mostrarOAlto(): void {
		const falta = cartao ? fimDoCabecalho() - cartao.getBoundingClientRect().top : 0;
		if (falta <= 0) return;
		const cursor = editor?.coordenadasDoCursor().bottom ?? 0;
		if (cursor + falta < innerHeight) celula?.closest('main')?.scrollBy(0, -falta);
		else descobrirCursor();
	}

	/** Tira o cursor de baixo do cabeçalho compacto do projeto. */
	function descobrirCursor(): void {
		if (!editor) return;
		const falta = fimDoCabecalho() + 4 - editor.coordenadasDoCursor().top;
		if (falta > 0) celula?.closest('main')?.scrollBy(0, -falta);
	}

	/** Rola só o campo, nunca a página. */
	function mostrarCursor(): void {
		if (!editor || !rolo) return;
		const cursor = editor.coordenadasDoCursor();
		const area = rolo.getBoundingClientRect();
		if (cursor.bottom > area.bottom - 40) rolo.scrollTop += cursor.bottom - area.bottom + 40;
		else if (cursor.top < area.top) {
			// Na primeira linha, a margem do alto aparece inteira.
			const margem = parseFloat(getComputedStyle(rolo).paddingTop);
			rolo.scrollTop -= area.top - cursor.top + Math.max(5, margem);
		}
	}

	/** A página só rola se o cursor não estiver à vista; dentro do campo, quem rola é o campo. */
	function aoRolarAteCursor(): boolean {
		if (!editor) return true;
		mostrarCursor();
		descobrirCursor();
		return editor.coordenadasDoCursor().bottom < innerHeight;
	}

	/** O fim só some no degradê quando há conteúdo abaixo. */
	function medirFim(): void {
		if (rolo) temMais = fimDoTexto(rolo) > rolo.getBoundingClientRect().bottom + 2;
	}

	$effect(() => {
		void [viva.doc, itens, estado, comEditor, editando, cobrindo];
		void tick().then(medirFim);
	});

	$effect(() => {
		if (!rolo) return;
		const tamanho = new ResizeObserver(medirFim);
		tamanho.observe(rolo);
		void document.fonts.ready.then(medirFim);
		return () => tamanho.disconnect();
	});
</script>

<svelte:window onkeydown={teclarNaPagina} />

<div class="celula" class:cobrindo bind:this={celula}>
	<div class="campo" class:assentada data-ref="projeto.observacao" bind:this={campo}>
		{#if cobrindo}<div class="faixa"></div>{/if}
		<div class="rotulo" id={ID_DO_ROTULO}>
			<ProjectIcon id="observacao" size={13} />Observação
		</div>
		{#if cobrindo}
			<button
				type="button"
				class="pontos"
				title={rotuloDosPontos}
				aria-label={rotuloDosPontos}
				aria-pressed={comPontos}
				onmousedown={(e) => e.preventDefault()}
				onclick={alternarPontos}
			>
				{@html iconeDeTraco(TRACOS.pontos, 15)}
			</button>
		{/if}
		{#if podeEditar || !vazia}
			<!-- O aperto não tira o cursor do texto. -->
			<button
				type="button"
				class="expandir"
				title={rotuloDoBotao}
				aria-label={expandida ? rotuloDoBotao : 'Expandir observação'}
				aria-expanded={expandida}
				onpointerdown={() => podeEditar && void carregarEditor().catch(() => undefined)}
				onmousedown={(e) => e.preventDefault()}
				onclick={() => void alternar()}
			>
				{@html iconeDeTraco(expandida ? TRACOS.encolher : TRACOS.crescer, 15)}
			</button>
		{/if}

		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
		<div
			class="quadro"
			class:editando
			class:editavel={podeEditar}
			class:sem={vazia}
			onmousedown={apertarForaDoTexto}
			onclick={clicarNaLeitura}
		>
			{#if vazia && !editando && !cobrindo}
				<span class="vazio">{VAZIO_DA_OBSERVACAO}</span>
			{/if}
			<div
				class="rolo"
				class:tem-mais={temMais}
				class:com-pontos={comPontos}
				bind:this={rolo}
				{...atributosDoRolo}
				onscroll={medirFim}
				onfocus={focarNaLeitura}
			>
				{#if !comEditor}
					<ObservacaoLeitura
						doc={viva.doc}
						{itens}
						aoClicarMencao={(ref) => void irParaMencao(ref)}
						aoMarcar={podeEditar ? marcar : undefined}
						idDoRotulo={podeEditar ? undefined : ID_DO_ROTULO}
					/>
				{/if}
				<div class="lugar" hidden={!comEditor} bind:this={lugar}></div>
			</div>
		</div>

		<!-- Acima da barra: o aviso toma espaço do texto, nunca dela. -->
		<div class="aviso"><AvisoDaGravacao {viva} /></div>

		{#if cobrindo && editor && estado}
			<ObservacaoComandos bind:this={comandos} {editor} {estado} fimDoTopo={fimDoCabecalho} />
		{/if}
	</div>
</div>

{#if editor && estado && rolo && editando && !expandida}
	<ObservacaoBarraFlutuante {editor} {estado} {rolo} />
{/if}

<style>
	.celula {
		position: relative;
		min-width: 0;
		background: var(--ds-color-surface-base);
	}
	.campo {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		padding: 12px 16px 10px;
	}
	.rotulo {
		display: flex;
		flex: none;
		align-items: center;
		gap: 6px;
		height: 16px;
		color: var(--ds-color-text-muted);
		font-size: 11px;
		font-weight: 600;
		letter-spacing: 0.06em;
		line-height: 16px;
		text-transform: uppercase;
	}
	.rotulo :global(svg) {
		color: var(--ds-color-text-brand);
	}
	.expandir,
	.pontos {
		position: absolute;
		right: 10px;
		top: 6px;
		z-index: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 28px;
		height: 28px;
		border-radius: 6px;
		color: var(--ds-color-neutral-600);
	}
	.expandir:hover,
	.pontos:hover {
		background: var(--ds-color-neutral-100);
		color: var(--ds-color-neutral-900);
	}
	.expandir:focus-visible,
	.pontos:focus-visible {
		outline: 2px solid var(--ds-color-primary-500);
		outline-offset: 2px;
	}

	.quadro {
		position: relative;
		display: flex;
		flex: 1;
		min-height: 0;
		margin-top: 4px;
		padding: 3px 2px 3px 7px;
		border: 1px solid transparent;
		border-radius: 8px;
	}
	.quadro.editavel {
		cursor: text;
	}
	.quadro.editavel:not(.editando, .sem):hover {
		background: var(--ds-color-neutral-50);
	}
	.quadro.editando,
	.quadro:has(> .rolo:focus-visible) {
		border-color: #c4d5e7;
		outline: 2px solid var(--ds-color-primary-500);
		outline-offset: -1px;
	}
	.quadro.sem:not(.editando) {
		flex: none;
		height: 28px;
	}
	.quadro.sem.editavel:not(.editando) {
		border: 1px dashed var(--ds-color-neutral-200);
	}
	.quadro.sem.editavel:not(.editando):hover {
		border-color: var(--ds-color-neutral-300);
		background: var(--ds-color-neutral-50);
	}
	.vazio {
		position: absolute;
		left: 7px;
		top: 3px;
		color: #686f76;
		font-size: 14px;
		line-height: 20px;
		pointer-events: none;
	}

	.rolo {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		outline: none;
		scrollbar-width: thin;
	}
	.editando .rolo,
	.cobrindo .rolo {
		overflow-y: auto;
	}
	.rolo.tem-mais {
		--degrade: linear-gradient(
			#000 calc(100% - 52px),
			rgb(0 0 0 / 0.55) calc(100% - 28px),
			transparent
		);
		-webkit-mask-image: var(--degrade);
		mask-image: var(--degrade);
	}
	/* Referência das medidas do editor (colunas); a altura segura o `min-height` do texto. */
	.lugar {
		position: relative;
		height: 100%;
	}
	.lugar[hidden] {
		display: none;
	}
	.rolo :global(.obs-rica) {
		padding-right: 5px;
	}
	.aviso {
		flex: none;
	}
	.aviso > :global(*) {
		margin-top: 6px;
	}

	/* Na coluna estreita, o texto do aviso em cima e as duas escolhas lado a lado embaixo. */
	.celula:not(.cobrindo) .aviso :global(p) {
		flex-basis: 100%;
	}

	/* Expandida: o mesmo campo passa a se medir pelo cartão inteiro. Nada sai do lugar. */
	.celula.cobrindo {
		position: static;
	}
	.cobrindo .campo {
		--obs-fonte: 15px;
		--obs-linha: 24px;
		--obs-titulo: 17px;
		--obs-titulo-linha: 24px;
		/* O canto de dentro do cartão: 16px menos a borda de 1px. */
		--canto: 15px;
		--obs-forca: 100%;
		z-index: 5;
		padding: 14px 0 0;
		border-radius: var(--canto);
		background: var(--ds-color-surface-base);
	}
	/* Atrás do rótulo e dos botões. */
	.faixa {
		position: absolute;
		inset: 0 0 auto;
		z-index: -1;
		height: 44px;
		border-bottom: 1px solid var(--ds-color-border-base);
		border-radius: var(--canto) var(--canto) 0 0;
		background: var(--ds-color-surface-muted);
		opacity: var(--obs-forca);
	}
	.cobrindo .rotulo {
		padding: 0 20px;
	}
	/* Só enquanto anda: depois, o menu de cor pode passar do cartão. */
	.cobrindo .campo:not(.assentada) {
		overflow: clip;
	}
	.cobrindo .campo:not(.assentada) :global(.comandos) {
		flex-wrap: nowrap;
	}
	.cobrindo .expandir {
		right: 14px;
		top: 8px;
	}
	.pontos {
		right: 46px;
		top: 8px;
		opacity: var(--obs-forca);
	}
	.cobrindo :is(.expandir, .pontos):hover {
		background: var(--ds-color-neutral-200);
	}
	.cobrindo .aviso > :global(*) {
		margin: 6px 20px 14px;
	}
	.cobrindo .quadro,
	.cobrindo .quadro.sem:not(.editando) {
		flex: 1;
		height: auto;
		margin-top: 14px;
		padding: 0;
		border: 0 !important;
		outline: none !important;
		background: none !important;
	}
	/* As margens ficam dentro do que rola, para os pontos irem de borda a borda. */
	.cobrindo .rolo {
		padding: 20px 23px 18px 21px;
	}
	/* Quem só lê não tem a barra: o pé do texto é o do cartão. */
	.cobrindo .campo:not(:has(> :global(.comandos))) .rolo {
		border-radius: 0 0 var(--canto) var(--canto);
	}
	/* Uma fileira por linha de texto, no vão entre elas, e rolando com ele. */
	.cobrindo .rolo.com-pontos {
		--ponto: color-mix(
			in srgb,
			var(--ds-color-border-base) calc(var(--obs-forca) * 0.75),
			transparent
		);
		background: radial-gradient(circle, var(--ponto) 1px, transparent 1.4px) 9px 8px / 24px 24px
			local;
	}
	.cobrindo .rolo :global(.obs-rica table) {
		background: var(--ds-color-surface-base);
	}
	/* Linha de texto comprida cansa de ler: para em 860px. A tabela usa a largura toda. */
	.cobrindo .rolo :global(.obs-rica) {
		padding-right: 8px;
	}
	.cobrindo .rolo :global(.obs-rica > :not(.tabela, .colunas)) {
		max-width: 860px;
	}
	.cobrindo .rolo :global(.obs-rica:has(> .colunas)) {
		display: flex;
		flex-direction: column;
		padding-right: 8px;
	}
	.cobrindo .rolo :global(.colunas) {
		display: grid;
		flex: 1;
		grid-template-columns: 1fr 1fr;
	}
	.cobrindo .rolo :global(.coluna) {
		min-width: 0;
		padding-right: 28px;
	}
	.cobrindo .rolo :global(.coluna + .coluna) {
		padding: 0 0 0 28px;
		border-left: 1px solid var(--ds-color-neutral-200);
	}
</style>
