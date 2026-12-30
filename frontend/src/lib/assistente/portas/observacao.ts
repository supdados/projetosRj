/**
 * Porta `observacao`: escreve, troca e formata o texto do projeto. O documento novo é calculado
 * aqui e entra no espelho; a ponte o leva ao editor da página, sem tirar o cursor de lugar nem
 * passar por cima do que a pessoa estiver digitando, e o Desfazer volta pelo mesmo caminho.
 */

import { documentoVazio, mesmoDocumento } from '$lib/observacao/documento';
import type { DocObservacao, NomeDeCor, NomeDeMarca, NoObservacao } from '$lib/observacao/tipos';
import { ponteAtual } from '../ponte/atual';
import { atual, calado, por } from './loja';
import { Corrigivel, Recusa } from './regras';
import { rolarAte } from './tela';
import { mexerNaTabela, NaoCabe, type PedidoNaTabela } from './tabelaDaObservacao';
import * as T from './textoDaObservacao';

const obs = () => ponteAtual()?.tela.observacao;

export const estaExpandida = (): boolean => obs()?.expandida() ?? false;

/** Volta ao tamanho normal; diz se estava expandida. */
export function encolher(): boolean {
	if (!estaExpandida()) return false;
	void obs()?.encolher();
	return true;
}

/**
 * O que a pessoa digitou e ainda não foi gravado passa a contar: é sobre o texto que está na tela
 * que se escreve. Chamar antes de cada mudança.
 */
export function lerDaTela(): void {
	const naTela = obs()?.texto();
	const { id, observacao } = atual();
	if (naTela === undefined || mesmoDocumento(naTela, observacao)) return;
	calado(() => por('projetos', id, { observacao: naTela }));
}

const guardar = (doc: DocObservacao): void =>
	por('projetos', atual().id, { observacao: T.terminar(doc) });

/** Põe no fim. `naVazia`: a última linha está em branco à espera do texto ("nova linha"), e ele entra nela. */
export function acrescentar(blocos: NoObservacao[], { naVazia = false } = {}): void {
	const doc = T.copiar(atual().observacao);
	if (naVazia) T.tirarLinhaEmBranco(doc);
	T.acrescentarNoFim(doc, blocos);
	guardar(doc);
}

const ACOMPANHAR_MS = 1500;

/** Leva o campo ao fim quando o texto novo chegar nele, se a pessoa não estiver escrevendo ali. */
export function irAoFim(): void {
	const rolo = document.querySelector<HTMLElement>('[data-ref="projeto.observacao"] .rolo');
	if (!rolo || rolo.contains(document.activeElement)) return;
	const vigia = new MutationObserver(() => rolarAte(rolo, rolo.scrollHeight));
	vigia.observe(rolo, { childList: true, subtree: true, characterData: true });
	setTimeout(() => vigia.disconnect(), ACOMPANHAR_MS);
}

export const reescrever = (blocos: NoObservacao[]): void => guardar({ type: 'doc', content: blocos });

const EM_VARIAS_LINHAS = /\n\s*\S/;

/** As linhas citadas, da primeira à última, no mesmo lado do texto. */
function linhasCitadas(doc: DocObservacao, trecho: string): T.BlocoDeTexto[] {
	const todos = T.blocosDeTexto(doc);
	if (/^(tudo|todo o texto|texto inteiro)$/i.test(trecho)) {
		return todos.filter((b) => !T.naTabela(b) && T.textoDe(b.no).trim() !== '');
	}
	const citados = trecho
		.split('\n')
		.filter((linha) => linha.trim())
		.map((linha) => T.acharTrecho(doc, linha)?.bloco ?? T.acharParecido(todos, linha))
		.filter((bloco) => bloco !== null);
	const posicoes = citados.map((bloco) => todos.findIndex(({ no }) => no === bloco.no));
	return posicoes.length > 0 ? todos.slice(Math.min(...posicoes), Math.max(...posicoes) + 1) : [];
}

/**
 * Troca um trecho pelo texto novo, já em blocos; o resto do texto não é tocado. `false`: o trecho
 * não está na observação. `ultimo`: se ele se repete, vale o do fim, que é o que se acabou de ditar.
 */
export function trocarTrecho(trecho: string, blocos: NoObservacao[], ultimo = false): boolean {
	const doc = T.copiar(atual().observacao);
	const vazio = documentoVazio({ type: 'doc', content: blocos });
	const [primeiro, ...outros] = vazio ? [] : blocos;
	const exato = EM_VARIAS_LINHAS.test(trecho) ? null : T.acharTrecho(doc, trecho, ultimo);
	const nos = primeiro && T.blocosDeTexto({ type: 'doc', content: [primeiro] })[0]?.no.content;
	if (exato && outros.length === 0) T.porNoLugar(exato, nos ?? []);
	else {
		const linhas = linhasCitadas(doc, trecho);
		if (linhas.length === 0) return false;
		trocarLinhas(linhas, blocos, vazio);
	}
	guardar(doc);
	return true;
}

/** Linha por linha, cada uma com o jeito dela; o que sobrar de um lado entra ou sai. */
function trocarLinhas(linhas: T.BlocoDeTexto[], blocos: NoObservacao[], vazio: boolean): void {
	const novas = vazio ? [] : T.blocosDeTexto({ type: 'doc', content: blocos }).map(({ no }) => no);
	const ultima = linhas[Math.min(linhas.length, Math.max(1, novas.length)) - 1];
	linhas.forEach((linha, i) => {
		if (!novas[i]) return T.tirarBloco(linha);
		const nos = T.religar(linha.no.content ?? [], novas[i].content ?? []);
		if (nos.length > 0) linha.no.content = nos;
		else delete linha.no.content;
	});
	const sobram = novas.slice(linhas.length);
	if (sobram.length > 0) incluirDepois(ultima, sobram);
}

function incluirDepois(linha: T.BlocoDeTexto, novas: NoObservacao[]): void {
	const item = linha.acima.at(-1);
	const naLista = /Item$/.test(item?.type ?? '');
	const pai = naLista ? linha.acima.at(-2) : item;
	if (!pai?.content || /^table/.test(item?.type ?? '')) {
		linha.no.content = [linha.no, ...novas].flatMap((no, i) => [
			...(i > 0 ? [{ type: 'text', text: ' ' }] : []),
			...(no.content ?? [])
		]);
		return;
	}
	const irmaos = novas.map((no) =>
		naLista && item
			? { ...item, ...(item.attrs && { attrs: { checked: false } }), content: [T.paragrafo(no.content)] }
			: no
	);
	const depois = pai.content.indexOf(naLista && item ? item : linha.no) + 1;
	pai.content.splice(depois, 0, ...irmaos);
}

// --- Aparência ----------------------------------------------------------------------------------

/** O que a pessoa selecionou no texto da observação; vazio sem seleção nela. */
function selecionado(): string {
	const selecao = getSelection();
	const no = selecao?.anchorNode;
	const dentro = (no instanceof Element ? no : no?.parentElement)?.closest('.obs-rica');
	return dentro ? (selecao?.toString() ?? '') : '';
}

function mudancaDeMarca(formato: string): Parameters<typeof T.marcarTrecho>[1] | null {
	const [grupo, cor] = formato.split('_');
	if (formato === 'negrito') return T.comMarca({ type: 'bold' });
	if (formato === 'italico') return T.comMarca({ type: 'italic' });
	if (formato === 'sem_cor') return T.semMarcas('corTexto', 'marcaTexto');
	if (grupo === 'cor') return T.comMarca({ type: 'corTexto', attrs: { cor: cor as NomeDeCor } });
	if (grupo === 'marca') return T.comMarca({ type: 'marcaTexto', attrs: { cor: cor as NomeDeMarca } });
	return null;
}

const inteiro = (bloco: T.BlocoDeTexto): T.TrechoAchado => ({
	bloco,
	de: 0,
	ate: [...T.textoDe(bloco.no)].length
});

function mudarLinhas(linhas: T.BlocoDeTexto[], formato: string): void {
	if (linhas.some(T.naTabela)) throw new Recusa('Dentro da tabela não há título nem lista.');
	if (formato === 'lista' || formato === 'numerada' || formato === 'caixinhas') return T.emLista(linhas, formato);
	for (const linha of linhas) {
		if (formato === 'texto_normal' && T.textoDe(linha.no)) T.marcarTrecho(inteiro(linha), () => []);
		T.comoLinha(linha, formato === 'titulo');
	}
}

/**
 * `formatar('negrito', 'termo de uso')`. Sem trecho, vale o que estiver selecionado. Devolve o que
 * não achou (`'trecho'`: faltou dizer qual), ou `null`.
 */
export function formatar(formato: string, dito?: string): string | null {
	const trecho = dito || selecionado();
	if (!trecho.trim()) return 'trecho';
	const doc = T.copiar(atual().observacao);
	if (/marcar_caixinha$/.test(formato)) {
		if (!T.marcarCaixinha(doc, trecho, formato === 'marcar_caixinha')) return trecho;
	} else {
		const marca = mudancaDeMarca(formato);
		const exato = marca && !EM_VARIAS_LINHAS.test(trecho) ? T.acharTrecho(doc, trecho) : null;
		const linhas = exato ? [] : linhasCitadas(doc, trecho);
		if (!exato && linhas.length === 0) return trecho;
		if (exato && marca) T.marcarTrecho(exato, marca);
		else if (marca) linhas.filter((l) => T.textoDe(l.no)).forEach((l) => T.marcarTrecho(inteiro(l), marca));
		else mudarLinhas(linhas, formato);
	}
	guardar(doc);
	return null;
}

// --- Tabela ------------------------------------------------------------------------------------------

/** Cria a tabela, escreve numa célula, inclui ou apaga linha e coluna. O que não cabe é recusado. */
export function mudarTabela(pedido: PedidoNaTabela): void {
	const doc = T.copiar(atual().observacao);
	try {
		mexerNaTabela(doc, pedido);
	} catch (erro) {
		throw erro instanceof NaoCabe ? new Corrigivel(erro.message) : erro;
	}
	guardar(doc);
}
