<script lang="ts">
	/** A caixa que nasce do botão Documentos, com a miniatura de cada arquivo. */
	import { flushSync } from 'svelte';
	import type { DocumentoNaTela } from '$lib/documentos/tipos';
	import type { Acoes, Recado } from './acoes';
	import Aviso from './Aviso.svelte';
	import CampoDeBusca from './CampoDeBusca.svelte';
	import { icone } from './icones';
	import ItemDaPrevia from './ItemDaPrevia.svelte';
	import { PESO, acomodar, calmo, surgir } from './movimento';

	interface Props {
		documentos: DocumentoNaTela[];
		/** Os que combinam com a busca. */
		visiveis: DocumentoNaTela[];
		busca: string;
		podeEditar: boolean;
		botao: HTMLElement;
		acoes: Acoes;
		recado: Recado | null;
		perguntando: number | null;
		trazendo: boolean;
		onSegurarRecado: (sim: boolean) => void;
		onExpandir: (sim: boolean) => void;
	}

	let {
		documentos,
		visiveis,
		busca,
		podeEditar,
		botao,
		acoes,
		recado,
		perguntando,
		trazendo,
		onSegurarRecado,
		onExpandir
	}: Props = $props();

	/** Distância do botão. */
	const VAO = 6;
	const COM_BUSCA = 9;

	let aberta = $state(false);
	/** O documento cuja miniatura está indo para a janela; `undefined` = a prévia está parada. */
	let viajante = $state<number | null | undefined>(undefined);
	let rolou = $state(false);
	let temMais = $state(false);
	let no = $state<HTMLElement | null>(null);
	let rolo = $state<HTMLElement | null>(null);
	let campo = $state<HTMLInputElement | null>(null);
	let alturaCheia = 0;
	let saida: Animation | undefined;

	const quantos = $derived(documentos.length);
	const cel = $derived(quantos === 1 ? 220 : 146);
	const alto = $derived(quantos > COM_BUSCA ? 100 : 108);
	const colunas = $derived(Math.min(3, Math.max(1, quantos)));
	/** Quanto cabe do nome no recado: a caixa menos a frase e o "Desfazer". */
	const larguraDoRecado = $derived(Math.max(70, colunas * (cel + 2) + 22 - 170));
	const comBusca = $derived(quantos > COM_BUSCA || busca !== '');

	const itemDe = (id: number): HTMLElement | null =>
		rolo?.querySelector(`[data-documento="${id}"]`) ?? null;

	export const elemento = (): HTMLElement | null => no;
	export const item = itemDe;
	export const lixeira = (id: number): HTMLElement | null =>
		itemDe(id)?.querySelector('.excluir') ?? null;

	export function mostrar(animada = true): void {
		saida?.cancel();
		aberta = true;
		onExpandir(true);
		flushSync(); // escondida, a caixa não aceita foco
		posicionar();
		if (!animada || calmo()) return;
		no?.animate(
			[
				{ opacity: 0, transform: 'translateY(-6px) scale(.94)' },
				{ opacity: 1, transform: 'none' }
			],
			{ duration: 190, easing: PESO }
		);
	}

	export function esconder(animada = true): void {
		if (!aberta) return;
		aberta = false;
		onExpandir(false);
		if (rolo) rolo.scrollTop = 0;
		if (!animada || calmo()) return;
		const visibility = 'visible';
		saida = no?.animate(
			[
				{ opacity: 1, transform: 'none', visibility },
				{ opacity: 0, transform: 'translateY(-4px) scale(.97)', visibility }
			],
			{ duration: 120, easing: 'ease-in' }
		);
	}

	/** Onde está a miniatura, se estiver à vista: é de lá que o documento sai e para lá que volta. */
	export function papelDe(id: number): DOMRect | null {
		const papel = itemDe(id)?.querySelector('.papel')?.getBoundingClientRect();
		const area = rolo?.getBoundingClientRect();
		if (!papel || !area) return null;
		return papel.bottom > area.top + 8 && papel.top < area.bottom - 8 ? papel : null;
	}

	/** Tira da grade a miniatura que está viajando para a janela, para não haver duas. */
	export function viajar(id: number | null | undefined): void {
		viajante = id;
	}

	export function mostrarItem(id: number): void {
		const [area, p] = [rolo?.getBoundingClientRect(), itemDe(id)?.getBoundingClientRect()];
		if (!rolo || !area || !p) return;
		if (p.top < area.top) rolo.scrollTop += p.top - area.top - 8;
		else if (p.bottom > area.bottom) rolo.scrollTop += p.bottom - area.bottom + 8;
	}

	export function irParaOAlto(): void {
		rolo?.scrollTo({ top: 0, behavior: calmo() ? 'instant' : 'smooth' });
	}

	/** Foca o documento; sem ele, o botão de adicionar ou a própria caixa. */
	export function focar(id?: number): void {
		const alvo =
			(id !== undefined && itemDe(id)?.querySelector<HTMLElement>('button.abre')) ||
			(quantos === 0 && no?.querySelector<HTMLElement>('.sem-docs button')) ||
			no;
		alvo?.focus({ preventScroll: true });
	}

	/** Colada no botão: alinhada pela direita, sem passar da altura da tela. */
	export function posicionar(): void {
		if (!no) return;
		const b = botao.getBoundingClientRect();
		const direita = Math.min(b.right, innerWidth - 16);
		const esquerda = Math.max(16, direita - no.offsetWidth);
		no.style.left = `${esquerda}px`;
		no.style.top = `${b.bottom + VAO}px`;
		no.style.transformOrigin = `${b.left + b.width / 2 - esquerda}px 0`;
		acertarAltura(Math.max(260, Math.min(560, innerHeight - b.bottom - VAO - 10)));
	}

	/** A última fileira aparece pela metade ou não aparece: nunca só uma lasca. */
	function acertarAltura(maximo: number): void {
		if (!no || !rolo) return;
		rolo.style.maxHeight = '';
		no.style.maxHeight = `${maximo}px`;
		const li = rolo.querySelector('li');
		if (li && rolo.scrollHeight > rolo.clientHeight + 1) {
			const sobra = (rolo.clientHeight - li.offsetTop) % (li.offsetHeight + 2);
			if (sobra < 46) rolo.style.maxHeight = `${rolo.offsetHeight - sobra}px`;
		}
		marcarRolagem();
	}

	function marcarRolagem(): void {
		if (!rolo) return;
		rolou = rolo.scrollTop > 2;
		temMais = rolo.scrollTop + rolo.clientHeight < rolo.scrollHeight - 4;
	}

	/** Tamanho antes da última mudança: a caixa cresce ou encolhe a partir dele. */
	let antes = [0, 0];
	$effect(() => {
		void [documentos, visiveis, recado, comBusca];
		if (!no || !rolo) return;
		rolo.style.minHeight = busca ? `${alturaCheia}px` : '';
		posicionar();
		if (!busca) alturaCheia = rolo.offsetHeight;
		const [l, a] = [no.offsetWidth, no.offsetHeight];
		const mudou = Math.abs(antes[0] - l) >= 1 || Math.abs(antes[1] - a) >= 1;
		if (aberta && viajante === undefined && antes[0] && mudou && !calmo()) {
			const de = `inset(0 0 ${a - antes[1]}px ${l - antes[0]}px round 12px)`;
			no.animate([{ clipPath: de }, { clipPath: 'inset(0 0 0 0 round 12px)' }], {
				duration: 220,
				easing: PESO
			});
		}
		antes = [l, a];
	});

	function teclar(evento: KeyboardEvent): void {
		const li = (evento.target as Element).closest<HTMLElement>('li');
		if (evento.key === 'ArrowDown' && evento.target === campo) {
			evento.preventDefault();
			return rolo?.querySelector<HTMLElement>('button.abre')?.focus();
		}
		if (!li) return;
		if (evento.key === 'Delete' || evento.key === 'Backspace') {
			evento.preventDefault();
			return acoes.excluir(Number(li.dataset.documento));
		}
		const passo = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: colunas, ArrowUp: -colunas }[evento.key];
		if (!passo) return;
		evento.preventDefault();
		const itens = [...(rolo?.querySelectorAll('li') ?? [])];
		itens[itens.indexOf(li as HTMLLIElement) + passo]
			?.querySelector<HTMLElement>('button.abre')
			?.focus();
	}
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section
	bind:this={no}
	class="previa"
	class:aberta
	class:indo={viajante !== undefined}
	class:sem-nada={quantos === 0}
	role={aberta ? 'dialog' : undefined}
	aria-label="Documentos do projeto"
	tabindex="-1"
	onkeydown={teclar}
>
	{#if quantos === 0}
		<div class="sem-docs">
			<p>Nenhum documento</p>
			{#if podeEditar}
				<button type="button" class="bt azul" onclick={acoes.adicionar}>Adicionar Documento</button>
			{/if}
		</div>
	{:else}
		{#if comBusca}
			<div class="topo"><CampoDeBusca bind:campo {busca} onBuscar={acoes.buscar} /></div>
		{/if}
		<div
			bind:this={rolo}
			class="rolo"
			class:rolou
			class:tem-mais={temMais}
			class:com-busca={comBusca}
			onscroll={marcarRolagem}
		>
			<ul style:grid-template-columns="repeat({colunas}, {cel}px)">
				{#each visiveis as documento (documento.chave ?? documento.id)}
					<li data-documento={documento.id} animate:acomodar in:surgir>
						<ItemDaPrevia
							{documento}
							{acoes}
							{cel}
							{alto}
							fora={viajante === documento.id}
							perguntando={perguntando === documento.id}
						/>
					</li>
				{/each}
			</ul>
			{#if visiveis.length === 0}<p class="sem">Nenhum documento encontrado</p>{/if}
		</div>
	{/if}
	<Aviso {recado} larg={larguraDoRecado} onDesfazer={acoes.desfazer} onSegurar={onSegurarRecado} />
	{#if quantos > 0}
		<footer>
			{#if podeEditar}
				<button type="button" class="leve" onclick={acoes.adicionar}>
					{@html icone('mais', 15, 2.2)}Adicionar
				</button>
			{/if}
			<button type="button" class="leve expandir" onclick={acoes.expandir}>
				Expandir{@html icone('expandir', 15)}
			</button>
		</footer>
	{/if}
	{#if trazendo}<div class="solte">Solte para enviar</div>{/if}
</section>

<style>
	.previa {
		position: absolute;
		z-index: 9;
		display: flex;
		flex-direction: column;
		border-radius: 12px;
		background: var(--papel);
		box-shadow:
			0 0 0 1px rgb(28 30 33 / 0.1),
			0 12px 32px rgb(28 30 33 / 0.16);
		outline: none;
		overflow: hidden;
		visibility: hidden;
		pointer-events: none;
	}
	.previa.aberta {
		visibility: visible;
		pointer-events: auto;
	}
	.previa.indo {
		z-index: 12;
		background: none;
		box-shadow: none;
		pointer-events: none;
	}
	.previa.sem-nada {
		width: 264px;
	}
	.topo {
		flex: none;
		margin: 12px 12px 0;
	}
	.rolo {
		flex: 1;
		min-height: 0;
		border-top: 1px solid transparent;
		overflow-y: auto;
		overscroll-behavior: contain;
		scrollbar-color: #c6ccd1 transparent;
		scrollbar-width: thin;
	}
	.rolo.rolou {
		border-color: var(--fio);
	}
	.rolo.com-busca {
		margin-top: 10px;
	}
	/* Esmaece a borda de baixo só enquanto há mais para rolar. */
	.rolo.tem-mais {
		--degrade: linear-gradient(#000 calc(100% - 26px), rgb(0 0 0 / 0.25));
		-webkit-mask-image: var(--degrade);
		mask-image: var(--degrade);
	}
	ul {
		position: relative;
		display: grid;
		gap: 2px;
		justify-content: center;
		margin: 0;
		padding: 10px 12px 12px;
		list-style: none;
	}
	.com-busca ul {
		padding-top: 2px;
	}
	footer {
		display: flex;
		flex: none;
		padding: 6px;
		border-top: 1px solid var(--fio);
	}
	.expandir {
		margin-left: auto;
	}
	.sem-docs {
		padding: 22px 16px 16px;
		text-align: center;
	}
	.sem-docs p {
		margin: 0 0 16px;
		color: var(--texto);
	}
	.sem-docs .bt {
		width: 100%;
		justify-content: center;
	}
</style>
