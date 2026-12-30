<script lang="ts">
	/** A janela de leitura: lista de um lado, documento do outro. */
	import { urlDeBaixar } from '$lib/api/projetoConteudo';
	import { artePequena } from '$lib/documentos/artes';
	import { tamanhoLegivel, tipoDe } from '$lib/documentos/arquivos';
	import type { Leitor as LeitorDeDocumentos } from '$lib/documentos/leitor/leitor.svelte';
	import type { DocumentoNaTela } from '$lib/documentos/tipos';
	import type { Acoes, Recado } from './acoes';
	import Aviso from './Aviso.svelte';
	import CampoDeBusca from './CampoDeBusca.svelte';
	import { icone } from './icones';
	import Leitor from './Leitor.svelte';
	import LinhaDaJanela from './LinhaDaJanela.svelte';
	import { acomodar, calmo, surgir } from './movimento';
	import { cortarNome, dataDoEnvio, medidor, quemEnviou } from './nomes';

	interface Props {
		visiveis: DocumentoNaTela[];
		busca: string;
		podeEditar: boolean;
		leitor: LeitorDeDocumentos;
		/** O documento aberto, como está na lista agora. */
		aberto: DocumentoNaTela | null;
		aberta: boolean;
		acoes: Acoes;
		recado: Recado | null;
		perguntando: boolean;
		trazendo: boolean;
		onSegurarRecado: (sim: boolean) => void;
	}

	let {
		visiveis,
		busca,
		podeEditar,
		leitor,
		aberto,
		aberta,
		acoes,
		recado,
		perguntando,
		trazendo,
		onSegurarRecado
	}: Props = $props();

	let no = $state<HTMLElement | null>(null);
	let lista = $state<HTMLElement | null>(null);
	let folha = $state<ReturnType<typeof Leitor> | null>(null);
	let larguraDoTitulo = $state(0);

	const titulo = $derived(
		aberto ? cortarNome(aberto.nome, larguraDoTitulo || 400, medidor('600 15px')) : ''
	);
	const legenda = $derived(
		aberto
			? [quemEnviou(aberto), dataDoEnvio(aberto), tamanhoLegivel(aberto.tamanho), leitor.nota]
					.filter(Boolean)
					.join(' · ')
			: ''
	);

	/** O servidor não o entrega mais: não há o que baixar nem excluir por aqui. */
	const sumiu = $derived(leitor.estado === 'sem' && leitor.motivo === 'indisponivel');

	export const elemento = (): HTMLElement | null => no;
	export const palcoEMesa = (): { palco: HTMLElement | null; mesa: HTMLElement | null } =>
		folha?.elementos() ?? { palco: null, mesa: null };
	/** Partes que só aparecem com a janela já grande. */
	export const partes = (): Element[] => [
		...(no?.querySelectorAll('.lado, .leitor > header, .barra') ?? [])
	];
	export const lixeira = (): HTMLElement | null => no?.querySelector('header .excluir') ?? null;
	export function focar(): void {
		folha?.focar();
	}
	export function irParaOAlto(): void {
		lista?.scrollTo({ top: 0, behavior: calmo() ? 'instant' : 'smooth' });
	}

	/** A caixa da janela: centralizada abaixo da barra do sistema. */
	export function posicionar(topo: number): void {
		if (!no) return;
		const larg = Math.min(1400, innerWidth - 64);
		const alt = Math.min(1080, innerHeight - topo - 36);
		Object.assign(no.style, {
			left: `${(innerWidth - larg) / 2}px`,
			top: `${topo + (innerHeight - topo - alt) / 2}px`,
			width: `${larg}px`,
			height: `${alt}px`
		});
	}

	export function mostrarLinha(id: number): void {
		const area = lista?.getBoundingClientRect();
		const p = lista?.querySelector(`[data-documento="${id}"]`)?.getBoundingClientRect();
		if (!lista || !area || !p) return;
		if (p.top < area.top + 4) lista.scrollTop += p.top - area.top - 60;
		else if (p.bottom > area.bottom - 4) lista.scrollTop += p.bottom - area.bottom + 60;
	}

	/** Passa ao documento de cima ou de baixo; se o foco está na lista, ele vai junto. */
	export function andar(n: 1 | -1): void {
		const prontos = visiveis.filter((d) => !d.enviando && !d.falha);
		if (prontos.length === 0) return;
		const i = prontos.findIndex((d) => d.id === aberto?.id);
		const alvo = i < 0 ? prontos[0] : prontos[Math.min(prontos.length - 1, Math.max(0, i + n))];
		if (alvo.id === aberto?.id) return;
		const naLista = !!lista?.contains(document.activeElement);
		acoes.abrir(alvo.id);
		if (!naLista) return;
		lista
			?.querySelector<HTMLElement>(`[data-documento="${alvo.id}"] .abre`)
			?.focus({ preventScroll: true });
	}

	/** Tab não sai da janela. */
	export function prenderFoco(evento: KeyboardEvent): void {
		const alcancaveis = [
			...(no?.querySelectorAll<HTMLElement>('button, input, a[href]') ?? [])
		].filter(
			(e) => !e.matches(':disabled, [tabindex="-1"]') && !e.closest('[inert]') && e.offsetParent
		);
		const i = alcancaveis.indexOf(document.activeElement as HTMLElement);
		const fora = !no?.contains(document.activeElement);
		if (!fora && !(evento.shiftKey ? i <= 0 : i === alcancaveis.length - 1)) return;
		evento.preventDefault();
		alcancaveis.at(evento.shiftKey ? -1 : 0)?.focus();
	}

	/** O segundo clique de um clique duplo não pode perguntar pelo documento seguinte. */
	function excluir(evento: MouseEvent): void {
		if (aberto && evento.detail <= 1) acoes.excluir(aberto.id);
	}
</script>

<section
	bind:this={no}
	class="janela"
	class:aberta
	role={aberta ? 'dialog' : undefined}
	aria-modal={aberta ? 'true' : undefined}
	aria-label="Documentos do projeto"
	tabindex="-1"
>
	<aside class="lado">
		<div class="topo"><CampoDeBusca {busca} onBuscar={acoes.buscar} /></div>
		<ul bind:this={lista} aria-label="Documentos">
			{#each visiveis as documento (documento.chave ?? documento.id)}
				<li data-documento={documento.id} data-ref="d{documento.id}" animate:acomodar in:surgir>
					<LinhaDaJanela
						{documento}
						aberto={documento.id === aberto?.id}
						{acoes}
						onClicada={() => focar()}
					/>
				</li>
			{/each}
			{#if visiveis.length === 0 && busca}<li class="sem">Nenhum documento encontrado</li>{/if}
		</ul>
		<Aviso {recado} larg={120} onDesfazer={acoes.desfazer} onSegurar={onSegurarRecado} />
		{#if podeEditar}
			<button type="button" class="leve adicionar" onclick={acoes.adicionar}>
				{@html icone('mais', 15, 2.2)}Adicionar
			</button>
		{/if}
	</aside>
	<div class="leitor">
		<header>
			{#if aberto}
				<span class="tipo">{@html artePequena({ tipo: tipoDe(aberto.nome) })}</span>
				<div class="autor" data-ref="d{aberto.id}" bind:clientWidth={larguraDoTitulo}>
					<h2 title={aberto.nome}>{titulo}</h2>
					<p>{legenda}</p>
				</div>
				{#if !sumiu}
					<a class="bt" href={urlDeBaixar(aberto)} download={aberto.nome}>
						{@html icone('baixar', 15)}Baixar
					</a>
				{/if}
				{#if aberto.pode_excluir && !sumiu}
					<button
						type="button"
						class="ico g excluir"
						class:perguntando
						title="Excluir"
						aria-label="Excluir"
						onclick={excluir}
					>
						{@html icone('lixo', 17)}
					</button>
				{/if}
			{:else}
				<div class="autor"></div>
			{/if}
			<i></i>
			<button type="button" class="ico g" title="Fechar (Esc)" aria-label="Fechar" onclick={acoes.fechar}>
				{@html icone('fechar', 18)}
			</button>
		</header>
		<Leitor bind:this={folha} {leitor} />
	</div>
	{#if trazendo}<div class="solte">Solte para enviar</div>{/if}
</section>

<style>
	.janela {
		position: absolute;
		z-index: 11;
		display: grid;
		grid-template-columns: 288px minmax(0, 1fr);
		border-radius: 12px;
		background: var(--papel);
		box-shadow:
			0 0 0 1px rgb(28 30 33 / 0.1),
			0 28px 80px rgb(6 12 18 / 0.34);
		outline: none;
		overflow: hidden;
		visibility: hidden;
		pointer-events: none;
	}
	.janela.aberta {
		visibility: visible;
		pointer-events: auto;
	}
	.lado {
		display: flex;
		flex-direction: column;
		min-height: 0;
		border-right: 1px solid var(--fio);
	}
	.topo {
		flex: none;
		height: 60px;
		padding: 12px;
		border-bottom: 1px solid var(--fio);
	}
	ul {
		flex: 1;
		min-height: 0;
		margin: 0;
		padding: 6px;
		overflow-y: auto;
		list-style: none;
		scrollbar-color: #c6ccd1 transparent;
		scrollbar-width: thin;
	}
	.adicionar {
		flex: none;
		height: 44px !important;
		padding: 0 20px !important;
		border-top: 1px solid var(--fio);
		border-radius: 0 !important;
	}
	.adicionar:focus-visible {
		outline-offset: -3px;
	}
	.leitor {
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
		min-width: 0;
		min-height: 0;
	}
	header {
		display: flex;
		align-items: center;
		gap: 8px;
		height: 60px;
		padding: 0 12px 0 20px;
		border-bottom: 1px solid var(--fio);
	}
	.tipo {
		flex: none;
		width: 26px;
		height: 26px;
	}
	.tipo :global(.arte),
	.tipo :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}
	.autor {
		flex: 1;
		min-width: 0;
		margin-left: 4px;
	}
	h2 {
		margin: 0;
		overflow: hidden;
		font-size: 15px;
		font-weight: 600;
		line-height: 20px;
		white-space: nowrap;
	}
	p {
		margin: 0;
		overflow: hidden;
		color: var(--suave);
		font-size: 12.5px;
		font-variant-numeric: tabular-nums;
		line-height: 17px;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	header .bt {
		height: 34px;
		padding: 0 13px;
		font-size: 13.5px;
	}
	header .g {
		width: 34px;
		height: 34px;
	}
	header i {
		width: 1px;
		height: 20px;
		margin: 0 2px;
		background: var(--borda);
	}
</style>
