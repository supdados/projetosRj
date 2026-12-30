/**
 * Porta dos dados fixos do cérebro. No protótipo eram listas escritas no código; aqui são as do projeto
 * aberto. Cada lista é sempre o mesmo objeto, com o conteúdo trocado: quem a importou vê o valor de agora.
 * Quem as enche é a ponte (`porListas`).
 */
import { ROTULOS_DE_PRIORIDADE, ROTULOS_DE_STATUS, ROTULOS_DE_TIPO } from '../ponte/codigos';
import type { EtapaEspelhada, ProjetoEspelhado, TarefaEspelhada } from '../ponte/tabelas';

export interface ObjetivoComNomes {
	nome: string;
	resultados: { nome: string; indicadores: string[] }[];
}

export const EEGD: ObjetivoComNomes[] = [];
export const PESSOAS: string[] = [];
export const AREAS: string[] = [];
export const ESPECIAIS: string[] = [];
export const TIPOS_ENTREGA: string[] = [];
/** "Finalizado" não é escolha: só o Concluir leva a ele. */
export const STATUS = ['Vigente', 'Suspenso'];
export const PRIORIDADES = [...ROTULOS_DE_PRIORIDADE];
export const STATUS_ETAPA = ['Não iniciada', 'Iniciada', 'Concluída'];
export const STATUS_TAREFA = [...ROTULOS_DE_STATUS];
export const TIPOS_TAREFA = [...ROTULOS_DE_TIPO];
export const FIXOS = { github: 'GitHub', documentacao: 'Documentação', produto: 'Produto' };

export const projetoVazio: Omit<ProjetoEspelhado, 'id' | 'numero'> = {
	titulo: '', descricao: '', status: 'Vigente', prioridade: null, tipo: null, especial: null, area: '', orgao: '',
	abep: null, sei: [], objetivo: null, resultado: null, indicadores: [], links: {}, personalizados: [],
	observacao: null, documentos: [], etapas: []
};
export const etapaVazia: Omit<EtapaEspelhada, 'id'> = {
	numero: '', nome: '', comentario: '', inicio: null, fim: null, responsaveis: [], status: 'Não iniciada',
	reuniao: false, tarefas: []
};
export const tarefaVazia: Omit<TarefaEspelhada, 'id'> = {
	titulo: '', prioridade: null, tipo: null, status: 'Não iniciada', responsaveis: [], minha: true
};

export interface ListasDoProjeto {
	pessoas: string[];
	areas: string[];
	especiais: string[];
	tiposDeEntrega: string[];
	eegd: ObjetivoComNomes[];
}

const trocar = <T>(lista: T[], novos: readonly T[]): void => {
	lista.splice(0, lista.length, ...novos);
};

/** Troca o conteúdo das listas; a mesma lista continua valendo para quem a importou. */
export function porListas(listas: ListasDoProjeto): void {
	trocar(PESSOAS, listas.pessoas);
	trocar(AREAS, listas.areas);
	trocar(ESPECIAIS, listas.especiais);
	trocar(TIPOS_ENTREGA, listas.tiposDeEntrega);
	trocar(EEGD, listas.eegd);
}
