<script lang="ts">
	/**
	 * Junta a prévia, a janela e a passagem entre elas, por cima da página. Fica no fim do `<body>`:
	 * nada da página recorta nem cobre.
	 */
	import { flushSync, onDestroy, untrack } from 'svelte';
	import { redirectToLogin } from '$lib/api/client';
	import type { DocumentosDoProjeto } from '$lib/documentos/documentosDoProjeto.svelte';
	import { Leitor } from '$lib/documentos/leitor/leitor.svelte';
	import type { DocumentoNaTela } from '$lib/documentos/tipos';
	import { cobrirPagina } from '../cobrirPagina';
	import { noCorpo } from '../noCorpo';
	import type { Acoes, Pergunta } from './acoes';
	import './base.css';
	import Confirma from './Confirma.svelte';
	import { focarSemRolar } from './focarSemRolar';
	import Janela from './Janela.svelte';
	import { Movimento, calmo } from './movimento';
	import { combina } from './nomes';
	import { ABRIR_MS, FECHAR_MS, passar } from './passagem';
	import Previa from './Previa.svelte';
	import { Recados } from './recados.svelte';

	interface Props {
		documentos: DocumentosDoProjeto;
		podeEditar: boolean;
		botao: HTMLElement;
		trazendo: boolean;
		/** Abre a escolha de arquivo. */
		onAdicionar: () => void;
		/** A prévia abriu ou fechou. */
		onExpandir: (sim: boolean) => void;
	}

	let { documentos, podeEditar, botao, trazendo, onAdicionar, onExpandir }: Props = $props();

	/** Passar o mouse já começa a abrir o documento, se ele não for pesado de baixar à toa. */
	const PREPARAR_ATE = 3 * 1024 * 1024;
	const ESPERA_DO_PREPARO_MS = 120;

	type Origem = 'previa' | HTMLElement;

	let modo = $state<'fechado' | 'previa' | 'janela'>('fechado');
	let origem: Origem = 'previa';
	/** Quem tinha o foco quando a janela abriu: a citação dentro do editor não o recebe de volta. */
	let focoAntes: Element | null = null;
	let busca = $state('');
	/** O último documento lido: a prévia o oferece de novo em "Expandir". */
	let ultimo: number | null = null;
	let abertoId = $state<number | null>(null);
	let indo = $state(false);
	/** O documento só troca de lugar com a espera depois que a janela para. */
	let soltarLeitor = (): void => undefined;

	let tela = $state<HTMLElement | null>(null);
	let veu = $state<HTMLElement | null>(null);
	let casca = $state<HTMLElement | null>(null);
	let previa = $state<ReturnType<typeof Previa> | null>(null);
	let janela = $state<ReturnType<typeof Janela> | null>(null);
	let confirma = $state<ReturnType<typeof Confirma> | null>(null);
	let pergunta = $state.raw<Pergunta | null>(null);
	let mov: Movimento | null = null;

	$effect(() => {
		if (tela && casca) mov = new Movimento(tela, casca);
	});

	const leitor = new Leitor({
		aoAbrir: (d) => void documentos.porMiniaturaQueFalta(d),
		aoSumir: (d) => (sumidos = [...sumidos, d.id]),
		// Só quem pediu para ler vai ao login; passar o mouse numa miniatura não tira ninguém da tela.
		aoVencerSessao: () => modo === 'janela' && redirectToLogin()
	});

	/** Os que o servidor não entregou: continuam à vista até a leitura passar a outro. */
	let sumidos: number[] = [];
	const lista = $derived(documentos.lista);
	const prontos = $derived(lista.filter((d) => !d.enviando && !d.falha));
	const visiveis = $derived(busca.trim() ? lista.filter((d) => combina(d, busca)) : lista);
	const aberto = $derived(lista.find((d) => d.id === abertoId) ?? null);
	const doc = (id: number | null | undefined): DocumentoNaTela | undefined =>
		prontos.find((d) => d.id === id);

	const acoes: Acoes = {
		abrir: (id) => (modo === 'janela' ? ler(id) : abrirJanela(id, 'previa')),
		expandir: () => abrirJanela(paraAbrir(), 'previa'),
		fechar: () => fecharJanela(),
		buscar: (texto) => (busca = texto),
		adicionar: () => onAdicionar(),
		excluir: perguntarSeExclui,
		tentar: (id) => void documentos.tentarDeNovo(id),
		descartar: (id) => documentos.descartar(id),
		desfazer: () => void desfazer()
	};

	export const estaAberta = (): boolean => modo !== 'fechado';
	/** O documento que a janela mostra; `null` com ela fechada. */
	export const naJanela = (): number | null => (modo === 'janela' ? abertoId : null);
	export function fecharTudo(): void {
		if (modo === 'janela') fecharJanela();
		else fecharPrevia(false);
	}
	export const contem = (no: Element): boolean => !!tela?.contains(no);

	// --- Prévia -------------------------------------------------------------------------

	const paraAbrir = (): number | null => doc(ultimo)?.id ?? prontos[0]?.id ?? null;

	export function abrirPrevia({ focar = true } = {}): void {
		if (modo !== 'fechado') return;
		mov?.terminar(); // a janela ainda pode estar saindo
		modo = 'previa';
		flushSync();
		previa?.mostrar();
		if (focar) previa?.focar();
	}

	export function alternarPrevia(): void {
		if (modo === 'previa') fecharPrevia();
		else abrirPrevia();
	}

	/** `devolverFoco` falso quando a pessoa clicou em outro lugar da página. */
	export function fecharPrevia(devolverFoco = true): void {
		if (modo !== 'previa') return;
		mov?.terminar();
		previa?.esconder();
		modo = 'fechado';
		busca = '';
		ler(null);
		if (devolverFoco) botao.focus({ preventScroll: true });
	}

	/** Deixa o documento pronto na janela ainda escondida: a expansão começa sem engasgo. */
	let relogioDoPreparo: ReturnType<typeof setTimeout> | undefined;
	function preparar(evento: Event): void {
		clearTimeout(relogioDoPreparo);
		const id = Number((evento.target as Element).closest<HTMLElement>('li')?.dataset.documento);
		if (modo !== 'previa' || !id) return;
		relogioDoPreparo = setTimeout(() => {
			const alvo = doc(id);
			if (modo !== 'previa' || mov?.andando || !alvo || alvo.tamanho > PREPARAR_ATE) return;
			janela?.posicionar(alturaDoTopo());
			ler(id);
		}, ESPERA_DO_PREPARO_MS);
	}

	// --- Janela -------------------------------------------------------------------------

	const alturaDoTopo = (): number =>
		Math.round(document.querySelector('header.sticky')?.getBoundingClientRect().height ?? 48);

	function ler(id: number | null): void {
		const alvo = doc(id) ?? null;
		const anterior = abertoId;
		abertoId = alvo?.id ?? null;
		leitor.abre(alvo);
		if (alvo) janela?.mostrarLinha(alvo.id);
		if (anterior !== abertoId) esquecerSumidos();
	}

	function esquecerSumidos(): void {
		const somem = sumidos.filter((id) => id !== abertoId);
		sumidos = sumidos.filter((id) => id === abertoId);
		if (somem.length > 0) void documentos.conferir(somem);
	}

	function caixaDe(de: Origem): DOMRect {
		const no = de === 'previa' ? previa?.elemento() : de;
		return (no?.isConnected ? no : botao).getBoundingClientRect();
	}

	/** Devolve a página ao Tab e ao leitor de tela. */
	let descobrir = (): void => undefined;

	/** Abre a janela no documento; `de` é a prévia ou o elemento em que a pessoa clicou. */
	export function abrirJanela(id: number | null, de: Origem): void {
		if (!mov || modo === 'janela') return;
		mov.terminar();
		clearTimeout(relogioDoPreparo);
		const alvo = doc(id);
		const daPrevia = de === 'previa';
		if (!daPrevia) previa?.esconder(false);
		const papel = (daPrevia && alvo && previa?.papelDe(alvo.id)) || null;
		origem = de;
		modo = 'janela';
		janela?.posicionar(alturaDoTopo());
		flushSync();
		ler(alvo?.id ?? null);
		flushSync();
		focoAntes = document.activeElement;
		descobrir();
		descobrir = cobrirPagina(tela);
		janela?.focar();
		const fim = (): void => {
			previa?.viajar(undefined);
			previa?.esconder(false);
			indo = false;
			soltarLeitor();
		};
		if (calmo()) return fim();
		soltarLeitor = leitor.segurar();
		indo = true;
		animarJanela(true, alvo ?? null, papel);
		mov.comecar(ABRIR_MS, fim);
	}

	/** Fecha tudo, também quando a janela veio da prévia: quem lê na maior não quer a menor depois. */
	function fecharJanela(): void {
		if (!mov || modo !== 'janela') return;
		confirma?.fechar(false);
		ultimo = aberto?.id ?? null;
		modo = 'fechado';
		const fim = (): void => {
			indo = false;
			soltarLeitor();
			descobrir();
			previa?.viajar(undefined);
			previa?.esconder(false);
			busca = '';
			ler(null);
			devolverFoco();
		};
		const daPrevia = origem === 'previa';
		if (mov.andando && !daPrevia) return mov.inverter(fim);
		indo = true;
		flushSync();
		if (calmo()) return fim();
		if (daPrevia) return mov.sumir(janela?.elemento() ?? null, fim);
		animarJanela(false, aberto, null);
		mov.comecar(FECHAR_MS, fim);
	}

	function devolverFoco(): void {
		if (origem === 'previa') return botao.focus({ preventScroll: true });
		const citacao = origem;
		const editor = citacao.closest<HTMLElement>('[contenteditable="true"]');
		for (const alvo of [citacao, focoAntes, editor, botao]) {
			if (!(alvo instanceof HTMLElement) || alvo === document.body || !alvo.isConnected) continue;
			focarSemRolar(alvo);
			if (document.activeElement === alvo) return;
		}
	}

	/** A janela cresce da prévia (ou da citação) até o lugar dela, ou volta para a citação. */
	function animarJanela(abrindo: boolean, alvo: DocumentoNaTela | null, papel: DOMRect | null): void {
		const no = janela?.elemento();
		if (!mov || !no || !janela) return;
		const daPrevia = origem === 'previa';
		if (daPrevia) previa?.viajar(alvo?.id ?? null);
		passar({
			mov,
			leitor,
			abrindo,
			documento: alvo,
			papel,
			menor: caixaDe(origem),
			previa: daPrevia ? (previa?.elemento() ?? null) : null,
			janela: no,
			partes: janela.partes(),
			veu,
			casca,
			...janela.palcoEMesa()
		});
	}

	// --- Excluir ------------------------------------------------------------------------

	function perguntarSeExclui(id: number): void {
		const alvo = doc(id);
		if (!alvo?.pode_excluir || mov?.andando) return;
		const naJanela = modo === 'janela';
		if (!naJanela) previa?.mostrarItem(id);
		void confirma?.perguntar({
			id,
			nome: alvo.nome,
			lixeira: () => (naJanela ? janela?.lixeira() : previa?.lixeira(id)) ?? null,
			arquivo: naJanela ? null : () => previa?.item(id) ?? null,
			sim: () => excluir(alvo)
		});
	}

	function excluir(alvo: DocumentoNaTela): void {
		const fila = visiveis.filter((d) => !d.enviando && !d.falha);
		const i = fila.findIndex((d) => d.id === alvo.id);
		const proximo = fila[i + 1] ?? fila[i - 1] ?? prontos.find((d) => d.id !== alvo.id) ?? null;
		const eraAberto = abertoId === alvo.id;
		void documentos.excluir(alvo);
		flushSync();
		if (modo === 'janela') {
			if (eraAberto) ler(proximo?.id ?? null);
			// Sem mais nenhum, ela fica aberta: é nela que está o "Desfazer".
			return janela?.focar();
		}
		if (eraAberto) ler(null);
		previa?.focar(proximo?.id);
	}

	/** Recados da prévia e da janela; quem envia e exclui escreve por aqui. */
	export const recados = new Recados();

	async function desfazer(): Promise<void> {
		const primeiro = await recados.desfazer();
		if (primeiro === null || !doc(primeiro)) return;
		flushSync();
		if (modo === 'janela') return ler(primeiro);
		if (modo !== 'previa') return;
		previa?.mostrarItem(primeiro);
		previa?.focar(primeiro);
	}

	// --- Lista que muda com a camada aberta ---------------------------------------------------

	/** Chamado depois de escolher ou soltar arquivos: os novos entram no alto. */
	export function mostrarEnviados(): void {
		busca = '';
		previa?.irParaOAlto();
		janela?.irParaOAlto();
	}

	// Com a janela aberta sem documento, ou no que sumiu da lista, abre o primeiro que houver.
	$effect(() => {
		const falta = modo === 'janela' && !aberto;
		const primeiro = prontos[0]?.id;
		if (falta && primeiro !== undefined && !indo) untrack(() => ler(primeiro));
	});

	// --- Eventos da página --------------------------------------------------------------------

	function clicarFora(evento: PointerEvent): void {
		const alvo = evento.target as Node;
		if (modo !== 'previa' || mov?.andando || tela?.contains(alvo) || botao.contains(alvo)) return;
		fecharPrevia(false);
	}

	const escrevendo = (alvo: EventTarget | null): boolean =>
		alvo instanceof HTMLElement && (alvo.matches('input, textarea') || alvo.isContentEditable);

	function teclar(evento: KeyboardEvent): void {
		if (modo === 'fechado' || evento.defaultPrevented) return;
		const comando = evento.metaKey || evento.ctrlKey;
		if (comando && evento.key === 'z' && recados.podeDesfazer && !escrevendo(evento.target)) {
			evento.preventDefault();
			return void desfazer();
		}
		if (evento.key === 'Escape') return sair(evento);
		if (modo === 'janela') teclarNaJanela(evento);
	}

	function sair(evento: KeyboardEvent): void {
		evento.preventDefault();
		if (busca && tela?.contains(evento.target as Node) && escrevendo(evento.target)) busca = '';
		else if (modo === 'janela') fecharJanela();
		else fecharPrevia();
	}

	function teclarNaJanela(evento: KeyboardEvent): void {
		if (evento.key === 'ArrowDown' || evento.key === 'ArrowUp') {
			evento.preventDefault();
			return janela?.andar(evento.key === 'ArrowDown' ? 1 : -1);
		}
		if (evento.key === 'Tab') return janela?.prenderFoco(evento);
		if (escrevendo(evento.target)) return;
		if (evento.key === 'Delete' || evento.key === 'Backspace') {
			evento.preventDefault();
			return void (abertoId !== null && perguntarSeExclui(abertoId));
		}
		if (evento.key === ' ' && (evento.target as Element).matches('button, a')) return;
		if (leitor.tecla(evento)) evento.preventDefault();
	}

	function aoRolarPagina(evento: Event): void {
		if (modo === 'previa' && !tela?.contains(evento.target as Node)) previa?.posicionar();
		confirma?.posicionar();
	}

	function aoMudarTamanho(): void {
		mov?.terminar();
		if (modo === 'previa') previa?.posicionar();
		janela?.posicionar(alturaDoTopo());
		confirma?.posicionar();
	}

	$effect(() => {
		void visiveis;
		untrack(() => confirma?.posicionar());
	});

	onDestroy(() => {
		recados.apagar();
		clearTimeout(relogioDoPreparo);
		mov?.terminar();
		descobrir();
	});
</script>

<svelte:window onresize={aoMudarTamanho} onpointerdowncapture={clicarFora} />
<svelte:document onkeydown={teclar} onscrollcapture={aoRolarPagina} />

<!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events, a11y_mouse_events_have_key_events -->
<div
	bind:this={tela}
	class="camada-documentos"
	use:noCorpo
	onpointerover={preparar}
	onfocusin={preparar}
>
	<Previa
		bind:this={previa}
		documentos={lista}
		{visiveis}
		{busca}
		{podeEditar}
		{botao}
		{acoes}
		recado={recados.atual}
		perguntando={modo === 'previa' ? (pergunta?.id ?? null) : null}
		trazendo={trazendo && modo === 'previa'}
		{onExpandir}
		onSegurarRecado={(sim) => recados.segurar(sim)}
	/>
	<div
		bind:this={veu}
		class="veu"
		class:aberto={modo === 'janela' || indo}
		onclick={() => fecharJanela()}
	></div>
	<div bind:this={casca} class="casca" aria-hidden="true"></div>
	<Janela
		bind:this={janela}
		{visiveis}
		{busca}
		{podeEditar}
		{leitor}
		{aberto}
		aberta={modo === 'janela' || indo}
		{acoes}
		recado={recados.atual}
		perguntando={modo === 'janela' && pergunta !== null}
		trazendo={trazendo && modo === 'janela'}
		onSegurarRecado={(sim) => recados.segurar(sim)}
	/>
	<Confirma bind:this={confirma} bind:pergunta />
</div>

<style>
	.camada-documentos {
		position: fixed;
		inset: 0;
		z-index: var(--ds-z-modal, 1050);
		overflow: clip;
		pointer-events: none;
	}
	.veu {
		position: absolute;
		inset: 0;
		z-index: 8;
		background: rgb(6 7 10 / 0.42);
		visibility: hidden;
	}
	.veu.aberto {
		visibility: visible;
		pointer-events: auto;
	}
	.casca {
		position: absolute;
		z-index: 9;
		display: none;
		border-radius: 12px;
		background: var(--papel);
	}
	.camada-documentos :global(.voo) {
		position: absolute;
		left: 0;
		top: 0;
		z-index: 13;
		max-width: none;
		transform-origin: 0 0;
		box-shadow:
			0 0 0 1px rgb(28 30 33 / 0.1),
			0 1px 3px rgb(28 30 33 / 0.12);
		will-change: transform;
	}
</style>
