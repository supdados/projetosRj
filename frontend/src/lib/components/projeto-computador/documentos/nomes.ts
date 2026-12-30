/** Nomes de arquivo na tela: corte no meio, com a extensão sempre à vista, e a busca. */

import { extensaoDe, tipoDe } from '$lib/documentos/arquivos';
import type { DocumentoDoProjeto, TipoDeDocumento } from '$lib/documentos/tipos';

/** Mede a largura de um texto, em px. */
export type Medir = (texto: string) => number;

let lapis: CanvasRenderingContext2D | null = null;

/** `medidor('500 13px')` mede com a letra do sistema. */
export function medidor(fonte: string): Medir {
	lapis ??= document.createElement('canvas').getContext('2d');
	const contexto = lapis;
	if (!contexto) return (texto) => texto.length * 7;
	return (texto) => {
		contexto.font = `${fonte} ChivoVariable, sans-serif`;
		return contexto.measureText(texto).width;
	};
}

/** O fim que nunca é cortado: a última palavra, quando é curta, ou as três letras antes do ponto. */
function fimDoNome(nome: string): string {
	const ponto = nome.lastIndexOf('.');
	if (ponto < 0) return nome.slice(-6);
	const palavra = Math.max(nome.lastIndexOf('_', ponto - 1), nome.lastIndexOf('-', ponto - 1));
	return nome.slice(ponto - palavra <= 11 && palavra > 0 ? palavra : Math.max(0, ponto - 6));
}

/** `cortarNome('Termo_de_Referencia_assinado.pdf', 150, medir)` → `'Termo_de…_assinado.pdf'` */
export function cortarNome(nome: string, larg: number, medir: Medir): string {
	if (medir(nome) <= larg) return nome;
	const fim = fimDoNome(nome);
	let a = 0;
	let b = nome.length;
	while (a < b) {
		const meio = (a + b + 1) >> 1;
		if (medir(`${nome.slice(0, meio)}…${fim}`) <= larg) a = meio;
		else b = meio - 1;
	}
	// Para no fim de uma palavra quando ela está perto: "Termo_de…_assinado.pdf".
	const inicio = nome.slice(0, a);
	const palavraInteira = inicio.replace(/[-_ ][^-_ ]{0,2}$/, '');
	return `${(palavraInteira.length > 5 ? palavraInteira : inicio).replace(/[-_. ]+$/, '')}…${fim}`;
}

/** O nome em até duas linhas; a primeira quebra depois de um separador, se houver um por perto. */
export function duasLinhas(nome: string, larg: number, medir: Medir): string[] {
	if (medir(nome) <= larg) return [nome];
	let n = nome.length;
	while (n > 1 && medir(nome.slice(0, n)) > larg) n--;
	const quebra = Math.max(...['_', '-', ' '].map((sinal) => nome.lastIndexOf(sinal, n - 1)));
	let corte = n;
	// Sem separador, a quebra nunca cai dentro da extensão.
	if (!/[-_ ]/.test(nome[n])) {
		const antesDaExtensao = nome.lastIndexOf('.') - 3;
		corte = quebra > n * 0.3 ? quebra + 1 : Math.min(n, antesDaExtensao > 0 ? antesDaExtensao : n);
	}
	return [nome.slice(0, corte), cortarNome(nome.slice(corte), larg, medir)];
}

const DIA = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });

/** `'28/12/2026'` */
export function dataDoEnvio({ enviado_em }: DocumentoDoProjeto): string {
	const data = new Date(enviado_em);
	return Number.isNaN(data.getTime()) ? '' : DIA.format(data);
}

export const quemEnviou = (d: DocumentoDoProjeto): string =>
	d.enviado_por_mim ? 'Você' : d.enviado_por;

const APELIDOS: Partial<Record<TipoDeDocumento, string>> = {
	pdf: 'pdf',
	texto: 'texto',
	planilha: 'excel planilha',
	imagem: 'imagem foto'
};
const plano = (texto: string): string =>
	texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Procura pelo nome, por quem enviou, pela data e pelo tipo ("planilha", "foto"). */
export function combina(d: DocumentoDoProjeto, busca: string): boolean {
	const tipo = `${APELIDOS[tipoDe(d.nome)] ?? ''} ${/^docx?$/.test(extensaoDe(d.nome)) ? 'word' : ''}`;
	const nomes = `${d.nome} ${d.nome.replace(/[-_]/g, ' ')} ${quemEnviou(d)} ${d.enviado_por}`;
	const alvo = plano(`${nomes} ${dataDoEnvio(d)} ${tipo}`);
	return plano(busca.trim()).split(/\s+/).every((palavra) => alvo.includes(palavra));
}
