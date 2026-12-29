/** Tipo, nome e tamanho dos documentos como a tela mostra. */

import type { DocumentoDoProjeto, TipoDeDocumento } from './tipos';

/** 10 MB, o limite do servidor. */
export const LIMITE_DO_ARQUIVO = 10485760;

export const NOME_DO_TIPO: Record<TipoDeDocumento, string> = {
	pdf: 'PDF',
	texto: 'Documento de texto',
	planilha: 'Planilha',
	slides: 'Apresentação',
	imagem: 'Imagem',
	pacote: 'Arquivo compactado',
	video: 'Vídeo',
	audio: 'Áudio',
	outro: 'Arquivo'
};

const EXTENSOES: Record<Exclude<TipoDeDocumento, 'outro'>, readonly string[]> = {
	pdf: ['pdf'],
	texto: ['doc', 'docx', 'odt', 'rtf', 'txt', 'md', 'pages'],
	planilha: ['xls', 'xlsx', 'ods', 'csv', 'tsv', 'numbers'],
	slides: ['ppt', 'pptx', 'odp', 'key'],
	imagem: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'svg', 'bmp', 'heic', 'tif', 'tiff'],
	pacote: ['zip', 'rar', '7z', 'tar', 'gz', 'tgz'],
	video: ['mp4', 'mov', 'webm', 'avi', 'mkv', 'm4v'],
	audio: ['mp3', 'wav', 'm4a', 'ogg', 'aac', 'flac']
};

const TIPO_DA_EXTENSAO = new Map<string, TipoDeDocumento>(
	(Object.keys(EXTENSOES) as (keyof typeof EXTENSOES)[]).flatMap((tipo) =>
		EXTENSOES[tipo].map((extensao) => [extensao, tipo] as const)
	)
);

/** `extensaoDe('Ata.DOCX')` → `'docx'`; sem extensão, `''`. */
export function extensaoDe(nome: string): string {
	return (/\.([a-z0-9]{1,7})$/i.exec(nome)?.[1] ?? '').toLowerCase();
}

export function tipoDe(nome: string): TipoDeDocumento {
	return TIPO_DA_EXTENSAO.get(extensaoDe(nome)) ?? 'outro';
}

/** Texto que a prévia mostra por escrito. */
export function abreComoTexto(nome: string): boolean {
	return ['txt', 'md', 'csv', 'tsv'].includes(extensaoDe(nome));
}

/**
 * O texto na codificação que o servidor declarou: TXT antigo do Windows não é UTF-8, e
 * `Response.text()` leria sempre como UTF-8.
 */
export async function textoDaResposta(resposta: Response): Promise<string> {
	const tipo = resposta.headers.get('content-type') ?? '';
	const codificacao = /charset=([\w-]+)/i.exec(tipo)?.[1] ?? 'utf-8';
	return new TextDecoder(codificacao).decode(await resposta.arrayBuffer());
}

/**
 * O nome em até duas linhas de 12 letras. Nome comprido é cortado no meio: a extensão aparece sempre.
 *
 * Exemplo: `nomeEmDuasLinhas('cronograma-de-entregas.xlsx')` → `['cronograma-', '…regas.xlsx']`
 */
export function nomeEmDuasLinhas(nome: string): string[] {
	if (nome.length <= 12) return [nome];
	const quebra = Math.max(...['-', '_', ' '].map((sinal) => nome.lastIndexOf(sinal, 11))) + 1 || 12;
	const resto = nome.slice(quebra);
	return [nome.slice(0, quebra), resto.length > 12 ? `…${resto.slice(-10)}` : resto];
}

/** `tamanhoLegivel(18234)` → `'18 KB'`; `tamanhoLegivel(2411724)` → `'2,3 MB'` */
export function tamanhoLegivel(bytes: number): string {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1048576) return `${Math.round(bytes / 1024)} KB`;
	return `${(bytes / 1048576).toFixed(1).replace('.', ',')} MB`;
}

const DIA_E_MES = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });

/** `'PDF · 18 KB · Você, 29/12'` */
export function legendaDoDocumento(documento: DocumentoDoProjeto): string {
	const enviado = new Date(documento.enviado_em);
	const quem = documento.enviado_por_mim ? 'Você' : documento.enviado_por;
	const quando = Number.isNaN(enviado.getTime()) ? '' : `, ${DIA_E_MES.format(enviado)}`;
	return `${NOME_DO_TIPO[tipoDe(documento.nome)]} · ${tamanhoLegivel(documento.tamanho)} · ${quem}${quando}`;
}
