/** Um .docx → folhas. O worker abre e desenha; a página só monta, em fatias, e divide em folhas. */

import carlitoItalico from '@fontsource/carlito/files/carlito-latin-400-italic.woff2?url';
import carlito from '@fontsource/carlito/files/carlito-latin-400-normal.woff2?url';
import carlitoNegritoItalico from '@fontsource/carlito/files/carlito-latin-700-italic.woff2?url';
import carlitoNegrito from '@fontsource/carlito/files/carlito-latin-700-normal.woff2?url';
import type { Folhas } from '../folhas';
import type { Medidas } from '../imagem';
import { FOLHAS_CSS, criarIsolada } from '../isolada';
import { PECAS_REPETIDAS } from '../limites';
import { SemPrevia } from '../recusa';
import { Trabalhador } from '../trabalhador';
import type { DesenhoEmDados } from './desenharWord';
import { montarDesenho } from './montarDesenho';
import { paginar } from './paginar';
import { WORD_CSS } from './wordCss';

/** Papel maior que isto não existe no Word; é documento feito para travar. */
const MAIOR_PAPEL = 5000;

/** Calibri é a letra padrão do Word e nem toda máquina tem: a Carlito ocupa o mesmo espaço. */
const FONTES = [
	[carlito, '400', 'normal'],
	[carlitoItalico, '400', 'italic'],
	[carlitoNegrito, '700', 'normal'],
	[carlitoNegritoItalico, '700', 'italic']
] as const;
let comFontes = false;

function porFontes(): void {
	if (comFontes) return;
	comFontes = true;
	for (const [url, weight, style] of FONTES) {
		const local = weight === '700' ? 'Calibri Bold' : 'Calibri';
		const origem = style === 'normal' ? `local("${local}"), url("${url}")` : `url("${url}")`;
		document.fonts.add(new FontFace('Calibri', origem, { weight, style, display: 'swap' }));
	}
}

/** O desenho já aprovado pelo worker; nada do arquivo chega à página antes disso. */
export async function pedirDesenho(bytes: Uint8Array, sinal?: AbortSignal): Promise<DesenhoEmDados> {
	const worker = new Worker(new URL('./word.worker.ts', import.meta.url), { type: 'module' });
	const trabalhador = new Trabalhador<Uint8Array>(worker);
	const parar = (): void => trabalhador.fechar();
	sinal?.addEventListener('abort', parar, { once: true });
	try {
		return await trabalhador.pedir<DesenhoEmDados>(bytes);
	} finally {
		sinal?.removeEventListener('abort', parar);
		trabalhador.fechar();
	}
}

/** Menor que isto não é papel: sai o que o arquivo diz e fica o A4 do `WORD_CSS`. */
const MENOR_PAPEL = 100;

function porPapelPadrao(secao: HTMLElement): void {
	const { width, minHeight } = getComputedStyle(secao);
	if (parseFloat(width) < MENOR_PAPEL) secao.style.width = '';
	if (!(parseFloat(minHeight) >= MENOR_PAPEL)) secao.style.minHeight = '';
}

/** Cada `section` do documento vira uma folha do leitor, sem sair da capa: a numeração depende dela. */
function emFolhas(capa: HTMLElement): { pecas: HTMLElement[]; medidas: Medidas[] } {
	const orcamento = { pecas: PECAS_REPETIDAS };
	const secoes = [...capa.querySelectorAll<HTMLElement>(':scope>section')];
	secoes.forEach(porPapelPadrao);
	const papeis = secoes.flatMap((secao) => paginar(secao, orcamento));
	const medidas = papeis.map((papel) => ({ larg: papel.offsetWidth, alt: papel.offsetHeight }));
	if (medidas.length === 0) throw new SemPrevia('corrompido', 'Word sem página');
	if (medidas.some(({ larg, alt }) => larg > MAIOR_PAPEL || alt > MAIOR_PAPEL * 20)) {
		throw new SemPrevia('grande', 'papel do Word');
	}
	const pecas = papeis.map((papel) => {
		const folha = document.createElement('div');
		folha.className = 'folha';
		papel.replaceWith(folha);
		papel.classList.add('papel');
		folha.append(papel);
		return folha;
	});
	return { pecas, medidas };
}

function irParaAncora(raiz: ShadowRoot, evento: Event): void {
	const destino = (evento.target as Element | null)?.closest?.('[data-ancora]');
	const tecla = (evento as KeyboardEvent).key;
	if (!destino || (tecla && tecla !== 'Enter')) return;
	raiz.getElementById(destino.getAttribute('data-ancora') ?? '')?.scrollIntoView({ block: 'start' });
}

export interface FolhasDoWord extends Folhas {
	faltam: string[];
}

export async function abrirWord(
	bytes: Uint8Array,
	bancada: HTMLElement,
	sinal: AbortSignal
): Promise<FolhasDoWord> {
	porFontes();
	const desenho = await pedirDesenho(bytes, sinal);
	const { css, corpo } = await montarDesenho(desenho, sinal);
	const { host, raiz } = criarIsolada(`${css}${WORD_CSS}${FOLHAS_CSS}`);
	raiz.append(corpo);
	await document.fonts.load('15px Calibri').catch(() => undefined);
	sinal.throwIfAborted();
	bancada.append(host);
	try {
		const { pecas, medidas } = emFolhas(corpo);
		raiz.addEventListener('click', (evento) => irParaAncora(raiz, evento));
		raiz.addEventListener('keydown', (evento) => irParaAncora(raiz, evento));
		const escalar = (z: number): void => {
			pecas.forEach((folha, i) => {
				folha.style.width = `${medidas[i].larg * z}px`;
				folha.style.height = `${medidas[i].alt * z}px`;
				(folha.firstElementChild as HTMLElement).style.transform = z === 1 ? '' : `scale(${z})`;
			});
		};
		const { faltam } = desenho;
		return { host, pecas, medidas, faltam, escalar, fechar: () => host.remove() };
	} catch (erro) {
		host.remove();
		throw erro;
	}
}
