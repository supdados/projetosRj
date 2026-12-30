/**
 * O documento aberto na janela: baixa, abre, aproxima e troca de página ou aba. O estado é reativo;
 * o que está no palco é montado à mão, porque vem de bibliotecas que escrevem direto na página.
 *
 * Exemplo:
 *   const leitor = new Leitor({ aoAbrir: porMiniaturaQueFalta });
 *   leitor.ligar({ palco, mesa, bancada });
 *   leitor.abre(documento);
 */

import { tick } from 'svelte';
import type { DocumentoDoProjeto } from '../tipos';
import { NOTA_DA_ABA, abrirConteudo, baixarArquivo, formaEsperada } from './abrirConteudo';
import type { Conteudo, Forma } from './abrirConteudo';
import type { Medidas } from './imagem';
import { motivoDe } from './recusa';
import type { Motivo } from './recusa';

const NIVEIS = [0.1, 0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4];
const BORDA = 32;
const A4: Medidas = { larg: 794, alt: 1123 };
/** Canto e tamanho do pedaço da planilha que a miniatura mostra. */
const PLANILHA: Medidas & { left: number; top: number } = { larg: 780, alt: 585, left: 44, top: 24 };

export type Ajuste = 'largura' | 'pagina';
export type Caixa = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;
interface Partes {
	palco: HTMLElement;
	mesa: HTMLElement;
	bancada: HTMLElement;
}
interface Opcoes {
	/** Depois de abrir sem erro. */
	aoAbrir?: (documento: DocumentoDoProjeto) => void;
	/** O servidor respondeu 404: excluído, sem acesso ou sem o arquivo. */
	aoSumir?: (documento: DocumentoDoProjeto) => void;
	/** A sessão venceu. */
	aoVencerSessao?: () => void;
}

const calmo = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Folha com a miniatura ampliada, no lugar do documento enquanto ele abre. */
function criarEspera(documento: DocumentoDoProjeto): HTMLElement {
	const folha = document.createElement('div');
	folha.className = 'espera';
	if (!documento.url_miniatura) return folha;
	const imagem = new Image();
	Object.assign(imagem, { src: documento.url_miniatura, alt: '', draggable: false });
	folha.append(imagem);
	return folha;
}

export class Leitor {
	doc = $state.raw<DocumentoDoProjeto | null>(null);
	estado = $state<'vazio' | 'abrindo' | 'pronto' | 'sem'>('vazio');
	motivo = $state<Motivo>('formato');
	forma = $state<Forma>('nada');
	z = $state(1);
	ajuste = $state<Ajuste | null>('largura');
	pagina = $state(0);
	paginas = $state(0);
	abas = $state.raw<string[]>([]);
	aba = $state(0);
	nota = $state('');

	readonly #op: Opcoes;
	#partes: Partes | null = null;
	#conteudo = $state.raw<Conteudo | null>(null);
	#espera: HTMLElement | null = null;
	#medidas: Medidas = A4;
	#pedido: AbortController | null = null;
	#quadro = 0;
	#indo: number | null = null;
	#tempo: ReturnType<typeof setTimeout> | undefined;
	#segura: Promise<void> | null = null;
	/** A aba em que cada planilha ficou. */
	readonly #lembradas = new Map<number, number>();

	constructor(op: Opcoes = {}) {
		this.#op = op;
	}

	ligar(partes: Partes): () => void {
		this.#partes = partes;
		const { palco } = partes;
		const tamanho = new ResizeObserver(() => this.#reajustar());
		tamanho.observe(palco);
		const rodinha = (evento: WheelEvent): void => this.#rodinha(evento);
		palco.addEventListener('wheel', rodinha, { passive: false });
		return () => {
			tamanho.disconnect();
			palco.removeEventListener('wheel', rodinha);
			this.abre(null);
			this.#partes = null;
		};
	}

	get #palco(): HTMLElement {
		if (!this.#partes) throw new Error('Leitor usado antes de ligar().');
		return this.#partes.palco;
	}

	/** As folhas (ou a imagem) no palco; enquanto abre, a folha de espera. */
	get pecas(): HTMLElement[] {
		const conteudo = this.#conteudo;
		if (conteudo?.forma === 'folhas') return conteudo.folhas.pecas;
		if (conteudo?.forma === 'imagem') return [conteudo.imagem];
		return this.#espera ? [this.#espera] : [];
	}

	/** Folha mais alta que larga: "Ajustar" alterna entre a largura e a página inteira. */
	get emPe(): boolean {
		return this.forma === 'folhas' && this.#medidas.larg < this.#medidas.alt;
	}

	/** A troca da espera pelo documento aguarda a janela parar de se mexer. */
	segurar(): () => void {
		let soltar = (): void => undefined;
		this.#segura = new Promise((pronto) => (soltar = pronto));
		return () => {
			this.#segura = null;
			soltar();
		};
	}

	abre(doc: DocumentoDoProjeto | null): void {
		if (doc && doc.id === this.doc?.id && this.estado !== 'sem') return;
		this.#limpar();
		this.doc = doc;
		if (!doc || !this.#partes) return void (this.estado = 'vazio');
		this.forma = formaEsperada(doc.nome);
		if (this.forma === 'nada') return this.#semPrevia('formato');
		this.estado = 'abrindo';
		this.#porEspera(doc);
		this.#pedido = new AbortController();
		void this.#abrir(doc, this.#pedido.signal);
	}

	tentarDeNovo(): void {
		this.abre(this.doc);
	}

	#limpar(): void {
		cancelAnimationFrame(this.#quadro);
		this.#pedido?.abort();
		if (this.#conteudo) fechar(this.#conteudo);
		this.#espera?.remove();
		this.#conteudo = this.#espera = null;
		this.#indo = null;
		this.#medidas = A4;
		this.pagina = this.paginas = this.aba = 0;
		this.abas = [];
		this.nota = '';
		this.ajuste = 'largura';
		this.#partes?.palco.classList.remove('pega');
		this.#partes?.palco.scrollTo(0, 0);
	}

	#semPrevia(motivo: Motivo): void {
		this.#espera?.remove();
		this.#espera = null;
		this.motivo = motivo;
		this.estado = 'sem';
	}

	/** O tamanho da espera vem da proporção da miniatura; sem ela, uma folha A4 em branco. */
	#porEspera(doc: DocumentoDoProjeto): void {
		const [larg, alt] = doc.medidas_da_miniatura ?? [A4.larg, A4.alt];
		// Imagem pequena não é ampliada depois de aberta; a espera supõe uma grande.
		const base = this.forma === 'imagem' ? 4000 : larg > alt ? 1123 : 794;
		this.#medidas = this.forma === 'planilha' ? PLANILHA : { larg: base, alt: (base * alt) / larg };
		this.#espera = criarEspera(doc);
		this.#partes?.mesa.append(this.#espera);
		this.#aplicar(this.#zDoAjuste());
	}

	async #abrir(doc: DocumentoDoProjeto, sinal: AbortSignal): Promise<void> {
		const partes = this.#partes;
		if (!partes) return;
		try {
			const resposta = await baixarArquivo(doc.url, sinal);
			const conteudo = await abrirConteudo(doc, resposta, {
				palco: partes.palco,
				bancada: partes.bancada,
				zInicial: (primeira) => this.#zPara(primeira),
				sinal
			});
			if (sinal.aborted) return fechar(conteudo);
			const cortada = conteudo.forma === 'planilha' && (await this.#primeiraAba(doc, conteudo));
			await this.#segura;
			if (sinal.aborted) return fechar(conteudo);
			await this.#instalar(conteudo, cortada);
			this.#op.aoAbrir?.(doc);
		} catch (erro) {
			if (sinal.aborted) return;
			await this.#segura;
			if (sinal.aborted) return;
			this.#semPrevia(motivoDe(erro));
			if (this.motivo === 'indisponivel') this.#op.aoSumir?.(doc);
			if (this.motivo === 'sessao') this.#op.aoVencerSessao?.();
		}
	}

	async #primeiraAba(
		doc: DocumentoDoProjeto,
		{ planilha }: Extract<Conteudo, { forma: 'planilha' }>
	): Promise<boolean> {
		this.abas = planilha.abas;
		this.aba = Math.min(this.#lembradas.get(doc.id) ?? 0, planilha.abas.length - 1);
		return planilha.mostrar(this.aba);
	}

	async #instalar(conteudo: Conteudo, cortada: boolean): Promise<void> {
		const { mesa } = this.#partes ?? {};
		if (!mesa) return fechar(conteudo);
		this.#espera?.remove();
		this.#espera = null;
		this.#conteudo = conteudo;
		this.nota = cortada ? NOTA_DA_ABA : (conteudo.nota ?? '');
		if (conteudo.forma === 'folhas') this.#medidas = conteudo.folhas.medidas[0];
		if (conteudo.forma === 'imagem') this.#medidas = conteudo.medidas;
		this.paginas = conteudo.forma === 'folhas' ? this.pecas.length : 0;
		mesa.append(elementoDe(conteudo));
		this.estado = 'pronto';
		// A barra do pé aparece com o documento e muda a altura do palco.
		await tick();
		this.#aplicar(this.#zDoAjuste());
	}

	/** De onde a miniatura sai e para onde volta. */
	alvo(): Caixa | null {
		if (this.forma === 'planilha') {
			const { left, top } = this.#palco.getBoundingClientRect();
			const { z } = this;
			return {
				left: left + PLANILHA.left * z - this.#palco.scrollLeft,
				top: top + PLANILHA.top * z - this.#palco.scrollTop,
				width: PLANILHA.larg * z,
				height: PLANILHA.alt * z
			};
		}
		return this.pecas[this.pagina]?.getBoundingClientRect() ?? null;
	}

	// --- Aproximação ----------------------------------------------------------------

	#reajustar(): void {
		if (this.estado === 'abrindo' || this.estado === 'pronto') {
			this.#aplicar(this.ajuste ? this.#zDoAjuste() : this.z);
		}
	}

	#zPara({ larg, alt }: Medidas): number {
		const palco = this.#palco;
		const l = Math.max(0.05, (palco.clientWidth - BORDA * 2) / larg);
		const a = Math.max(0.05, (palco.clientHeight - BORDA * 2) / alt);
		if (this.forma === 'imagem') return Math.min(l, a, 1);
		if (this.ajuste === 'pagina' || larg > alt) return Math.min(l, a);
		return Math.min(l, palco.clientWidth > 1400 ? 1.25 : 1);
	}

	#zDoAjuste(): number {
		return this.forma === 'planilha' ? 1 : this.#zPara(this.#medidas);
	}

	#aplicar(z: number): void {
		this.z = z;
		const conteudo = this.#conteudo;
		const { larg, alt } = this.#medidas;
		if (conteudo?.forma === 'folhas') conteudo.folhas.escalar(z);
		else if (conteudo?.forma === 'planilha') this.#encherPlanilha();
		else if (this.pecas[0]) {
			Object.assign(this.pecas[0].style, { width: `${larg * z}px`, height: `${alt * z}px` });
		}
		const palco = this.#palco;
		const sobra = larg * z > palco.clientWidth || alt * z > palco.clientHeight;
		palco.classList.toggle('pega', conteudo?.forma === 'imagem' && sobra);
		this.marcarPagina();
	}

	#encherPlanilha(): void {
		if (this.#conteudo?.forma !== 'planilha') return;
		const { clientWidth: larg, clientHeight: alt, scrollTop: topo } = this.#palco;
		this.#conteudo.planilha.encher({ larg, alt, topo }, this.z);
	}

	aoRolar(): void {
		this.#encherPlanilha();
		this.marcarPagina();
	}

	/** Aproxima com o ponto (px, py) do palco parado no lugar. */
	zoom(z: number, ajuste: Ajuste | null = null, ponto?: [number, number], suave = true): void {
		if (this.estado !== 'pronto') return;
		this.ajuste = ajuste;
		const palco = this.#palco;
		const [px, py] = ponto ?? [palco.clientWidth / 2, palco.clientHeight / 2];
		const de = this.z;
		const para = Math.min(4, Math.max(0.1, z));
		cancelAnimationFrame(this.#quadro);
		const passo = (v: number): void => {
			const k = v / this.z;
			const [x, y] = [palco.scrollLeft + px, palco.scrollTop + py];
			this.#aplicar(v);
			palco.scrollTo(x * k - px, y * k - py);
		};
		if (!suave || calmo() || Math.abs(para - de) < 0.001) return passo(para);
		const t0 = performance.now();
		const anda = (t: number): void => {
			const k = Math.min(1, Math.max(0, t - t0) / 170);
			passo(de + (para - de) * (1 - (1 - k) ** 3));
			if (k < 1) this.#quadro = requestAnimationFrame(anda);
		};
		this.#quadro = requestAnimationFrame(anda);
	}

	passo(n: 1 | -1): void {
		const i =
			n > 0
				? NIVEIS.findIndex((v) => v > this.z + 0.005)
				: NIVEIS.findLastIndex((v) => v < this.z - 0.005);
		if (i >= 0) this.zoom(NIVEIS[i]);
	}

	/** Nas folhas, largura ou página inteira. No resto, volta ao ajuste; já ajustado, vai a 100%. */
	alternar(): void {
		if (this.emPe) {
			const { pagina } = this;
			this.ajuste = this.ajuste === 'pagina' ? 'largura' : 'pagina';
			this.zoom(this.#zDoAjuste(), this.ajuste, undefined, false);
			return this.vaPara(pagina, false);
		}
		const auto = this.#zDoAjuste();
		if (Math.abs(this.z - auto) < 0.005) this.zoom(1);
		else this.zoom(auto, 'largura');
	}

	#rodinha(evento: WheelEvent): void {
		if (!evento.ctrlKey && !evento.metaKey) return;
		evento.preventDefault();
		const r = this.#palco.getBoundingClientRect();
		const ponto: [number, number] = [evento.clientX - r.left, evento.clientY - r.top];
		this.zoom(this.z * Math.exp(-evento.deltaY * 0.01), null, ponto, false);
	}

	/** Imagem maior que o palco é arrastada com o mouse. */
	arrastar(evento: PointerEvent): void {
		const palco = this.#palco;
		if (evento.button || !palco.classList.contains('pega')) return;
		const [x, y, l, t] = [evento.clientX, evento.clientY, palco.scrollLeft, palco.scrollTop];
		const mover = (m: PointerEvent): void => palco.scrollTo(l + x - m.clientX, t + y - m.clientY);
		const parar = (): void => {
			palco.classList.remove('pegando');
			removeEventListener('pointermove', mover);
			['pointerup', 'pointercancel'].forEach((fim) => removeEventListener(fim, parar));
		};
		palco.classList.add('pegando');
		addEventListener('pointermove', mover);
		['pointerup', 'pointercancel'].forEach((fim) => addEventListener(fim, parar));
	}

	// --- Páginas e abas ----------------------------------------------------------------

	marcarPagina(): void {
		if (this.paginas < 2) return;
		const palco = this.#palco;
		const { top, height } = palco.getBoundingClientRect();
		const meio = top + height * 0.4;
		const noFim =
			palco.scrollTop > 0 && palco.scrollTop + palco.clientHeight >= palco.scrollHeight - 2;
		const n = this.pecas.findIndex((folha) => folha.getBoundingClientRect().bottom > meio);
		this.pagina = this.#indo ?? (n < 0 || noFim ? this.paginas - 1 : n);
	}

	vaPara(n: number, suave = true): void {
		const alvo = Math.min(this.pecas.length - 1, Math.max(0, n));
		const folha = this.pecas[alvo];
		if (!folha) return;
		const palco = this.#palco;
		const y = palco.scrollTop + folha.getBoundingClientRect().top - palco.getBoundingClientRect().top;
		const sobra = Math.max(20, (palco.clientHeight - folha.offsetHeight) / 2);
		const anda = suave && !calmo();
		clearTimeout(this.#tempo);
		this.#indo = alvo;
		this.#tempo = setTimeout(() => (this.#indo = null), anda ? 600 : 60);
		palco.scrollTo({ top: y - sobra, behavior: anda ? 'smooth' : 'instant' });
		this.marcarPagina();
	}

	folhear(n: 1 | -1): void {
		if (this.forma === 'folhas') this.vaPara(this.pagina + n);
		else if (this.forma === 'planilha') void this.trocarAba(this.aba + n);
	}

	async trocarAba(n: number): Promise<void> {
		const conteudo = this.#conteudo;
		if (conteudo?.forma !== 'planilha' || !this.abas[n] || n === this.aba) return;
		const anterior = this.aba;
		this.aba = n;
		if (this.doc) this.#lembradas.set(this.doc.id, n);
		try {
			const cortada = await conteudo.planilha.mostrar(n);
			if (this.#conteudo !== conteudo || this.aba !== n) return;
			this.nota = cortada ? NOTA_DA_ABA : '';
			this.#palco.scrollTo(0, 0);
			this.#aplicar(this.z);
		} catch (erro) {
			if (this.#conteudo !== conteudo) return;
			if (this.doc) this.#lembradas.set(this.doc.id, anterior);
			fechar(conteudo);
			this.#conteudo = null;
			this.#semPrevia(motivoDe(erro));
		}
	}

	/** Teclas do leitor; `true` quando a tecla foi usada. */
	tecla(evento: KeyboardEvent): boolean {
		if (this.estado !== 'pronto') return false;
		const { key } = evento;
		if (key === '+' || key === '=') this.passo(1);
		else if (key === '-') this.passo(-1);
		else if (key === '0') {
			this.ajuste = 'largura';
			this.zoom(this.#zDoAjuste(), 'largura');
		} else if (evento.metaKey || evento.ctrlKey || evento.altKey) return false;
		else if (key === 'ArrowRight') this.folhear(1);
		else if (key === 'ArrowLeft') this.folhear(-1);
		else if (key === 'PageDown' || (key === ' ' && !evento.shiftKey)) this.#rolar(0.85);
		else if (key === 'PageUp' || key === ' ') this.#rolar(-0.85);
		else return false;
		return true;
	}

	#rolar(quanto: number): void {
		const palco = this.#palco;
		palco.scrollBy({ top: palco.clientHeight * quanto, behavior: calmo() ? 'instant' : 'smooth' });
	}
}

function elementoDe(conteudo: Conteudo): HTMLElement {
	if (conteudo.forma === 'folhas') return conteudo.folhas.host;
	return conteudo.forma === 'planilha' ? conteudo.planilha.host : conteudo.imagem;
}

function fechar(conteudo: Conteudo): void {
	if (conteudo.forma === 'folhas') conteudo.folhas.fechar();
	else if (conteudo.forma === 'planilha') conteudo.planilha.fechar();
	else conteudo.imagem.remove();
}
