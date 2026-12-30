/** O arquivo de um documento → o que o leitor mostra. Cada biblioteca só é baixada aqui. */

import { extensaoDe, textoDaResposta, tipoDe } from '../arquivos';
import type { DocumentoDoProjeto } from '../tipos';
import type { Folhas } from './folhas';
import { imagemCabe, lerImagem } from './imagem';
import type { Medidas } from './imagem';
import { LETRAS_DO_TEXTO, LINHAS_DA_ABA } from './limites';
import type { PlanilhaAberta } from './planilha/abrirPlanilha';
import { SemPrevia } from './recusa';
import type { Motivo } from './recusa';

export type Forma = 'folhas' | 'planilha' | 'imagem' | 'nada';

/** Conteúdo pronto. `nota` avisa que só uma parte do arquivo aparece. */
export type Conteudo = { nota?: string } & (
	| { forma: 'folhas'; folhas: Folhas }
	| { forma: 'planilha'; planilha: PlanilhaAberta }
	| { forma: 'imagem'; imagem: HTMLImageElement; medidas: Medidas }
);

/** Onde o conteúdo vai aparecer: o PDF desenha a primeira página já no tamanho certo. */
export interface Lugar {
	palco: HTMLElement;
	/** Fora da vista, mas na página: é onde o Word e o texto são medidos. */
	bancada: HTMLElement;
	zInicial: (primeira: Medidas) => number;
	/** Cancelado quando a pessoa passa a outro documento. */
	sinal: AbortSignal;
}

/** O que esperar antes de abrir: .doc e .xls antigos não têm prévia. */
export function formaEsperada(nome: string): Forma {
	const extensao = extensaoDe(nome);
	if (['pdf', 'docx', 'txt'].includes(extensao)) return 'folhas';
	if (extensao === 'xlsx') return 'planilha';
	return tipoDe(nome) === 'imagem' ? 'imagem' : 'nada';
}

const MOTIVO_DO_STATUS: Record<number, Motivo> = { 401: 'sessao', 404: 'indisponivel' };

export async function baixarArquivo(url: string, sinal: AbortSignal): Promise<Response> {
	const resposta = await fetch(url, { credentials: 'include', signal: sinal }).catch((erro) => {
		throw sinal.aborted ? erro : new SemPrevia('rede');
	});
	if (resposta.ok) return resposta;
	throw new SemPrevia(MOTIVO_DO_STATUS[resposta.status] ?? 'rede', `HTTP ${resposta.status}`);
}

const milhar = new Intl.NumberFormat('pt-BR');
/** `['imagens', 'gráficos']` → `'imagens e gráficos'` */
const E = new Intl.ListFormat('pt-BR');

async function abrirImagem(documento: DocumentoDoProjeto, bytes: Uint8Array): Promise<Conteudo> {
	const lida = lerImagem(bytes);
	if (!lida) throw new SemPrevia('corrompido', 'imagem');
	if (!imagemCabe(lida)) throw new SemPrevia('grande', `${lida.larg} × ${lida.alt}`);
	const imagem = new Image();
	Object.assign(imagem, { src: documento.url, alt: documento.nome, draggable: false, className: 'foto' });
	await imagem.decode().catch(() => {
		throw new SemPrevia('corrompido', 'imagem');
	});
	return { forma: 'imagem', imagem, medidas: { larg: imagem.naturalWidth, alt: imagem.naturalHeight } };
}

async function abrirPlanilha(bytes: Uint8Array): Promise<Conteudo> {
	const { abrirPlanilha: abrir } = await import('./planilha/abrirPlanilha');
	return { forma: 'planilha', planilha: await abrir(bytes) };
}

export const NOTA_DA_ABA = `Primeiras ${milhar.format(LINHAS_DA_ABA)} linhas`;

async function abrirPdf(bytes: Uint8Array, lugar: Lugar): Promise<Conteudo> {
	const { abrirPdf: abrir } = await import('./pdf/abrirPdf');
	const folhas = await abrir(bytes, lugar.palco, lugar.zInicial);
	const cortado = folhas.total > folhas.pecas.length;
	const nota = cortado ? `Primeiras ${milhar.format(folhas.pecas.length)} páginas` : undefined;
	return { forma: 'folhas', folhas, nota };
}

export async function abrirConteudo(
	documento: DocumentoDoProjeto,
	resposta: Response,
	lugar: Lugar
): Promise<Conteudo> {
	const extensao = extensaoDe(documento.nome);
	if (extensao === 'txt') {
		const texto = await textoDaResposta(resposta);
		const { abrirTexto } = await import('./texto');
		const nota = texto.length > LETRAS_DO_TEXTO ? 'Só o começo do arquivo' : undefined;
		return { forma: 'folhas', folhas: abrirTexto(texto, lugar.bancada), nota };
	}
	const bytes = new Uint8Array(await resposta.arrayBuffer());
	if (extensao === 'pdf') return abrirPdf(bytes, lugar);
	if (extensao === 'xlsx') return abrirPlanilha(bytes);
	if (extensao !== 'docx') return abrirImagem(documento, bytes);
	const { abrirWord } = await import('./word/abrirWord');
	const folhas = await abrirWord(bytes, lugar.bancada, lugar.sinal);
	const nota = folhas.faltam.length > 0 ? `Faltam ${E.format(folhas.faltam)}` : undefined;
	return { forma: 'folhas', folhas, nota };
}
