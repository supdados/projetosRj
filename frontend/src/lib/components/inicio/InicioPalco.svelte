<script module lang="ts">
	/** Onde a pessoa estava ao sair do Início. */
	interface Lembranca {
		pagina: number;
		vistos: Record<number, number>;
	}
	let lembranca: Lembranca | null = null;
	/** Já trocou de página nesta sessão: a seta não precisa mais convidar. */
	let jaDeslizou = false;
</script>

<script lang="ts">
	/**
	 * Palco do Início no celular (opção C, 22/12/2026): quatro páginas (Vigentes,
	 * Em atraso, Concluídos, Todos) numa faixa de rolagem nativa com encaixe, cada
	 * uma com o objeto do painel do desktop e o número. As setas nas laterais dizem
	 * que dá para deslizar; tocar na beirada também troca.
	 *
	 * O movimento é do DEDO: cada quadro de rolagem grava `--pos` (0 a 3) no palco e
	 * o CSS tira dela paralaxe, escala e opacidade; nada disso passa pelo estado do
	 * Svelte. Só a troca de página mexe em estado: fecha o objeto que saiu, abre o
	 * que entrou e solta a contagem do número.
	 *
	 * A ALTURA é de quem monta (`InicioVigentes`): o palco preenche a caixa e os
	 * objetos se ajustam a ela, para o Início seguir fechando exato na tela. Objeto e
	 * número são um conjunto só, centrado no cartão em cada página.
	 */
	import { tick, untrack } from 'svelte';
	import { base } from '$app/paths';
	import { onNavigate } from '$app/navigation';
	import { prefersReducedMotion } from '$lib/utils/animateHeight';
	import {
		formatarContagem,
		hrefProjetosComAtraso,
		hrefProjetosVigentes
	} from '$lib/utils/inicioMobile';
	import NumeroVivo from './NumeroVivo.svelte';
	import AlertHourglass from '$lib/components/micro/AlertHourglass.svelte';
	import ClipboardStamp from '$lib/components/micro/ClipboardStamp.svelte';
	import FolderPeek from '$lib/components/micro/FolderPeek.svelte';
	import FolderReveal from '$lib/components/micro/FolderReveal.svelte';
	import { abrirObjeto, fecharObjeto } from '$lib/utils/objetoVivo';
	import { medidasDoPalco, passoDaSeta, tetoDaContagem } from '$lib/utils/palcoDoInicio';

	interface Props {
		/** Vigentes, em atraso, concluídos e todos, nesta ordem. */
		valores: readonly [number, number, number, number];
	}

	let { valores }: Props = $props();

	const PASTA = '/static/img/dashboard/folder';
	const PAGINAS = [
		{ chave: 'vigentes', rotulo: 'Vigentes', href: hrefProjetosVigentes(base) },
		{ chave: 'atraso', rotulo: 'Em atraso', href: hrefProjetosComAtraso(base) },
		{ chave: 'concluidos', rotulo: 'Concluídos', href: `${base}/projetos?status=Finalizado` },
		// `status` vazio de propósito: ausente, a lista abriria só nos vigentes.
		{ chave: 'todos', rotulo: 'Todos', href: `${base}/projetos?status=` }
	] as const;
	const ULTIMA = PAGINAS.length - 1;

	const ESPERA_DA_CHEGADA_MS = 350;
	/** Um pouco além da metade: o dedo parado no meio não fica abrindo e fechando. */
	const TROCA_DE_PAGINA = 0.55;
	/** Diferença até o encaixe que já conta como parada. */
	const FOLGA_PX = 1;
	/** Quanto o ponteiro pode andar e ainda ser um toque. */
	const TOQUE_PX = 10;
	/** Acomodação do conjunto quando a área muda e o número ganha ou perde dígitos. */
	const ACOMODAR_MS = 300;

	const retomada = lembranca;
	lembranca = null;

	/** Página escolhida (única alcançável pelo foco). */
	let atual = $state(retomada?.pagina ?? 0);
	/** Valor que cada página já mostrou; o novo só entra, contando, com ela no palco. */
	let vistos = $state<Record<number, number>>(retomada?.vistos ?? {});
	let largura = $state(0);
	let altura = $state(0);

	let palco = $state<HTMLElement>();
	const links: HTMLElement[] = $state([]);

	// Fora do estado do Svelte: mudam durante a rolagem.
	let faixa: HTMLElement | null = null;
	let aberta = -1;
	let destino: number | null = null;
	let quadro = 0;
	let relogio = 0;
	let relogioDaAcomodacao = 0;
	let tocouEmMovimento = false;
	let toqueX = 0;

	onNavigate(() => {
		lembranca = { pagina: atual, vistos: $state.snapshot(vistos) };
	});

	function limitar(valor: number, minimo: number, maximo: number): number {
		return Math.min(maximo, Math.max(minimo, valor));
	}

	/** Conferido de novo se a seta voltar à tela: quem já deslizou não é convidado outra vez. */
	function convidar(): boolean {
		return !retomada && !jaDeslizou;
	}

	const medidas = $derived(medidasDoPalco(largura, altura, valores));

	// Dado novo com a página já no palco (troca de área): conta na hora.
	$effect(() => {
		const novos = valores;
		untrack(() => {
			if (aberta < 0) return;
			acomodar();
			vistos[aberta] = novos[aberta];
		});
	});

	/** O conjunto desliza para o lugar novo; fora daqui (girar a tela, chegar) ele já nasce nele. */
	function acomodar(): void {
		palco?.classList.add('acomodando');
		clearTimeout(relogioDaAcomodacao);
		relogioDaAcomodacao = window.setTimeout(
			() => palco?.classList.remove('acomodando'),
			ACOMODAR_MS
		);
	}

	/** Exata (não `clientWidth`, que arredonda): meio pixel por página desalinha a última. */
	function larguraDaFaixa(): number {
		return faixa?.getBoundingClientRect().width ?? 0;
	}

	function posicao(): number {
		return faixa && largura > 0 ? limitar(faixa.scrollLeft / largura, 0, ULTIMA) : atual;
	}

	function assentada(pos: number): boolean {
		return Math.abs(pos - Math.round(pos)) * largura < FOLGA_PX;
	}

	function desenhar(pos: number): void {
		if (!palco) return;
		palco.classList.toggle('movendo', !assentada(pos));
		palco.style.setProperty('--pos', pos.toFixed(4));
	}

	function tirarDoPalco(): void {
		if (aberta >= 0 && links[aberta]) fecharObjeto(links[aberta]);
		aberta = -1;
	}

	function porNoPalco(pagina: number): void {
		clearTimeout(relogio);
		if (aberta === pagina) return;
		if (aberta >= 0) jaDeslizou = true;
		tirarDoPalco();
		aberta = pagina;
		vistos[pagina] = valores[pagina];
		if (links[pagina]) abrirObjeto(links[pagina]);
	}

	/** O foco segue a página: não fica no link que some do leitor de tela nem na seta que sai. */
	function escolher(pagina: number): void {
		const foco = palco?.querySelector(':focus');
		const setaQueSai = pagina === 0 ? '.esquerda' : pagina === ULTIMA ? '.direita' : null;
		if (foco && (foco.matches('.link') || (setaQueSai && foco.matches(setaQueSai)))) {
			links[pagina].focus({ preventScroll: true });
		}
		atual = pagina;
	}

	function acompanhar(): void {
		quadro = 0;
		if (!faixa) return;
		// Girou a tela: a rolagem ainda é a da largura antiga.
		if (larguraDaFaixa() !== largura) {
			medir();
			return;
		}
		const pos = posicao();
		desenhar(pos);
		if (destino !== null) {
			// Indo por uma seta: as páginas do caminho passam sem abrir.
			if (Math.round(pos) === destino) porNoPalco(destino);
			else if (aberta >= 0 && Math.abs(pos - aberta) > TROCA_DE_PAGINA) tirarDoPalco();
			if (Math.abs(pos - destino) * largura < FOLGA_PX) destino = null;
		} else {
			if (Math.abs(pos - atual) > TROCA_DE_PAGINA) escolher(Math.round(pos));
			// Também quando o dedo segurou no meio a faixa que ia por uma seta: `atual` já era esta.
			if (Math.round(pos) === atual) porNoPalco(atual);
		}
	}

	function agendar(): void {
		if (!quadro) quadro = requestAnimationFrame(acompanhar);
	}

	/** O dedo (ou a roda) assume: vale a página em que a faixa está, não a da seta tocada. */
	function assumir(evento: MouseEvent): void {
		toqueX = evento.clientX;
		tocouEmMovimento = !assentada(posicao());
		if (destino === null) return;
		destino = null;
		agendar();
	}

	function medir(): void {
		if (!faixa) return;
		// Só a altura mudou (o encaixe da tela repartiu a sobra): os objetos se ajustam abertos.
		altura = faixa.parentElement?.clientHeight ?? 0;
		const nova = larguraDaFaixa();
		if (nova > 0 && nova !== largura) {
			const reabrir = aberta >= 0;
			tirarDoPalco();
			destino = null;
			largura = nova;
			faixa.scrollLeft = atual * nova;
			// Depois que os objetos remontarem no tamanho novo.
			if (reabrir) {
				clearTimeout(relogio);
				relogio = window.setTimeout(() => porNoPalco(atual), 0);
			}
		}
		desenhar(posicao());
	}

	function montarFaixa(no: HTMLElement): { destroy(): void } {
		faixa = no;
		let vivo = true;
		const observador = new ResizeObserver(medir);
		// Um tique: o palco, pai da faixa, já está ligado.
		void tick().then(() => {
			if (!vivo) return;
			medir();
			observador.observe(no);
			relogio = window.setTimeout(
				() => {
					if (destino === null) porNoPalco(atual);
				},
				retomada ? 0 : ESPERA_DA_CHEGADA_MS
			);
		});
		return {
			destroy() {
				vivo = false;
				observador.disconnect();
				cancelAnimationFrame(quadro);
				clearTimeout(relogio);
				clearTimeout(relogioDaAcomodacao);
				quadro = 0;
				aberta = -1;
				destino = null;
				largura = 0;
				faixa = null;
			}
		};
	}

	function irPara(pagina: number): void {
		if (!faixa || pagina < 0 || pagina > ULTIMA) return;
		escolher(pagina);
		destino = pagina;
		faixa.scrollTo({
			left: pagina * largura,
			behavior: prefersReducedMotion() ? 'auto' : 'smooth'
		});
		agendar();
	}

	function aoTeclar(evento: KeyboardEvent, pagina: number): void {
		const passo = evento.key === 'ArrowRight' ? 1 : evento.key === 'ArrowLeft' ? -1 : 0;
		if (passo === 0 || !links[pagina + passo]) return;
		evento.preventDefault();
		irPara(pagina + passo);
	}

	/**
	 * Arrastar, ou só segurar a faixa em movimento, não abre a lista. As setas não
	 * recebem o toque (um botão por cima impediria de deslizar a partir dali): quem
	 * recebe é a página, que na beirada troca em vez de abrir.
	 */
	function aoClicar(evento: MouseEvent, pagina: number): void {
		const arrastou =
			evento.detail > 0 &&
			(tocouEmMovimento ||
				!assentada(posicao()) ||
				Math.abs(evento.clientX - toqueX) > TOQUE_PX);
		if (pagina !== atual || arrastou) {
			evento.preventDefault();
			return;
		}
		const esquerda = faixa?.getBoundingClientRect().left ?? 0;
		const passo =
			evento.detail > 0 ? passoDaSeta(evento.clientX - esquerda, largura, atual, ULTIMA) : 0;
		if (passo === 0) return;
		evento.preventDefault();
		irPara(atual + passo);
	}
</script>

<div
	class="palco"
	bind:this={palco}
	style:--meio="{medidas.meio}px"
	style:--acomodar="{ACOMODAR_MS}ms"
>
	<div
		class="faixa"
		role="presentation"
		use:montarFaixa
		onscroll={agendar}
		onpointerdown={assumir}
		onwheel={assumir}
	>
		{#each PAGINAS as pagina, i (pagina.chave)}
			{@const medida = medidas.paginas[i]}
			<div class="pagina" aria-hidden={i !== atual} style="--i: {i}">
				<a
					class="link objeto-vivo"
					bind:this={links[i]}
					href={pagina.href}
					draggable="false"
					tabindex={i === atual ? 0 : -1}
					aria-label={`${pagina.rotulo}: ${formatarContagem(valores[i])} projetos. Ver lista`}
					onclick={(evento) => aoClicar(evento, i)}
					onkeydown={(evento) => aoTeclar(evento, i)}
				>
					<span class="cena">
						<span class="objeto" style:left="{medida.objeto.x}px" style:bottom="{medida.objeto.pe}px">
							{#if largura > 0}
								{#if i === 0}
									<FolderPeek
										size={medida.objeto.tamanho}
										images={[`${PASTA}/3.webp`, `${PASTA}/1.webp`]}
									/>
								{:else if i === 1}
									<!-- A ampulheta mede o espaço ao montar: tamanho novo, ampulheta nova. -->
									{#key medida.objeto.tamanho}
										<AlertHourglass size={medida.objeto.tamanho} jorro={false} />
									{/key}
								{:else if i === 2}
									<ClipboardStamp size={medida.objeto.tamanho} image="/static/img/dashboard/termo.webp" />
								{:else}
									<FolderReveal
										size={medida.objeto.tamanho}
										images={[`${PASTA}/1.webp`, `${PASTA}/2.webp`, `${PASTA}/3.webp`]}
									/>
								{/if}
							{/if}
						</span>
						<span class="dados" style:left="{medida.texto}px">
							<span
								class="numero"
								class:atraso={i === 1}
								style:font-size="{medida.fonte}px"
								style:margin-left="{-medida.recuo}px"
							>
								{#if vistos[i] === undefined}0{:else}<NumeroVivo
										chave={pagina.chave}
										valor={vistos[i]}
										teto={tetoDaContagem(vistos[i])}
									/>{/if}
							</span>
							<span class="rotulo">{pagina.rotulo}</span>
						</span>
					</span>
				</a>
			</div>
		{/each}
	</div>

	<!-- Só o desenho e o teclado: o toque passa para a faixa (ver `aoClicar`). -->
	{#if atual > 0}
		<button
			type="button"
			class="seta esquerda"
			aria-label={`Ver ${PAGINAS[atual - 1].rotulo}`}
			onclick={() => irPara(atual - 1)}
		>
			<svg viewBox="0 0 10 18" aria-hidden="true"><path d="M8.5 1.5 1.5 9l7 7.5" /></svg>
		</button>
	{/if}
	{#if atual < ULTIMA}
		<button
			type="button"
			class="seta direita"
			class:convite={convidar()}
			aria-label={`Ver ${PAGINAS[atual + 1].rotulo}`}
			onclick={() => irPara(atual + 1)}
		>
			<svg viewBox="0 0 10 18" aria-hidden="true"><path d="m1.5 1.5 7 7.5-7 7.5" /></svg>
		</button>
	{/if}
</div>

<style>
	.palco {
		--pos: 0;
		position: relative;
		height: 100%;
	}
	/* Sobe por trás do cabeçalho do cartão: quem rola na horizontal corta também na
	   vertical, e o carimbo desce de cima da prancheta. */
	.faixa {
		position: absolute;
		z-index: 1;
		inset: calc(-1 * var(--sobe, 0px)) 0 0;
		display: flex;
		padding-top: var(--sobe, 0px);
		overflow-x: auto;
		overflow-y: hidden;
		overscroll-behavior-x: contain;
		scroll-snap-type: x mandatory;
		scrollbar-width: none;
		touch-action: manipulation;
	}
	.faixa::-webkit-scrollbar {
		display: none;
	}
	.pagina {
		flex: 0 0 100%;
		height: 100%;
		scroll-snap-align: start;
		scroll-snap-stop: always;
	}
	/* `--d`: distância da página até o palco, de 0 (nele) a 1 (fora). */
	.pagina {
		--d: min(1, max(var(--pos) - var(--i), var(--i) - var(--pos)));
	}
	.link {
		position: relative;
		display: block;
		height: 100%;
		border-radius: 16px;
		color: inherit;
		text-decoration: none;
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
		-webkit-tap-highlight-color: transparent;
	}
	.cena {
		position: absolute;
		inset: 0;
		transition: transform 0.18s ease;
	}
	.link:active .cena {
		transform: scale(0.975);
	}
	/* Objeto e número alinham pelo meio da cena (`utils/palcoDoInicio`). */
	.objeto {
		position: absolute;
		display: flex;
		transform-origin: 50% 70%;
		pointer-events: none;
	}
	.dados {
		position: absolute;
		bottom: 0;
		height: calc(var(--meio) * 2);
		display: flex;
		flex-direction: column;
		justify-content: center;
		/* O branco da linha é maior em cima dos algarismos que embaixo do rótulo. */
		padding-bottom: 5px;
		white-space: nowrap;
	}
	.numero {
		line-height: 0.9;
		font-weight: 600;
		letter-spacing: -0.02em;
		font-variant-numeric: tabular-nums;
	}
	.numero.atraso {
		color: var(--ds-color-danger-600);
	}
	.rotulo {
		font-size: 16px;
		line-height: 20px;
		color: var(--ds-color-neutral-600);
	}
	/* O corpo do número troca de uma vez, junto com os dígitos: aos poucos, "8" virando
	   "1.543" passaria por cima da seta. */
	.palco:global(.acomodando) .objeto,
	.palco:global(.acomodando) .dados {
		transition:
			left var(--acomodar) ease,
			bottom var(--acomodar) ease;
	}
	/* Longe do palco o objeto e o número se afastam; chegando, se juntam. Nunca
	   se cruzam, venha a página da direita ou da esquerda. */
	.palco:global(.movendo) .objeto {
		opacity: calc(1 - var(--d) * 0.85);
		transform: translate3d(calc(var(--d) * -30px), 0, 0) scale(calc(1 - var(--d) * 0.24));
		will-change: transform, opacity;
	}
	.palco:global(.movendo) .dados {
		opacity: calc(1 - var(--d) * 1.6);
		transform: translate3d(calc(var(--d) * 44px), 0, 0);
		will-change: transform, opacity;
	}

	/* Some junto com o dedo ao chegar na ponta, e não só no fim da troca. */
	.seta {
		position: absolute;
		z-index: 2;
		bottom: 0;
		width: 28px;
		height: calc(var(--meio) * 2);
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--ds-color-neutral-400);
		pointer-events: none;
	}
	.seta.esquerda {
		left: 0;
		opacity: min(1, var(--pos));
	}
	.seta.direita {
		right: 0;
		opacity: min(1, calc(3 - var(--pos)));
	}
	.seta svg {
		width: 9px;
		height: 16px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	/* Um convite só, na chegada, para quem ainda não deslizou. */
	.seta.convite svg {
		animation: convite 0.5s ease-in-out 1.5s 2;
	}
	@keyframes convite {
		50% {
			transform: translateX(5px);
		}
	}

	/* Por dentro: a faixa cortaria o contorno de fora. */
	.link:focus-visible,
	.seta:focus-visible {
		outline: 3px solid var(--ds-color-focus-ring);
		outline-offset: -3px;
	}
	@media (prefers-reduced-motion: reduce) {
		.seta.convite svg {
			animation: none;
		}
		.cena {
			transition: none;
		}
		.link:active .cena {
			transform: none;
		}
		.palco:global(.acomodando) .objeto,
		.palco:global(.acomodando) .dados {
			transition: none;
		}
		.palco:global(.movendo) .objeto,
		.palco:global(.movendo) .dados {
			opacity: 1;
			transform: none;
		}
	}
</style>
