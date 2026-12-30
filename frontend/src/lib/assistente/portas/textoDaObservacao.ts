/**
 * O que o assistente faz no texto da Observação, como funções puras sobre o documento do editor
 * (JSON do Tiptap). O resto do texto — cor, menção, tabela, colunas — nunca é refeito: só o trecho
 * pedido muda. Quem põe o resultado no editor, junto do que a pessoa estiver digitando, é a ponte.
 *
 * Exemplo: `trocarTrecho(doc, 'sexta', [{ type: 'text', text: 'segunda' }])`
 */

import { documentoVazio } from '$lib/observacao/documento';
import type { DocObservacao, MarcaObservacao, NoObservacao } from '$lib/observacao/tipos';

type No = NoObservacao;

/** Letra da chave comparável → posição no bloco: nó de dentro e início e fim nele. */
interface Letra {
	filho: number;
	de: number;
	ate: number;
}

/** Um parágrafo ou título e o caminho até ele, de fora para dentro. */
export interface BlocoDeTexto {
	no: No;
	/** Do documento ao pai imediato. */
	acima: No[];
}

export interface TrechoAchado {
	bloco: BlocoDeTexto;
	/** Letras do bloco: de (inclusive) e até (exclusive). */
	de: number;
	ate: number;
}

/** A ordem em que o esquema do editor guarda as marcas; fora dela, ele recusa o documento. */
const ORDEM_DAS_MARCAS = ['bold', 'italic', 'corTexto', 'marcaTexto'];
const TITULO = { type: 'heading', attrs: { level: 4 } };
const DE_TEXTO = new Set(['paragraph', 'heading']);
const LISTAS = { lista: 'bulletList', numerada: 'orderedList', caixinhas: 'taskList' } as const;
export type FormatoDeLista = keyof typeof LISTAS;

export const paragrafo = (content: No[] = []): No => ({
	type: 'paragraph',
	...(content.length > 0 && { content })
});

export const copiar = (doc: DocObservacao | null): DocObservacao =>
	doc ? (JSON.parse(JSON.stringify(doc)) as DocObservacao) : { type: 'doc', content: [] };

/** Depois da última tabela há sempre onde escrever, como no editor; texto vazio é `null`. */
export function terminar(doc: DocObservacao): DocObservacao | null {
	if (documentoVazio(doc)) return null;
	const partes = doc.content?.[0]?.type === 'colunas' ? doc.content[0].content?.slice(-1) : [doc];
	for (const { content = [] } of partes ?? []) {
		if (content.at(-1)?.type === 'table') content.push(paragrafo());
	}
	return doc;
}

// --- Procurar -----------------------------------------------------------------------------

export function blocosDeTexto(raiz: No): BlocoDeTexto[] {
	const achados: BlocoDeTexto[] = [];
	const percorrer = (no: No, acima: No[]): void => {
		if (DE_TEXTO.has(no.type)) achados.push({ no, acima });
		else no.content?.forEach((filho) => percorrer(filho, [...acima, no]));
	};
	percorrer(raiz, []);
	return achados;
}

/** Sem acento nem maiúscula, letra por letra: o tamanho não muda. */
const comparavel = (texto: string): string[] =>
	[...texto].map((c) => c.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()[0] ?? ' ');

function letrasDe(bloco: No): { chave: string[]; onde: Letra[] } {
	const chave: string[] = [];
	const onde: Letra[] = [];
	bloco.content?.forEach((no, filho) => {
		const texto = no.type === 'text' ? (no.text ?? '') : String(no.attrs?.nome ?? ' ');
		let i = 0;
		for (const [k, letra] of comparavel(texto).entries()) {
			const tamanho = [...texto][k].length;
			chave.push(letra);
			// A menção vai inteira: pegar uma parte dela é pegar ela toda.
			onde.push(no.type === 'text' ? { filho, de: i, ate: i + tamanho } : { filho, de: 0, ate: 1 });
			i += tamanho;
		}
	});
	return { chave, onde };
}

/** O que a IA copia vem com os sinais do texto simples: "- ", "# ", "**", "@[nome]", "| ". */
export const semSinais = (linha: string): string =>
	linha
		.replace(/^\s*(?:[-*•]\s+)?(?:\[[ xX]\]\s+|#+\s+|\d+[.)]\s+|[-*•]\s+)?/, '')
		.replace(/\*\*/g, '')
		.replace(/@\[([^\]]+)\]/g, '$1')
		.trim();

export const textoDe = (bloco: No): string =>
	(bloco.content ?? []).map((n) => (n.type === 'text' ? n.text : (n.attrs?.nome ?? ' '))).join('');

/** O primeiro lugar (ou o último) em que o trecho aparece, mesmo com outro acento ou por dentro de uma menção. */
export function acharTrecho(doc: DocObservacao | null, trecho: string, ultimo = false): TrechoAchado | null {
	const alvo = comparavel(semSinais(trecho)).join('');
	if (!doc || !alvo) return null;
	const blocos = blocosDeTexto(doc);
	for (const bloco of ultimo ? blocos.reverse() : blocos) {
		const letras = letrasDe(bloco.no).chave.join('');
		const de = ultimo ? letras.lastIndexOf(alvo) : letras.indexOf(alvo);
		if (de >= 0) return { bloco, de, ate: de + alvo.length };
	}
	return null;
}

const PARECIDO = 0.6;
const palavras = (texto: string): Set<string> =>
	new Set(comparavel(texto).join('').split(/[^a-z0-9]+/).filter((w) => w.length > 2));

/** A linha que mais se parece com o pedido, para quando a IA não a copiou letra por letra. */
export function acharParecido(blocos: BlocoDeTexto[], trecho: string): BlocoDeTexto | null {
	const pedidas = palavras(semSinais(trecho));
	const nota = ({ no }: BlocoDeTexto): number => {
		const dela = palavras(textoDe(no));
		if (dela.size === 0 || pedidas.size === 0) return 0;
		return (2 * [...pedidas].filter((w) => dela.has(w)).length) / (pedidas.size + dela.size);
	};
	const melhor = blocos.reduce<BlocoDeTexto | null>(
		(a, b) => (a && nota(a) >= nota(b) ? a : b),
		null
	);
	return melhor && nota(melhor) >= PARECIDO ? melhor : null;
}

// --- Mudar um trecho ------------------------------------------------------------------------

const mesmasMarcas = (a: No, b: No): boolean =>
	JSON.stringify(a.marks ?? []) === JSON.stringify(b.marks ?? []);

/** Vizinhos com a mesma aparência viram um nó só, como o editor guarda. */
function emendar(nos: No[]): No[] {
	return nos.reduce<No[]>((feitos, no) => {
		const anterior = feitos.at(-1);
		if (no.type === 'text' && !no.text) return feitos;
		if (anterior?.type !== 'text' || no.type !== 'text' || !mesmasMarcas(anterior, no)) return [...feitos, no];
		return [...feitos.slice(0, -1), { ...anterior, text: `${anterior.text}${no.text}` }];
	}, []);
}

function porConteudo(bloco: No, nos: No[]): void {
	const content = emendar(nos);
	if (content.length > 0) bloco.content = content;
	else delete bloco.content;
}

/** Parte o conteúdo do bloco em antes, dentro e depois do trecho. */
function partir({ bloco, de, ate }: TrechoAchado): [No[], No[], No[]] {
	const { onde } = letrasDe(bloco.no);
	const [inicio, fim] = [onde[de], onde[ate - 1]];
	const partes: [No[], No[], No[]] = [[], [], []];
	bloco.no.content?.forEach((no, i) => {
		if (no.type !== 'text') return void partes[i < inicio.filho ? 0 : i > fim.filho ? 2 : 1].push(no);
		const texto = no.text ?? '';
		const a = i < inicio.filho ? texto.length : i === inicio.filho ? inicio.de : 0;
		const b = i > fim.filho ? 0 : i === fim.filho ? fim.ate : texto.length;
		partes[0].push({ ...no, text: texto.slice(0, a) });
		partes[1].push({ ...no, text: texto.slice(a, Math.max(a, b)) });
		partes[2].push({ ...no, text: texto.slice(Math.max(a, b)) });
	});
	return partes;
}

type Marcas = MarcaObservacao[];

export function marcarTrecho(achado: TrechoAchado, mudar: (marcas: Marcas) => Marcas): void {
	const [antes, dentro, depois] = partir(achado);
	const marcados = dentro.map((no) => {
		const { marks = [], ...resto } = no;
		const novas = mudar(marks).sort(
			(a, b) => ORDEM_DAS_MARCAS.indexOf(a.type) - ORDEM_DAS_MARCAS.indexOf(b.type)
		);
		return novas.length > 0 ? { ...resto, marks: novas } : resto;
	});
	porConteudo(achado.bloco.no, [...antes, ...marcados, ...depois]);
}

export const comMarca =
	(marca: MarcaObservacao) =>
	(marcas: Marcas): Marcas => [...marcas.filter(({ type }) => type !== marca.type), marca];
export const semMarcas =
	(...tipos: MarcaObservacao['type'][]) =>
	(marcas: Marcas): Marcas => marcas.filter(({ type }) => !tipos.includes(type));

const filhosDe = (no: No): No[] => (no.content ??= []);

/** Tira o bloco e o que ficou vazio por causa dele: o item e a lista. Célula fica, em branco. */
export function tirarBloco({ no, acima }: BlocoDeTexto): void {
	let filho = no;
	for (const pai of acima.toReversed()) {
		if (/^table(?:Cell|Header)$/.test(pai.type)) return porConteudo(filho, []);
		const filhos = filhosDe(pai);
		filhos.splice(filhos.indexOf(filho), 1);
		if (filhos.length > 0) return;
		if (pai.type === 'doc' || pai.type === 'coluna') return void filhos.push(paragrafo());
		filho = pai;
	}
}

/** Menção que o texto novo cita só pelo nome continua sendo menção. */
export function religar(antigos: No[], novos: No[]): No[] {
	const mencoes = antigos.filter(({ type }) => type === 'mencao');
	return mencoes.reduce<No[]>((nos, mencao) => {
		const nome = String(mencao.attrs?.nome ?? '');
		const i = nos.findIndex((no) => no.type === 'text' && !!nome && no.text?.includes(nome));
		if (i < 0) return nos;
		const { text = '' } = nos[i];
		const onde = text.indexOf(nome);
		const pedaco = (t: string): No => ({ ...nos[i], text: t });
		const partido = [pedaco(text.slice(0, onde)), mencao, pedaco(text.slice(onde + nome.length))];
		return [...nos.slice(0, i), ...partido.filter((no) => no.type !== 'text' || no.text), ...nos.slice(i + 1)];
	}, novos);
}

/** Troca o trecho pelo texto novo, com a aparência que ele tinha; sem texto novo, só o tira. */
export function porNoLugar(achado: TrechoAchado, novos: No[]): void {
	const [antes, dentro, depois] = partir(achado);
	const herdadas = dentro.find((no) => no.type === 'text' && no.text)?.marks ?? [];
	const vestidos = religar(dentro, novos).map((no) => {
		const marks = [...herdadas, ...(no.marks ?? [])].filter(
			(m, i, todas) => todas.findIndex((x) => x.type === m.type) === i
		);
		return marks.length > 0 ? { ...no, marks } : no;
	});
	porConteudo(achado.bloco.no, [...antes, ...vestidos, ...depois]);
	if (!textoDe(achado.bloco.no).trim()) tirarBloco(achado.bloco);
}

// --- Blocos: título, listas, caixinhas --------------------------------------------------------

/** O bloco de fora (parágrafo, lista ou tabela) em que o texto está, e quem o contém. */
export function deFora({ no, acima }: BlocoDeTexto): { pai: No; bloco: No } {
	const nivel = acima.findLastIndex(({ type }) => type === 'doc' || type === 'coluna');
	return { pai: acima[nivel], bloco: acima[nivel + 1] ?? no };
}

export const naTabela = (bloco: BlocoDeTexto): boolean => deFora(bloco).bloco.type === 'table';

const itemDe = (tipo: string, content: No[]): No =>
	tipo === 'taskList'
		? { type: 'taskItem', attrs: { checked: false }, content }
		: { type: 'listItem', content };

/** Listas de tipo igual encostadas viram uma só. */
function juntarListas(pai: No): void {
	pai.content = filhosDe(pai).reduce<No[]>((feitos, no) => {
		const anterior = feitos.at(-1);
		if (!/List$/.test(no.type) || anterior?.type !== no.type) return [...feitos, no];
		anterior.content = [...filhosDe(anterior), ...filhosDe(no)];
		return feitos;
	}, []);
}

/** Lista de outro tipo é convertida inteira; parágrafos viram um item cada, e o em branco some. */
export function emLista(blocos: BlocoDeTexto[], formato: FormatoDeLista): void {
	const tipo = LISTAS[formato];
	const donos = new Map(blocos.map(deFora).map(({ bloco, pai }) => [bloco, pai]));
	for (const [bloco, pai] of donos) {
		if (bloco.type === tipo || bloco.type === 'table') continue;
		const filhos = filhosDe(pai);
		const i = filhos.indexOf(bloco);
		const itens = /List$/.test(bloco.type)
			? filhosDe(bloco).map((item) => itemDe(tipo, filhosDe(item)))
			: textoDe(bloco).trim()
				? [itemDe(tipo, [paragrafo(bloco.content)])]
				: [];
		filhos.splice(i, 1, ...(itens.length > 0 ? [{ type: tipo, content: itens }] : []));
	}
	new Set(donos.values()).forEach(juntarListas);
}

/** Troca a linha por título ou parágrafo; se ela é item de lista, a lista se parte em volta dela. */
export function comoLinha(bloco: BlocoDeTexto, titulo: boolean): void {
	const nova: No = { ...(titulo ? TITULO : { type: 'paragraph' }), content: bloco.no.content };
	const { pai, bloco: fora } = deFora(bloco);
	const filhos = filhosDe(pai);
	const i = filhos.indexOf(fora);
	if (!/List$/.test(fora.type)) return void filhos.splice(i, 1, nova);
	const itens = filhosDe(fora);
	const k = itens.findIndex((item) => bloco.acima.includes(item));
	const parte = (content: No[]): No[] => (content.length > 0 ? [{ ...fora, content }] : []);
	const deDentro = filhosDe(itens[k]).filter((no) => no !== bloco.no);
	filhos.splice(i, 1, ...parte(itens.slice(0, k)), nova, ...deDentro, ...parte(itens.slice(k + 1)));
}

/** Marca a caixinha em que o trecho está, ou a de nome mais parecido; diz se achou. */
export function marcarCaixinha(doc: DocObservacao, trecho: string, feita: boolean): boolean {
	const achado = acharTrecho(doc, trecho)?.bloco;
	const daCaixinha = (b?: BlocoDeTexto | null): No | undefined =>
		b?.acima.findLast(({ type }) => type === 'taskItem');
	const outras = blocosDeTexto(doc).filter(daCaixinha);
	const item = daCaixinha(achado) ?? daCaixinha(acharParecido(outras, trecho));
	if (item) item.attrs = { ...item.attrs, checked: feita };
	return !!item;
}

// --- Texto inteiro --------------------------------------------------------------------------------

/** O fim do texto: o documento ou a última coluna. */
export function fimDoDocumento(doc: DocObservacao): No[] {
	const primeira = doc.content?.[0];
	if (primeira?.type !== 'colunas') return filhosDe(doc);
	const colunas = filhosDe(primeira);
	const cheia = colunas.findLast((coluna) => !documentoVazio({ type: 'doc', content: filhosDe(coluna) }));
	return filhosDe(cheia ?? colunas[0]);
}

const emBranco = (no?: No): boolean => no?.type === 'paragraph' && !no.content?.length;

/** A linha em branco do fim, se houver, para o texto novo entrar no lugar dela. */
export function tirarLinhaEmBranco(doc: DocObservacao): void {
	const fim = fimDoDocumento(doc);
	if (emBranco(fim.at(-1))) fim.pop();
}

/** Põe os blocos no fim: continua a lista que lá estiver e aproveita a linha em branco. */
export function acrescentarNoFim(doc: DocObservacao, blocos: No[]): void {
	const fim = fimDoDocumento(doc);
	const depoisDeTabela = fim.at(-2)?.type === 'table';
	if (emBranco(fim.at(-1)) && (fim.length === 1 || depoisDeTabela)) fim.pop();
	const [primeiro, ...resto] = blocos;
	const ultimo = fim.at(-1);
	if (primeiro && ultimo?.type === primeiro.type && /List$/.test(primeiro.type)) {
		ultimo.content = [...filhosDe(ultimo), ...filhosDe(primeiro)];
		fim.push(...resto);
	} else fim.push(...blocos);
}
