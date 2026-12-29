<script lang="ts">
	/**
	 * Os documentos do projeto no computador: uma prateleira que rola para o lado, com enviar por
	 * botão ou arrastando para a página. A altura vem da coluna de Links, nunca da quantidade.
	 */
	import { tick, untrack } from 'svelte';
	import { urlDeBaixar } from '$lib/api/projetoConteudo';
	import AppIcon from '$lib/components/AppIcon.svelte';
	import ArteDoDocumento from '$lib/documentos/ArteDoDocumento.svelte';
	import { NOME_DO_TIPO, nomeEmDuasLinhas, tipoDe } from '$lib/documentos/arquivos';
	import { DocumentosDoProjeto } from '$lib/documentos/documentosDoProjeto.svelte';
	import type { DocumentoDoProjeto } from '$lib/documentos/tipos';
	import { TRACOS, iconeDeTraco } from '$lib/observacao/comandos';
	import type { ProjectDetailData } from '$lib/types/projectDetail';
	import { ACEITA_NO_ANEXO } from '$lib/utils/tarefaMobile';
	import DocumentoDialogo from './DocumentoDialogo.svelte';
	import { temJanelaAberta } from './janelas';
	import RecadoDesfazer from './RecadoDesfazer.svelte';

	interface Props {
		dados: ProjectDetailData;
		podeEditar: boolean;
		onMudou: (lista: DocumentoDoProjeto[]) => void;
	}

	let { dados, podeEditar, onMudou }: Props = $props();

	let recado = $state<ReturnType<typeof RecadoDesfazer> | null>(null);

	// Lidos uma vez: um envio pode terminar depois de a pessoa já ter ido para outro projeto.
	const documentos = untrack(
		() =>
			new DocumentosDoProjeto({
				projetoId: dados.project.id,
				avisar: (texto, desfazer) => recado?.mostrar(texto, desfazer),
				aoMudar: onMudou
			})
	);
	untrack(() => documentos.receber(dados.documentos ?? []));
	$effect(() => documentos.receber(dados.documentos ?? []));

	const lista = $derived(documentos.lista);

	let abertoId = $state<number | null>(null);
	const aberto = $derived(lista.find((d) => d.id === abertoId) ?? null);
	let prateleira = $state<HTMLElement | null>(null);
	let trazendo = $state(false);
	let haAntes = $state(false);
	let haDepois = $state(false);

	/** Abre o documento; a menção na Observação chama por aqui. */
	export function abrir(id: number): void {
		abertoId = id;
	}

	async function fechar(): Promise<void> {
		const id = abertoId;
		abertoId = null;
		await tick();
		document.getElementById(`documento-${id}`)?.focus({ preventScroll: true });
	}

	async function enviar(arquivos: Iterable<File>): Promise<void> {
		const envio = documentos.enviar(arquivos);
		await tick();
		if (prateleira) prateleira.scrollLeft = 0;
		await envio;
	}

	function escolher(evento: Event & { currentTarget: HTMLInputElement }): void {
		const campo = evento.currentTarget;
		void enviar([...(campo.files ?? [])]);
		campo.value = ''; // o mesmo arquivo pode ser escolhido de novo
	}

	// --- Setas --------------------------------------------------------------------

	function medirSetas(): void {
		if (!prateleira) return void (haAntes = haDepois = false);
		const { scrollLeft, scrollWidth, clientWidth } = prateleira;
		haAntes = scrollLeft >= 4;
		haDepois = scrollLeft <= scrollWidth - clientWidth - 4;
	}

	$effect(() => {
		void lista;
		void tick().then(medirSetas);
	});

	$effect(() => {
		if (!prateleira) return;
		const tamanho = new ResizeObserver(medirSetas);
		tamanho.observe(prateleira);
		return () => tamanho.disconnect();
	});

	function rolar(quanto: number): void {
		if (prateleira) prateleira.scrollLeft += quanto;
	}

	// --- Arrastar para a página -----------------------------------------------------

	const aceita = (evento: DragEvent): boolean =>
		podeEditar && !!evento.dataTransfer?.types.includes('Files') && !temJanelaAberta();

	function arrastar(evento: DragEvent): void {
		if (evento.defaultPrevented || !aceita(evento)) return;
		evento.preventDefault();
		trazendo = true;
	}

	function sair(evento: DragEvent): void {
		if (!evento.relatedTarget) trazendo = false; // saiu da janela, não de um elemento
	}

	function soltar(evento: DragEvent): void {
		trazendo = false;
		if (evento.defaultPrevented || !aceita(evento)) return;
		evento.preventDefault();
		void enviar([...(evento.dataTransfer?.files ?? [])]);
	}
</script>

<svelte:window ondragover={arrastar} ondragleave={sair} ondrop={soltar} />

{#snippet campoDeArquivo(rotulo?: string)}
	<input type="file" multiple accept={ACEITA_NO_ANEXO} aria-label={rotulo} onchange={escolher} />
{/snippet}

{#snippet seta(rotulo: string, traco: string, quanto: number)}
	<button
		type="button"
		class="seta"
		class:antes={quanto < 0}
		aria-label={rotulo}
		onclick={() => rolar(quanto)}
	>
		<svg
			width="14"
			height="14"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="3"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"><path d={traco} /></svg
		>
	</button>
{/snippet}

<section class="celula" class:trazendo aria-labelledby="project-documentos-rotulo">
	<div class="campo">
		<div class="rotulo" id="project-documentos-rotulo">
			<AppIcon id="anexo" size={13} />Documentos
			{#if lista.length > 0}<em>{lista.length}</em>{/if}
		</div>
		{#if podeEditar && lista.length > 0}
			<label class="adicionar">
				<AppIcon id="criacao" size={13} /><span>Adicionar</span>{@render campoDeArquivo('Adicionar documento')}
			</label>
		{/if}

		{#if lista.length > 0}
			<div class="faixa">
				<ul bind:this={prateleira} onscroll={medirSetas}>
					{#each lista as d (d.id)}
						<li class="doc" class:novo={d.novo} class:enviando={d.enviando} aria-busy={d.enviando}>
							<button
								type="button"
								class="abre"
								id="documento-{d.id}"
								title={d.nome}
								aria-label="{d.enviando ? 'Enviando' : 'Abrir'} {d.nome}, {NOME_DO_TIPO[tipoDe(d.nome)]}"
								disabled={d.enviando}
								onclick={() => abrir(d.id)}
							>
								<ArteDoDocumento documento={d} />
								<span class="nome">
									{#each nomeEmDuasLinhas(d.nome) as linha}<span>{linha}</span>{/each}
								</span>
							</button>
							{#if !d.enviando}
								<div class="acoes">
									<a href={urlDeBaixar(d)} download={d.nome} title="Baixar" aria-label="Baixar {d.nome}">
										{@html iconeDeTraco(TRACOS.baixar, 14)}
									</a>
									{#if d.pode_excluir}
										<button
											type="button"
											title="Excluir"
											aria-label="Excluir {d.nome}"
											onclick={() => void documentos.excluir(d)}
										>
											{@html iconeDeTraco(TRACOS.lixo, 14)}
										</button>
									{/if}
								</div>
							{/if}
						</li>
					{/each}
				</ul>
				{#if haAntes}{@render seta('Documentos anteriores', 'M15 5l-7 7 7 7', -276)}{/if}
				{#if haDepois}{@render seta('Próximos documentos', 'M9 5l7 7-7 7', 276)}{/if}
			</div>
		{:else if podeEditar}
			<div class="faixa">
				<label class="solte">+&nbsp; Adicionar documento{@render campoDeArquivo()}</label>
			</div>
		{:else}
			<p class="vazio">Nenhum documento enviado.</p>
		{/if}
	</div>
</section>

{#if aberto}
	<DocumentoDialogo
		documento={aberto}
		onFechar={() => void fechar()}
		onExcluir={(d) => void documentos.excluir(d)}
	/>
{/if}

<RecadoDesfazer bind:this={recado} />

<style>
	.celula {
		container-type: inline-size;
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
	.rotulo :global(svg),
	.rotulo em {
		color: var(--ds-color-text-brand);
	}
	.rotulo em {
		margin-left: 2px;
		font-size: 12px;
		font-style: normal;
		letter-spacing: 0;
	}
	.adicionar {
		position: absolute;
		right: 10px;
		top: 7px;
		display: flex;
		align-items: center;
		gap: 5px;
		height: 26px;
		padding: 0 8px;
		border-radius: 6px;
		color: var(--ds-color-text-brand);
		font-size: 13px;
		font-weight: 600;
		cursor: pointer;
	}
	/* Coluna estreita: só o "+", senão o botão cobre o título e o número. */
	@container (max-width: 270px) {
		.adicionar span {
			display: none;
		}
	}
	.adicionar:hover {
		background: var(--ds-color-primary-50);
	}
	input[type='file'] {
		position: absolute;
		width: 1px;
		height: 1px;
		opacity: 0;
	}
	label:has(input:focus-visible) {
		outline: 2px solid var(--ds-color-primary-500);
		outline-offset: 2px;
	}

	.faixa {
		position: relative;
		flex: 1;
		min-height: 0;
		margin: 5px -8px 0;
	}
	ul {
		display: flex;
		gap: 4px;
		height: 100%;
		padding: 0 4px;
		overflow: auto hidden;
		list-style: none;
		scroll-behavior: smooth;
		scrollbar-width: none;
	}
	ul::-webkit-scrollbar {
		display: none;
	}
	.doc {
		position: relative;
		flex: none;
		width: 88px;
	}
	.doc.novo {
		animation: pousa 0.28s cubic-bezier(0.3, 1.4, 0.5, 1);
	}
	@keyframes pousa {
		from {
			opacity: 0;
			transform: translateY(-10px) scale(0.92);
		}
	}
	.doc.enviando .abre {
		opacity: 0.5;
		cursor: progress;
	}
	/* Coluna, e não bloco: o botão centraria o conteúdo na altura, e a seta ficaria fora do desenho. */
	.abre {
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 100%;
		height: 100%;
		padding: 3px 4px 0;
		border-radius: 8px;
		text-align: center;
	}
	.doc:not(.enviando) .abre:hover,
	.doc:focus-within .abre {
		background: var(--ds-color-neutral-50);
	}
	.abre :global(.arte-do-documento) {
		transition: transform 0.16s;
	}
	.doc:not(.enviando):hover :global(.arte-do-documento) {
		transform: translateY(-2px);
	}
	.nome {
		flex: none;
		width: 100%;
		height: 30px;
		margin-top: 4px;
		overflow: hidden;
		color: var(--ds-color-text-primary);
		font-size: 11.5px;
		line-height: 15px;
		white-space: nowrap;
	}
	.nome > span {
		display: block;
	}
	.acoes {
		position: absolute;
		right: 2px;
		top: 2px;
		display: flex;
		flex-direction: column;
		border: 1px solid var(--ds-color-neutral-200);
		border-radius: 7px;
		background: var(--ds-color-surface-base);
		box-shadow: 0 2px 6px rgb(28 30 33 / 0.14);
		opacity: 0;
		transition: opacity 0.12s;
	}
	.doc:hover .acoes,
	.doc:focus-within .acoes {
		opacity: 1;
	}
	.acoes > * {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 26px;
		height: 26px;
		border-radius: 6px;
		color: var(--ds-color-neutral-600);
	}
	.acoes > :hover {
		background: var(--ds-color-neutral-100);
		color: var(--ds-color-neutral-900);
	}
	.abre:focus-visible,
	.acoes > :focus-visible {
		outline: 2px solid var(--ds-color-primary-500);
		outline-offset: -2px;
	}

	.solte {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		height: calc(100% - 4px);
		margin: 1px 8px 0;
		border: 1px dashed var(--ds-color-neutral-300);
		border-radius: 8px;
		color: var(--ds-color-text-brand);
		font-size: 14px;
		font-weight: 600;
		cursor: pointer;
	}
	.solte:hover {
		background: var(--ds-color-neutral-50);
	}
	.vazio {
		margin: 4px 0 0;
		padding: 4px 8px;
		color: #686f76;
		font-size: 14px;
		line-height: 20px;
	}
	.trazendo::after {
		content: 'Solte para enviar';
		position: absolute;
		inset: 6px;
		z-index: 3;
		display: flex;
		align-items: center;
		justify-content: center;
		border: 2px dashed var(--ds-color-primary-600);
		border-radius: 9px;
		background: rgb(221 240 255 / 0.95);
		color: var(--ds-color-primary-600);
		font-size: 14px;
		font-weight: 600;
	}

	.seta {
		position: absolute;
		right: -6px;
		top: 28px;
		z-index: 2;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 28px;
		height: 28px;
		border: 1px solid var(--ds-color-neutral-200);
		border-radius: 50%;
		background: var(--ds-color-surface-base);
		box-shadow: 0 2px 6px rgb(28 30 33 / 0.18);
	}
	.seta.antes {
		right: auto;
		left: -6px;
	}
	.seta:focus-visible {
		outline: 2px solid var(--ds-color-primary-500);
		outline-offset: 2px;
	}

	@media (prefers-reduced-motion: reduce) {
		.doc.novo {
			animation: none;
		}
		ul {
			scroll-behavior: auto;
		}
		.abre :global(.arte-do-documento),
		.acoes {
			transition: none;
		}
	}
</style>
