<script lang="ts">
	/**
	 * Os documentos do projeto no computador: o botão com a quantidade, a escolha de arquivo e o que
	 * é arrastado para a página. A prévia e a janela (`documentos/Camada.svelte`) só são baixadas
	 * quando a pessoa chega perto do botão.
	 */
	import { tick, untrack } from 'svelte';
	import AppIcon from '$lib/components/AppIcon.svelte';
	import { DocumentosDoProjeto } from '$lib/documentos/documentosDoProjeto.svelte';
	import type { DocumentoDoProjeto, DocumentoNaTela } from '$lib/documentos/tipos';
	import { flash } from '$lib/stores/flash';
	import type { ProjectDetailData } from '$lib/types/projectDetail';
	import { ACEITA_NO_ANEXO } from '$lib/utils/tarefaMobile';
	import type Camada from './documentos/Camada.svelte';
	import { temJanelaAberta } from './janelas';
	import MiniaturaDaCitacao from './MiniaturaDaCitacao.svelte';

	interface Props {
		dados: ProjectDetailData;
		podeEditar: boolean;
		onMudou: (lista: DocumentoDoProjeto[]) => void;
	}

	let { dados, podeEditar, onMudou }: Props = $props();

	let botao = $state<HTMLButtonElement | null>(null);
	let campo = $state<HTMLInputElement | null>(null);
	let expandida = $state(false);
	let ModuloDaCamada = $state.raw<typeof Camada | null>(null);
	let camada = $state<ReturnType<typeof Camada> | null>(null);

	// Lidos uma vez: um envio pode terminar depois de a pessoa já ter ido para outro projeto.
	const documentos = untrack(
		() =>
			new DocumentosDoProjeto({
				projetoId: dados.project.id,
				aoMudar: onMudou,
				guardarFalhas: true,
				aoFalhar: anotarFalha,
				gerarMiniatura: async (origem) =>
					(await import('$lib/documentos/miniatura')).gerarMiniatura(origem),
				avisar: (texto) => (camada?.estaAberta() ? camada.recados.avisar(texto) : flash.warning(texto)),
				aoExcluir: (documento, desfazer) => camada?.recados.foiExcluido(documento, desfazer)
			})
	);
	untrack(() => documentos.receber(dados.documentos ?? []));
	$effect(() => documentos.receber(dados.documentos ?? []));

	const lista = $derived(documentos.lista);
	const quantos = $derived(lista.filter((d) => !d.enviando && !d.falha).length);
	/** Quem só lê não tem o que fazer com nenhum documento: o botão nem aparece. */
	const comBotao = $derived(podeEditar || lista.length > 0);

	let carregando: Promise<void> | null = null;
	/** Baixa a camada uma vez. Se falhar (rede), a próxima chamada tenta de novo. */
	function carregar(): Promise<void> {
		carregando ??= import('./documentos/Camada.svelte')
			.then(async (modulo) => {
				ModuloDaCamada = modulo.default;
				await tick();
			})
			.catch((erro: unknown) => {
				carregando = null;
				throw erro;
			});
		return carregando;
	}
	const adiantar = (): void => void carregar().catch(() => undefined);

	async function comCamada(usar: (aberta: ReturnType<typeof Camada>) => void): Promise<void> {
		try {
			await carregar();
			if (camada) usar(camada);
		} catch {
			flash.warning('Não foi possível abrir os documentos. Tente de novo.');
		}
	}

	/** Abre o documento citado na Observação, a partir da citação. */
	export function abrir(id: number): void {
		const citacoes = document.querySelectorAll<HTMLElement>(`.mencao[data-tipo="documento"][data-id="${id}"]`);
		const clicada = [...citacoes].find((no) => no.matches(':hover, :focus')) ?? citacoes[0] ?? botao;
		if (clicada) void comCamada((c) => c.abrirJanela(id, clicada));
	}

	/** O documento da janela aberta; a prévia não conta. */
	export const aberto = (): number | null => camada?.naJanela() ?? null;
	export const fechar = (): void => camada?.fecharTudo();

	function enviar(arquivos: Iterable<File>): void {
		const novos = [...arquivos];
		if (novos.length === 0) return;
		void documentos.enviar(novos);
		camada?.mostrarEnviados();
	}

	/** Falhas que ainda não foram ditas; as antigas continuam na lista, mas não contam de novo. */
	let porAvisar: DocumentoNaTela[] = [];
	let relogioDoAviso: ReturnType<typeof setTimeout> | undefined;
	const JUNTAR_FALHAS_MS = 400;

	function anotarFalha(documento: DocumentoNaTela): void {
		porAvisar.push(documento);
		clearTimeout(relogioDoAviso);
		relogioDoAviso = setTimeout(avisarFalhas, JUNTAR_FALHAS_MS);
	}

	/** Com a prévia e a janela fechadas, a falha só é vista se for dita. */
	function avisarFalhas(): void {
		const falhas = porAvisar;
		porAvisar = [];
		if (falhas.length === 0 || camada?.estaAberta()) return;
		const [primeira] = falhas;
		flash.warning(
			falhas.length > 1
				? `${falhas.length} documentos não foram enviados.`
				: `${primeira.nome}: ${primeira.falha?.detalhe}`
		);
	}

	function escolher(evento: Event & { currentTarget: HTMLInputElement }): void {
		const { currentTarget } = evento;
		enviar([...(currentTarget.files ?? [])]);
		currentTarget.value = ''; // o mesmo arquivo pode ser escolhido de novo
	}

	// --- Arrastar para a página -----------------------------------------------------

	let trazendo = $state(false);
	/** A prévia abriu por causa do arquivo: se ele for embora, ela fecha. */
	let abertaPeloArquivo = false;

	const aceita = (evento: DragEvent): boolean =>
		podeEditar &&
		!!evento.dataTransfer?.types.includes('Files') &&
		!temJanelaAberta((janela) => !!camada?.contem(janela));

	function arrastar(evento: DragEvent): void {
		if (evento.defaultPrevented || !aceita(evento)) return;
		evento.preventDefault();
		if (trazendo) return;
		trazendo = true;
		void comCamada((c) => {
			if (!trazendo || c.estaAberta()) return;
			abertaPeloArquivo = true;
			c.abrirPrevia({ focar: false });
		});
	}

	function sair(evento: DragEvent): void {
		if (evento.relatedTarget) return; // saiu de um elemento, não da janela do navegador
		trazendo = false;
		if (abertaPeloArquivo) camada?.fecharPrevia(false);
		abertaPeloArquivo = false;
	}

	function soltar(evento: DragEvent): void {
		trazendo = abertaPeloArquivo = false;
		if (evento.defaultPrevented || !aceita(evento)) return;
		evento.preventDefault();
		enviar([...(evento.dataTransfer?.files ?? [])]);
	}
</script>

<svelte:window ondragover={arrastar} ondragleave={sair} ondrop={soltar} />

{#if comBotao}
	<button
		bind:this={botao}
		type="button"
		class="documentos"
		data-ref="projeto.documentos"
		class:apagado={quantos === 0}
		aria-haspopup="dialog"
		aria-expanded={expandida}
		aria-label={quantos > 0 ? `Documentos, ${quantos}` : 'Documentos, nenhum'}
		onpointerenter={adiantar}
		onfocus={adiantar}
		onclick={() => void comCamada((c) => c.alternarPrevia())}
	>
		<AppIcon id="anexo" size={14} />
		Documentos
		{#if quantos > 0}<b>{quantos}</b>{/if}
	</button>
	<input
		bind:this={campo}
		class="hidden"
		type="file"
		multiple
		accept={ACEITA_NO_ANEXO}
		aria-label="Adicionar documento"
		onchange={escolher}
	/>
{/if}

<MiniaturaDaCitacao documentos={lista} />

{#if ModuloDaCamada && botao}
	<ModuloDaCamada
		bind:this={camada}
		{documentos}
		{podeEditar}
		{botao}
		{trazendo}
		onAdicionar={() => campo?.click()}
		onExpandir={(sim) => (expandida = sim)}
	/>
{/if}

<style>
	/* Mesma caixa dos botões vizinhos ("Projetos Relacionados"). */
	.documentos {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 38px;
		padding: 0 12px;
		border: 1px solid var(--ds-color-border-base);
		border-radius: 6px;
		background: var(--ds-color-surface-base);
		color: var(--ds-color-text-primary);
		font-size: 14px;
		font-weight: 500;
		white-space: nowrap;
		transition:
			background 0.12s,
			border-color 0.12s;
	}
	.documentos:not([aria-expanded='true']):hover {
		background: var(--ds-color-neutral-50);
	}
	.documentos.apagado {
		border-color: var(--ds-color-neutral-100);
		background: transparent;
		color: #686f76;
	}
	.documentos.apagado:not([aria-expanded='true']):hover {
		border-color: var(--ds-color-neutral-200);
		background: var(--ds-color-surface-base);
		color: var(--ds-color-text-primary);
	}
	.documentos[aria-expanded='true'] {
		border-color: var(--ds-color-neutral-300);
		background: var(--ds-color-neutral-100);
		color: var(--ds-color-text-primary);
	}
	.documentos:focus-visible {
		outline: 2px solid var(--ds-color-primary-500);
		outline-offset: 2px;
	}
	b {
		min-width: 20px;
		margin-left: 2px;
		padding: 1px 6px;
		border-radius: 6px;
		background: var(--ds-color-neutral-100);
		color: var(--ds-color-primary-600);
		font-size: 12px;
		font-weight: 700;
		text-align: center;
		font-variant-numeric: tabular-nums;
	}
	.documentos[aria-expanded='true'] b {
		background: var(--ds-color-surface-base);
	}
	@media (prefers-reduced-motion: reduce) {
		.documentos {
			transition: none;
		}
	}
</style>
