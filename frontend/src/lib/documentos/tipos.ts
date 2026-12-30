/** Tipos da área Documentos do projeto. */

/** Um documento como a API o devolve (routes/api/project_documents.py). */
export interface DocumentoDoProjeto {
	id: number;
	nome: string;
	tamanho: number;
	enviado_por: string;
	enviado_por_mim: boolean;
	enviado_em: string; // ISO 8601
	url: string;
	url_miniatura: string | null;
	/** Largura e altura; ausente nas miniaturas antigas, que têm 240 × 168. */
	medidas_da_miniatura?: [number, number] | null;
	pode_excluir: boolean;
}

export type TipoDeDocumento =
	| 'pdf'
	| 'texto'
	| 'planilha'
	| 'slides'
	| 'imagem'
	| 'pacote'
	| 'video'
	| 'audio'
	| 'outro';

/** Envio que não deu certo. `podeRepetir` é falso quando o arquivo em si foi recusado. */
export interface FalhaNoEnvio {
	/** Curto, para caber embaixo da miniatura. */
	texto: string;
	/** A frase inteira. */
	detalhe: string;
	podeRepetir: boolean;
}

/** `enviando` e `falha`: ainda sem id do servidor (id negativo). `novo`: anima a chegada. */
export interface DocumentoNaTela extends DocumentoDoProjeto {
	enviando?: boolean;
	/** 0 a 1. */
	progresso?: number;
	falha?: FalhaNoEnvio;
	novo?: boolean;
	/** O id provisório de quem acabou de ser enviado: é o mesmo item na tela, agora com outro id. */
	chave?: number;
}

/** Mostra um recado; com `desfazer`, o botão "Desfazer". */
export type Avisar = (texto: string, desfazer?: () => void) => void;
