import { trocarSimbolos } from './simbolos';

/** O CSS que um documento pode usar. Recebe o texto já normalizado pelo navegador. */

const PROPRIEDADES = new RegExp(
	`^(?:${[
		'--docx-[\\w-]+', 'color', 'opacity', 'fill', 'stroke(?:-[\\w-]+)?',
		'background(?:-(?:color|position|size|repeat|clip))?',
		'(?:border|font|margin|padding|flex|list-style|columns?|counter|text|word|align|white-space)(?:-[\\w-]+)?',
		'(?:min-|max-)?(?:width|height)', 'line-height', 'letter-spacing', 'vertical-align',
		'display', 'position', 'inset', 'left', 'top', 'right', 'bottom', 'float', 'clear', 'z-index',
		'overflow', 'overflow-wrap', 'content', 'transform(?:-origin)?', 'clip-path', 'table-layout',
		'direction', 'writing-mode', 'hyphens', 'justify-content', 'box-sizing'
	].join('|')})$`
);
/** Funções que buscam alguma coisa, e as que leem a página. */
const BUSCA = /(?:url|image|image-set|src|element|paint|cross-fade|attr|env)\s*\(/i;
/** Marcador de lista em imagem: vem dentro do próprio documento. */
const IMAGEM_EMBUTIDA = /^url\(["']?data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/=]+["']?\)$/i;

/** Corta em `;` fora de aspas e de parênteses. */
export function declaracoes(css: string): [string, string][] {
	const saida: [string, string][] = [];
	let aspas = '';
	let fundo = 0;
	let de = 0;
	const guardar = (ate: number): void => {
		const pedaco = css.slice(de, ate);
		const corte = pedaco.indexOf(':');
		if (corte > 0) saida.push([pedaco.slice(0, corte).trim(), pedaco.slice(corte + 1).trim()]);
		de = ate + 1;
	};
	for (let i = 0; i < css.length; i++) {
		const letra = css[i];
		if (letra === '\\') i++;
		else if (aspas) aspas = letra === aspas ? '' : aspas;
		else if (letra === '"' || letra === "'") aspas = letra;
		else if (letra === '(') fundo++;
		else if (letra === ')') fundo--;
		else if (letra === ';' && fundo === 0) guardar(i);
	}
	guardar(css.length);
	return saida;
}

function permitida(nome: string, valor: string): boolean {
	if (!PROPRIEDADES.test(nome)) return false;
	if (nome.startsWith('--')) {
		if (IMAGEM_EMBUTIDA.test(valor)) return true;
		// Numa variável o navegador guarda o texto cru: `\75rl(` ainda viraria `url(` no uso.
		if (valor.includes('\\')) return false;
	}
	if (nome === 'position') return /^(?:static|relative|absolute)\b/.test(valor);
	return !BUSCA.test(valor);
}

/** `estiloSeguro('color: red; background: url(x)')` → `'color:red'` */
export function estiloSeguro(css: string): string {
	return declaracoes(css)
		.filter(([nome, valor]) => permitida(nome, valor))
		.map(([nome, valor]) => `${nome}:${nome === 'content' ? trocarSimbolos(valor, '•') : valor}`)
		.join(';');
}

/**
 * Conserta dois seletores da docx-preview 0.4.1. O estilo padrão ("Normal") de um trecho de texto
 * sai como `.docx p, p.docx_normal span`: sem o `span` na primeira parte, a letra escolhida nele
 * perde para a de fábrica. E o estilo de um trecho (`span.docx_x`) perde para o do parágrafo.
 *
 * Exemplo: `acertarSeletor('.docx p, p.docx_normal span')` → `'.docx :where(p) span, p.docx_normal span'`
 */
export function acertarSeletor(seletor: string): string {
	return seletor
		.replace(/^\.docx (\w+), (\1\.docx_\S+) (.+)$/, '.docx :where($1) $3, $2 $3')
		.replace(/^span\.docx_\S+$/, '.docx $&');
}
