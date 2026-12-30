/** A primeira página de um PDF, Word, Excel ou TXT, desenhada pequena para virar miniatura. */

import { extensaoDe } from '../arquivos';
import { fotografar } from './fotografar';
import { TEXTO_CSS, papelDeTexto } from './texto';
import type { PecaDoDesenho } from './word/pecas';

const A4 = { larg: 794, alt: 1123 };
/** Mais que isto não cabe na primeira página, e pesaria na foto. */
const BLOCOS_DA_PAGINA = 80;
const LETRAS_DA_PAGINA = 6000;

/** Quanto encolher para o lado maior ficar com `lado` px. */
const escalaPara = (lado: number, larg: number, alt: number): number => lado / Math.max(larg, alt);

async function doPdf(bytes: Uint8Array, lado: number): Promise<HTMLCanvasElement> {
	const { desenharPagina, lerPdf } = await import('./pdf/abrirPdf');
	const { pdf, excesso, fechar } = await lerPdf(bytes);
	try {
		const pagina = await pdf.getPage(1);
		const { width, height } = pagina.getViewport({ scale: 96 / 72 });
		return await desenharPagina(pagina, escalaPara(lado, width, height), excesso);
	} finally {
		fechar();
	}
}

/** Só a primeira folha e os primeiros blocos dela: o resto nem é montado. */
function soOComeco(capa: PecaDoDesenho): PecaDoDesenho {
	const folha = capa.filhos.find((no): no is PecaDoDesenho => typeof no !== 'string');
	if (!folha) return capa;
	const filhos = folha.filhos.map((no) =>
		typeof no !== 'string' && no.nome === 'article'
			? { ...no, filhos: no.filhos.slice(0, BLOCOS_DA_PAGINA) }
			: no
	);
	return { ...capa, filhos: [{ ...folha, filhos }] };
}

async function doWord(bytes: Uint8Array, lado: number): Promise<HTMLCanvasElement> {
	const { pedirDesenho } = await import('./word/abrirWord');
	const { montarDesenho } = await import('./word/montarDesenho');
	const { WORD_CSS } = await import('./word/wordCss');
	const desenho = await pedirDesenho(bytes);
	const { css, corpo } = await montarDesenho({ ...desenho, capa: soOComeco(desenho.capa) });
	const folha = corpo.querySelector<HTMLElement>(':scope>section');
	const px = (valor = '', padrao: number): number => {
		const lido = parseFloat(valor) * (valor.endsWith('pt') ? 96 / 72 : 1);
		return lido > 50 && lido < 5000 ? lido : padrao;
	};
	const papel = { larg: px(folha?.style.width, A4.larg), alt: px(folha?.style.minHeight, A4.alt) };
	return fotografar(corpo, css + WORD_CSS, papel, escalaPara(lado, papel.larg, papel.alt));
}

async function daPlanilha(bytes: Uint8Array, lado: number): Promise<HTMLCanvasElement> {
	const { VISTA_DA_MINIATURA: vista, gradeDaMiniatura } = await import('./planilha/abrirPlanilha');
	const { GRADE_CSS } = await import('./planilha/gradeCss');
	const grade = await gradeDaMiniatura(bytes);
	return fotografar(grade, GRADE_CSS, vista, escalaPara(lado, vista.larg, vista.alt));
}

function doTexto(bytes: Uint8Array, lado: number): Promise<HTMLCanvasElement> {
	const comeco = bytes.subarray(0, LETRAS_DA_PAGINA * 4);
	let texto = new TextDecoder().decode(comeco);
	// Cortar no meio de uma letra dá um só "\ufffd", no fim; vários são TXT antigo do Windows.
	if (texto.slice(0, -1).includes('\ufffd')) texto = new TextDecoder('windows-1252').decode(comeco);
	const papel = papelDeTexto(texto.slice(0, LETRAS_DA_PAGINA));
	return fotografar(papel, TEXTO_CSS, A4, escalaPara(lado, A4.larg, A4.alt));
}

/** `null` para os tipos sem prévia. Erro sobe: quem chama fica com o desenho do tipo. */
export async function desenharPrimeiraPagina(
	nome: string,
	bytes: Uint8Array,
	lado: number
): Promise<HTMLCanvasElement | null> {
	const extensao = extensaoDe(nome);
	if (extensao === 'pdf') return doPdf(bytes, lado);
	if (extensao === 'docx') return doWord(bytes, lado);
	if (extensao === 'xlsx') return daPlanilha(bytes, lado);
	return extensao === 'txt' ? doTexto(bytes, lado) : null;
}
