/** Funções puras sobre o documento da Observação (JSON do Tiptap), sem o editor. */

import { acharItem } from './itens';
import type {
	DocObservacao,
	ItemDeMencao,
	MarcaObservacao,
	NoObservacao,
	RefDaMencao,
	TipoDeMencao
} from './tipos';

export const VAZIO_DA_OBSERVACAO = 'Nenhuma observação registrada.';
/** Concluir o projeto com texto que não chegou ao servidor: depois, ele não seria mais aceito. */
export const OBSERVACAO_POR_SALVAR =
	'A observação ainda não foi salva. Resolva o aviso dela antes de concluir o projeto.';
/** Escrever por fora do teclado com um aviso da gravação aberto passaria por cima da escolha da pessoa. */
export const OBSERVACAO_PRESA = 'A observação não aceita mudança agora. Resolva o aviso dela primeiro.';

const SO_ESTRUTURA = new Set(['doc', 'colunas', 'coluna', 'paragraph']);

/** Só colunas e parágrafos sem nada dentro: igual a não ter observação. */
export function documentoVazio(doc: DocObservacao | null): boolean {
	const semNada = (no: NoObservacao): boolean =>
		SO_ESTRUTURA.has(no.type) && (no.content ?? []).every(semNada);
	return doc === null || semNada(doc);
}

/** As caixinhas na ordem do texto; a de fora antes das que estão dentro dela. */
export function caixinhasDo(doc: DocObservacao | null): NoObservacao[] {
	const achadas: NoObservacao[] = [];
	const percorrer = (no: NoObservacao): void => {
		if (no.type === 'taskItem') achadas.push(no);
		no.content?.forEach(percorrer);
	};
	if (doc) percorrer(doc);
	return achadas;
}

/** Um documento novo com a n-ésima caixinha marcada ou desmarcada; o recebido não muda. */
export function marcarCaixinha(
	doc: DocObservacao,
	indice: number,
	marcada: boolean
): DocObservacao {
	let contagem = -1;
	const copiar = <T extends NoObservacao>(no: T): T => {
		const ehEla = no.type === 'taskItem' && ++contagem === indice;
		const copia = { ...no };
		if (ehEla) copia.attrs = { ...no.attrs, checked: marcada };
		if (no.content) copia.content = no.content.map(copiar);
		return copia;
	};
	return copiar(doc);
}

export function refDaMencao(no: NoObservacao): RefDaMencao {
	return { tipo: no.attrs?.tipo as TipoDeMencao, id: String(no.attrs?.id ?? '') };
}

/** O nome de agora ou, sem o item, o último conhecido. */
export function nomeDaMencao(no: NoObservacao, itens: readonly ItemDeMencao[]): string {
	return acharItem(itens, refDaMencao(no))?.nome ?? String(no.attrs?.nome ?? '');
}

/**
 * O nome partido depois da primeira palavra: o ícone fica preso a ela e não sobra sozinho no fim
 * da linha.
 *
 * Exemplo: `primeiraPalavra('Protótipo das telas')` → `['Protótipo', ' das telas']`
 */
export function primeiraPalavra(nome: string): [string, string] {
	const partes = /^(\S+)([^]*)$/.exec(nome);
	return partes ? [partes[1], partes[2]] : [nome, ''];
}

export const ITEM_SEM_TEXTO = 'Item sem texto';

/** O texto de uma caixinha, para o leitor de tela. */
export function textoDoItem(item: NoObservacao, itens: readonly ItemDeMencao[]): string {
	const ler = (no: NoObservacao): string => {
		if (no.type === 'text') return no.text ?? '';
		if (no.type === 'mencao') return nomeDaMencao(no, itens);
		if (no.type === 'hardBreak') return ' ';
		const juncao = no.type === 'paragraph' || no.type === 'heading' ? '' : ' ';
		return (no.content ?? []).map(ler).join(juncao);
	};
	return ler(item).trim() || ITEM_SEM_TEXTO;
}

/** Vizinhos com a mesma marca de fora, como o editor os desenha: um só elemento em volta. */
export interface Trecho {
	marca: MarcaObservacao | null;
	nos: NoObservacao[];
}

const chaveDaMarca = (marca: MarcaObservacao | undefined): string =>
	marca ? `${marca.type} ${marca.attrs?.cor ?? ''}` : '';

/** Agrupa pela marca de ordem `nivel`. Sem isso, o marca-texto teria uma emenda a cada negrito. */
export function emTrechos(nos: readonly NoObservacao[], nivel = 0): Trecho[] {
	const trechos: Trecho[] = [];
	let anterior: string | null = null;
	for (const no of nos) {
		const marca = no.marks?.[nivel];
		const chave = chaveDaMarca(marca);
		if (chave !== '' && chave === anterior) trechos[trechos.length - 1].nos.push(no);
		else trechos.push({ marca: marca ?? null, nos: [no] });
		anterior = chave;
	}
	return trechos;
}

/** Início de lista numerada que o servidor aceita; o resto vira 1. */
export function inicioDaLista(valor: unknown): number {
	return Number.isInteger(valor) && Number(valor) >= 1 && Number(valor) <= 9999 ? Number(valor) : 1;
}

function canonico(no: NoObservacao): unknown {
	const attrs = Object.entries(no.attrs ?? {})
		.filter(([nome, valor]) => valor !== null && valor !== undefined && !(nome === 'start' && valor === 1))
		.sort(([a], [b]) => a.localeCompare(b));
	const marcas = (no.marks ?? []).map(chaveDaMarca).sort();
	return [no.type, no.text ?? '', attrs, marcas, (no.content ?? []).map(canonico)];
}

/** O mesmo conteúdo, sem olhar ordem de chaves nem atributos vazios que o servidor descarta. */
export function mesmoDocumento(a: DocObservacao | null, b: DocObservacao | null): boolean {
	if (documentoVazio(a) || documentoVazio(b)) return documentoVazio(a) && documentoVazio(b);
	return JSON.stringify(canonico(a!)) === JSON.stringify(canonico(b!));
}
