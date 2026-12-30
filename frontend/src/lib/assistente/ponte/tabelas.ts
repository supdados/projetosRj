/** Formato do espelho (`loja.tab`): o mesmo do protótipo, com os rótulos que a pessoa vê e datas em ISO. */

import type { DocObservacao } from '$lib/observacao/tipos';
import type { TipoDeDocumento } from '$lib/documentos/tipos';
import type { SituacaoDaEtapa } from './tipos';

export interface LinkPersonalizado {
	nome: string;
	url: string;
}
export type LinkFixo = 'github' | 'documentacao' | 'produto';

export interface ProjetoEspelhado {
	id: string;
	/** O número que a pessoa vê; no app é o id. */
	numero: number;
	titulo: string;
	descricao: string;
	status: string;
	prioridade: string | null;
	tipo: string | null;
	especial: string | null;
	area: string;
	orgao: string;
	/** Indicador ABEP: o app guarda, mas não mostra o campo hoje. Só para leitura. */
	abep: string | null;
	sei: string[];
	objetivo: string | null;
	resultado: string | null;
	indicadores: string[];
	links: Partial<Record<LinkFixo, string>>;
	personalizados: LinkPersonalizado[];
	observacao: DocObservacao | null;
	documentos: string[];
	etapas: string[];
}

export interface EtapaEspelhada {
	id: string;
	/** "1200.3", como na tabela. */
	numero: string;
	nome: string;
	comentario: string;
	inicio: string | null;
	fim: string | null;
	responsaveis: string[];
	status: SituacaoDaEtapa;
	/** Reunião do Google: só o fluxo do calendário mexe nela. */
	reuniao: boolean;
	tarefas: string[];
}

export interface TarefaEspelhada {
	id: string;
	titulo: string;
	prioridade: string | null;
	tipo: string | null;
	status: string;
	responsaveis: string[];
	/** Autor ou administrador: só eles mudam nome, prioridade e responsáveis, finalizam e excluem. */
	minha: boolean;
}

export interface DocumentoEspelhado {
	id: string;
	nome: string;
	tipo: TipoDeDocumento;
	tam: number;
	quem: string;
	/** Dia do envio, "30/12". */
	dia: string;
	url: string;
	pode_excluir: boolean;
}

export interface Tabelas {
	projetos: Record<string, ProjetoEspelhado>;
	etapas: Record<string, EtapaEspelhada>;
	tarefas: Record<string, TarefaEspelhada>;
	documentos: Record<string, DocumentoEspelhado>;
	geral: { g: { atual: string | null; anterior: string | null } };
}
export type NomeDaTabela = keyof Tabelas;
export type Registro = object & { id?: string };

/** `campo` ausente: o registro nasceu (`antes` vazio) ou sumiu (`depois` vazio). */
export interface Mudanca {
	t: NomeDaTabela;
	id: string;
	campo?: string;
	antes?: unknown;
	depois?: unknown;
}

const LETRA = { projetos: 'p', etapas: 'e', tarefas: 't', documentos: 'd' } as const;

/** `refDe('etapas', 12)` → "e12" */
export const refDe = (t: keyof typeof LETRA, id: number): string => `${LETRA[t]}${id}`;

/** `numeroDe('e12')` → 12 */
export function numeroDe(ref: string): number {
	const n = Number(ref.slice(1));
	if (!Number.isInteger(n)) throw new Error(`Id inválido "${ref}": esperado letra e número, como "e12".`);
	return n;
}
