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

/** `enviando`: ainda sem id do servidor (id negativo). `novo`: anima a chegada. */
export interface DocumentoNaTela extends DocumentoDoProjeto {
	enviando?: boolean;
	novo?: boolean;
}

/** Mostra um recado; com `desfazer`, o botão "Desfazer". */
export type Avisar = (texto: string, desfazer?: () => void) => void;
