/** O que a prévia e a janela pedem à camada que junta as duas. */
export interface Acoes {
	abrir: (id: number) => void;
	expandir: () => void;
	fechar: () => void;
	buscar: (texto: string) => void;
	adicionar: () => void;
	excluir: (id: number) => void;
	tentar: (id: number) => void;
	descartar: (id: number) => void;
	desfazer: () => void;
}

/** Recado no pé da prévia e da lista: exclusão, com "Desfazer", ou um erro. */
export interface Recado {
	/** Com o nome cortado para caber em `larg` px. */
	texto: (larg: number) => string;
	desfazer: boolean;
}

/** O documento que a pessoa pediu para excluir, esperando a confirmação. */
export interface Pergunta {
	id: number;
	nome: string;
	/** Funções: a lista pode ser refeita com a pergunta aberta. */
	lixeira: () => HTMLElement | null;
	/** O item da prévia; `null` na janela. */
	arquivo: (() => HTMLElement | null) | null;
	sim: () => void;
}
