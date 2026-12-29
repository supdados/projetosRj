/** Tipos do documento da Observação (JSON do Tiptap) e das menções. */

import type { DocumentoDoProjeto } from '$lib/documentos/tipos';

export type NomeDeCor = 'vermelho' | 'laranja' | 'verde' | 'azul';
export type NomeDeMarca = 'amarelo' | 'verde' | 'azul' | 'rosa';

export type TipoDeMencao = 'sei' | 'documento' | 'etapa' | 'tarefa' | 'link' | 'data' | 'area';

/** O que identifica um item mencionado; o nome vem de `itensDeMencao`. */
export interface RefDaMencao {
	tipo: TipoDeMencao;
	id: string;
}

export interface MarcaObservacao {
	type: 'bold' | 'italic' | 'corTexto' | 'marcaTexto';
	attrs?: { cor: string };
}

export interface NoObservacao {
	type: string;
	attrs?: Record<string, unknown>;
	content?: NoObservacao[];
	text?: string;
	marks?: MarcaObservacao[];
}

export interface DocObservacao extends NoObservacao {
	type: 'doc';
}

/** Tarefa do projeto como o detalhe a manda para o menu de menções. */
export interface TarefaParaMencao {
	id: number;
	nome: string;
	etapa_id: number | null;
	arquivada: boolean;
}

export interface ItemDeMencao extends RefDaMencao {
	nome: string;
	detalhe?: string;
	documento?: DocumentoDoProjeto;
	/** Só resolve nome; fora do menu. */
	oculto?: boolean;
}

/** Resposta de PUT /api/projetos/<id>/observacao. */
export interface ObservacaoSalva {
	observacao: string | null;
	observacao_doc: DocObservacao | null;
	observacao_versao: number;
}
