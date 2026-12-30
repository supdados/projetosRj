/**
 * PDF em folhas, com o pdf.js. A leitura e o desenho rodam em dois workers deste documento, que são
 * encerrados ao fechar: um PDF que trave prende o worker, não a página.
 *
 * O pdf.js só roda o JavaScript de um PDF com o `sandbox` dele ligado, e ele nem é copiado para o
 * sistema. Formulário aparece como desenho; dos links, só os de internet e e-mail.
 */

import {
	AnnotationMode, GlobalWorkerOptions, PDFWorker, TextLayer, getDocument, version
} from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
import type { Folhas } from '../folhas';
import type { Medidas } from '../imagem';
import { FOLHAS_CSS, criarIsolada } from '../isolada';
import {
	COMANDOS_DA_PAGINA, DESENHO_MS, ESPERA_MS, PAGINAS_DO_PDF, PIXELS_DA_IMAGEM, TEXTOS_DA_PAGINA
} from '../limites';
import { SemPrevia } from '../recusa';
import { enderecoSeguro } from '../word/endereco';
import { PDF_CSS } from './pdfCss';

/** Copiados pelo build e servidos pelo `vite dev` (scripts/arquivos-do-pdfjs.js). */
const RECURSOS = `/_app/immutable/pdfjs-${version}/`;
/** De pontos do PDF para px da tela. */
const PX_POR_PONTO = 96 / 72;
/** Folha muito aproximada: acima disto o desenho é ampliado, e não refeito. */
const PIXELS_DO_DESENHO = 16_000_000;
const PAUSA_DA_APROXIMACAO_MS = 140;

const criarWorker = (nome: string): Worker =>
	new Worker(`${RECURSOS}${nome}.min.js`, { type: 'module' });

/** Um PDF aberto: as páginas dele e como fechar tudo. */
export interface PdfAberto {
	pdf: PDFDocumentProxy;
	/** Falha quando uma página pede desenho demais; aí os workers já foram encerrados. */
	excesso: Promise<never>;
	fechar: () => void;
}

/** O que o worker de leitura manda, só no que interessa aqui. */
interface PedacoDoDesenho {
	chunk?: { fnArray?: unknown[]; lastChunk?: boolean };
}

/**
 * Conta os comandos de desenho que passam do worker para a página. Um PDF de 1 MB pode trazer
 * milhões, e só recebê-los já ocuparia a página por segundos: passou do limite, `parar`.
 */
function vigiarDesenho(leitura: Worker, parar: () => void): Promise<never> {
	const excesso = new Promise<never>((_, falhou) => {
		let comandos = 0;
		leitura.addEventListener('message', ({ data }: MessageEvent<PedacoDoDesenho>) => {
			const quantos = data.chunk?.fnArray?.length ?? 0;
			comandos = data.chunk?.lastChunk ? 0 : comandos + quantos;
			if (comandos <= COMANDOS_DA_PAGINA) return;
			parar();
			falhou(new SemPrevia('grande', 'desenho do PDF'));
		});
	});
	excesso.catch(() => undefined); // quem abriu só a lê enquanto desenha
	return excesso;
}

function comPrazo<T>(promessa: Promise<T>, prazoMs = ESPERA_MS): Promise<T> {
	let relogio: ReturnType<typeof setTimeout>;
	const prazo = new Promise<never>((_, falhou) => {
		relogio = setTimeout(() => falhou(new SemPrevia('grande', 'PDF demorou')), prazoMs);
	});
	return Promise.race([promessa, prazo]).finally(() => clearTimeout(relogio));
}

export async function lerPdf(bytes: Uint8Array): Promise<PdfAberto> {
	const leitura = criarWorker('pdf.worker');
	const desenho = criarWorker('pdf.renderer');
	GlobalWorkerOptions.rendererPorts = [desenho];
	const worker = PDFWorker.create({ port: leitura });
	const tarefa = getDocument({
		data: bytes,
		worker,
		cMapUrl: `${RECURSOS}cmaps/`,
		standardFontDataUrl: `${RECURSOS}standard_fonts/`,
		wasmUrl: `${RECURSOS}wasm/`,
		useWasm: false,
		enableXfa: false,
		maxImageSize: PIXELS_DA_IMAGEM,
		verbosity: 0
	});
	GlobalWorkerOptions.rendererPorts = [];
	const parar = (): void => {
		leitura.terminate();
		desenho.terminate();
	};
	const excesso = vigiarDesenho(leitura, parar);
	const fechar = (): void => {
		void tarefa.destroy().catch(() => undefined);
		parar();
	};
	try {
		return { pdf: await comPrazo(tarefa.promise), excesso, fechar };
	} catch (erro) {
		fechar();
		if (erro instanceof SemPrevia) throw erro;
		const senha = (erro as Error | null)?.name === 'PasswordException';
		throw new SemPrevia(senha ? 'senha' : 'corrompido', String(erro));
	}
}

const medidasDe = (pagina: PDFPageProxy): Medidas => {
	const { width, height } = pagina.getViewport({ scale: PX_POR_PONTO });
	return { larg: Math.min(width, 8000), alt: Math.min(height, 20_000) };
};

/** Desenha a página numa tela nova, na escala pedida ou na maior que cabe. */
export async function desenharPagina(
	pagina: PDFPageProxy,
	escala: number,
	excesso: Promise<never>
): Promise<HTMLCanvasElement> {
	const { larg, alt } = medidasDe(pagina);
	const teto = Math.sqrt(PIXELS_DO_DESENHO / (larg * alt));
	const viewport = pagina.getViewport({ scale: PX_POR_PONTO * Math.min(escala, teto) });
	const canvas = document.createElement('canvas');
	canvas.width = Math.max(1, Math.floor(viewport.width));
	canvas.height = Math.max(1, Math.floor(viewport.height));
	const tarefa = pagina.render({ canvas, viewport, annotationMode: AnnotationMode.ENABLE });
	await comPrazo(Promise.race([tarefa.promise, excesso]), DESENHO_MS);
	return canvas;
}

type TextoDaPagina = Awaited<ReturnType<PDFPageProxy['getTextContent']>>;

/** O texto da página, ou `null` se for tanto que a seleção travaria; para de ler no limite. */
async function lerTexto(pagina: PDFPageProxy): Promise<TextoDaPagina | null> {
	const leitor = (pagina.streamTextContent() as ReadableStream<TextoDaPagina>).getReader();
	const texto: TextoDaPagina = { items: [], styles: {}, lang: null };
	for (;;) {
		const { done, value } = await leitor.read();
		if (done) return texto;
		texto.items.push(...value.items);
		Object.assign(texto.styles, value.styles);
		texto.lang ??= value.lang;
		if (texto.items.length <= TEXTOS_DA_PAGINA) continue;
		void leitor.cancel(new Error('Página com texto demais.')).catch(() => undefined);
		return null;
	}
}

class Folha {
	readonly no = document.createElement('div');
	medidas: Medidas;
	readonly #aberto: PdfAberto;
	readonly #numero: number;
	#pagina: PDFPageProxy | null = null;
	#escala = 0;
	#pedido = 0;
	#relogio: ReturnType<typeof setTimeout> | undefined;
	#comTexto = false;
	aVista = false;

	constructor(aberto: PdfAberto, numero: number, medidas: Medidas) {
		this.#aberto = aberto;
		this.#numero = numero;
		this.medidas = medidas;
		this.no.className = 'folha';
	}

	/** Muda o tamanho na hora e refaz o desenho quando a aproximação parar. */
	escalar(z: number): void {
		this.no.style.width = `${this.medidas.larg * z}px`;
		this.no.style.height = `${this.medidas.alt * z}px`;
		this.no.style.setProperty('--total-scale-factor', String(z * PX_POR_PONTO));
		clearTimeout(this.#relogio);
		if (this.aVista) this.#relogio = setTimeout(() => void this.desenhar(z), PAUSA_DA_APROXIMACAO_MS);
	}

	async desenhar(z: number): Promise<void> {
		const escala = z * Math.min(devicePixelRatio, 3);
		if (escala === this.#escala) return;
		this.#escala = escala;
		const pedido = ++this.#pedido;
		this.#pagina ??= await this.#aberto.pdf.getPage(this.#numero);
		const canvas = await desenharPagina(this.#pagina, escala, this.#aberto.excesso);
		if (pedido !== this.#pedido) return;
		this.no.querySelector('canvas')?.remove();
		this.no.prepend(canvas);
		if (!this.#comTexto) await this.#porTexto(this.#pagina);
	}

	/** Longe da vista, a página devolve a memória do desenho. */
	soltar(): void {
		this.#pedido++;
		this.#escala = 0;
		this.no.querySelector('canvas')?.remove();
	}

	async #porTexto(pagina: PDFPageProxy): Promise<void> {
		this.#comTexto = true;
		const viewport = pagina.getViewport({ scale: PX_POR_PONTO });
		const [texto, notas] = await Promise.all([lerTexto(pagina), pagina.getAnnotations()]);
		if (texto) {
			const container = document.createElement('div');
			container.className = 'textLayer';
			this.no.append(container);
			await new TextLayer({ textContentSource: texto, container, viewport }).render();
		}
		for (const nota of notas.slice(0, 500)) {
			const destino = nota.subtype === 'Link' && enderecoSeguro(String(nota.url ?? ''));
			if (!destino) continue;
			const [x1, y1, x2, y2] = nota.rect as number[];
			const de = viewport.convertToViewportPoint(x1, y1);
			this.no.append(this.#link(destino, [...de, ...viewport.convertToViewportPoint(x2, y2)]));
		}
	}

	#link(destino: string, [x1, y1, x2, y2]: number[]): HTMLElement {
		const { larg, alt } = this.medidas;
		const link = document.createElement('a');
		Object.assign(link, { href: destino, target: '_blank', rel: 'noopener noreferrer nofollow', title: destino });
		link.setAttribute('aria-label', destino);
		Object.assign(link.style, {
			left: `${(Math.min(x1, x2) / larg) * 100}%`,
			top: `${(Math.min(y1, y2) / alt) * 100}%`,
			width: `${(Math.abs(x2 - x1) / larg) * 100}%`,
			height: `${(Math.abs(y2 - y1) / alt) * 100}%`
		});
		return link;
	}
}

/** Desenha as páginas conforme chegam perto da vista. */
function vigiar(folhas: Folha[], palco: HTMLElement, zAtual: () => number): IntersectionObserver {
	const porNo = new Map(folhas.map((folha) => [folha.no as Element, folha]));
	const olho = new IntersectionObserver(
		(entradas) => {
			for (const { target, isIntersecting } of entradas) {
				const folha = porNo.get(target);
				if (!folha) continue;
				folha.aVista = isIntersecting;
				if (isIntersecting) void folha.desenhar(zAtual()).catch(() => undefined);
				else folha.soltar();
			}
		},
		{ root: palco, rootMargin: '100% 0px' }
	);
	folhas.forEach((folha) => olho.observe(folha.no));
	return olho;
}

/** As medidas das outras páginas chegam depois; até lá valem as da primeira. */
async function acertarMedidas(pdf: PDFDocumentProxy, folhas: Folha[], mudou: () => void): Promise<void> {
	let diferentes = false;
	for (let i = 1; i < folhas.length; i++) {
		const medidas = medidasDe(await pdf.getPage(i + 1));
		const { larg, alt } = folhas[i].medidas;
		if (Math.abs(larg - medidas.larg) < 1 && Math.abs(alt - medidas.alt) < 1) continue;
		folhas[i].medidas = medidas;
		diferentes = true;
	}
	if (diferentes) mudou();
}

export interface FolhasDoPdf extends Folhas {
	total: number;
}

/** `zInicial` deixa a primeira página já desenhada no tamanho em que ela vai aparecer. */
export async function abrirPdf(
	bytes: Uint8Array,
	palco: HTMLElement,
	zInicial: (primeira: Medidas) => number
): Promise<FolhasDoPdf> {
	const aberto = await lerPdf(bytes);
	const { pdf, fechar } = aberto;
	try {
		const primeira = medidasDe(await comPrazo(pdf.getPage(1)));
		const quantas = Math.min(pdf.numPages, PAGINAS_DO_PDF);
		const folhas = Array.from({ length: quantas }, (_, i) => new Folha(aberto, i + 1, { ...primeira }));
		const { host, raiz } = criarIsolada(FOLHAS_CSS + PDF_CSS);
		raiz.append(...folhas.map((folha) => folha.no));
		let z = zInicial(primeira);
		const medidas = folhas.map((folha) => folha.medidas);
		const escalar = (novo: number): void => {
			z = novo;
			folhas.forEach((folha) => folha.escalar(z));
		};
		escalar(z);
		await folhas[0].desenhar(z);
		folhas[0].aVista = true;
		const olho = vigiar(folhas, palco, () => z);
		void acertarMedidas(pdf, folhas, () => {
			folhas.forEach((folha, i) => (medidas[i] = folha.medidas));
			escalar(z);
		}).catch(() => undefined);
		return {
			host,
			pecas: folhas.map((folha) => folha.no),
			medidas,
			total: pdf.numPages,
			escalar,
			fechar: () => {
				olho.disconnect();
				fechar();
				host.remove();
			}
		};
	} catch (erro) {
		fechar();
		throw erro;
	}
}
