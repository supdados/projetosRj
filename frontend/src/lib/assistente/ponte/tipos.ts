/**
 * O contrato entre a página do projeto e o assistente. A página entrega um `AcessoDaPagina`
 * (o que ela já sabe fazer); `ligar.ts` o transforma na `PonteDoProjeto`, que é o que as portas
 * usam. Nada daqui existe com o assistente desligado.
 *
 * Quem precisar de mais um campo o acrescenta aqui, com uma linha dizendo para quê.
 */

import type ObservacaoComputador from '$lib/components/projeto-computador/ObservacaoComputador.svelte';
import type DocumentosComputador from '$lib/components/projeto-computador/DocumentosComputador.svelte';
import type StageTaskQuickAdd from '$lib/components/StageTaskQuickAdd.svelte';
import type { EditorDaObservacao } from '$lib/observacao/editor/criarEditor';
import type { DocObservacao } from '$lib/observacao/tipos';
import type { TaskDrawerStore } from '$lib/stores/taskDrawer';
import type { StageTasksResult } from '$lib/types/pendentes';
import type {
	EtapaAddPayload,
	EtapaInlineField,
	EtapaResponsavelArea,
	ProjectDetailData,
	ProjectInlinePayload
} from '$lib/types/projectDetail';
import type { CreateTarefaInput, TaskCard } from '$lib/types/tasks';
import type { TaskFieldEdits } from '$lib/types/taskDrawer';
import type { TarefasGuardadas } from '$lib/utils/tarefasGuardadas';
import type { TaskStatus } from '$lib/utils/taskStatus';
import type { Mudanca } from './tabelas';

/** Situação de uma etapa: o app guarda duas marcas (`iniciada`, `done`). */
export type SituacaoDaEtapa = 'Não iniciada' | 'Iniciada' | 'Concluída';

/** Só os campos do card que o assistente usa. */
export type CartaoDeTarefa = Pick<
	TaskCard,
	| 'id'
	| 'descricao'
	| 'status'
	| 'responsavel'
	| 'assignees'
	| 'prioridade'
	| 'tipo_pedido'
	| 'etapa_id'
	| 'is_archived'
	| 'ordem'
> & { permissions?: { can_finalize?: boolean } };

/** Pessoa que pode ser responsável por tarefa neste projeto. */
export interface PessoaDoProjeto {
	id: number;
	name: string;
	subtitle: string;
}

/** Área que pode ser responsável por etapa; `id` nulo é "Outras áreas". */
export interface AreaDoProjeto {
	id: number | null;
	sigla: string;
	nome: string;
	pai_id: number | null;
}

/** O catálogo da EEGD com os ids do app. */
export interface ObjetivoDaEegd {
	id: number;
	nome: string;
	resultados: { id: number; nome: string; indicadores: { id: number; nome: string }[] }[];
}

/** O que a pessoa pode fazer neste projeto agora; o servidor continua decidindo. */
export interface PermissoesDaPonte {
	/** Pode editar o projeto (não olha se ele está finalizado). */
	readonly editar: boolean;
	/** Pode concluir o projeto. */
	readonly concluir: boolean;
	/** Áreas para as quais ela pode levar o projeto (Área Responsável). */
	readonly areasDoProjeto: readonly { id: number; sigla: string }[];
}

/**
 * Uma função por gravação. Cada uma chama a mesma rota do clique, atualiza a página com a
 * resposta e rejeita com a mensagem do servidor. Quem usa é `gravar.ts`; as portas da tela
 * mudam o espelho (`loja.por`) e deixam a gravação com ele.
 */
export interface GravacoesDoProjeto {
	projeto(campos: ProjectInlinePayload): Promise<void>;
	concluir(): Promise<void>;
	/** `antes` é o texto sobre o qual o assistente escreveu: o que a pessoa digitou depois fica. */
	observacao(doc: DocObservacao | null, antes: DocObservacao | null): Promise<void>;
	criarEtapa(etapa: EtapaAddPayload): Promise<number>;
	campoDaEtapa(id: number, campo: EtapaInlineField, valor: string | null): Promise<void>;
	/** Datas como estão, sem passar o fim de semana para a segunda. Só para voltar ao que era. */
	datasExatas(id: number, datas: { data_inicio: string | null; data_fim: string | null }): Promise<void>;
	comentarioDaEtapa(id: number, texto: string): Promise<void>;
	areasDaEtapa(id: number, areas: EtapaResponsavelArea[]): Promise<void>;
	situacaoDaEtapa(id: number, situacao: SituacaoDaEtapa): Promise<void>;
	ordemDasEtapas(ids: number[]): Promise<void>;
	excluirEtapa(id: number): Promise<void>;
	criarTarefa(tarefa: CreateTarefaInput): Promise<number>;
	camposDaTarefa(id: number, campos: TaskFieldEdits): Promise<void>;
	statusDaTarefa(id: number, status: TaskStatus): Promise<void>;
	pessoasDaTarefa(id: number, ids: number[]): Promise<void>;
	moverTarefa(id: number, etapaId: number): Promise<void>;
	excluirTarefa(id: number): Promise<void>;
	excluirDocumento(id: number): Promise<void>;
	/** Desfaz a exclusão: o mesmo id volta. */
	restaurarDocumento(id: number): Promise<void>;
}

/** O que o assistente abre, fecha e mede na tela. */
export interface TelaDoProjeto {
	/** Resolve com a gaveta na tela e as tarefas da etapa listadas. */
	abrirGaveta(etapaId: number): Promise<void>;
	fecharGaveta(): void;
	/** A etapa da gaveta aberta. */
	gavetaAberta(): number | null;
	observacao: {
		expandir(): Promise<void>;
		encolher(): Promise<void>;
		expandida(): boolean;
		/** `null` enquanto o campo está em leitura. */
		editor(): EditorDaObservacao | null;
		/** Troca a leitura pelo editor, sem mover o foco se a pessoa estiver em outro campo. */
		abrirEditor(): Promise<EditorDaObservacao | null>;
		/** O texto que está na tela, também o que ainda não foi gravado. */
		texto(): DocObservacao | null;
	};
	documentos: {
		abrir(id: number): Promise<void>;
		/** Fecha a janela ou a prévia. */
		fechar(): void;
		/** O documento da janela aberta; a prévia não conta. */
		aberto(): number | null;
	};
	/** Quem rola a página: o `<main>`, não a janela. */
	readonly rolagem: HTMLElement;
}

export interface PonteDoProjeto {
	readonly projetoId: number;
	/** O que a página tem agora; `null` ao trocar de projeto. */
	detalhe(): ProjectDetailData | null;
	/** Tarefas não arquivadas com etapa; `null` até a primeira busca. */
	tarefas(): readonly CartaoDeTarefa[] | null;
	pessoas(): readonly PessoaDoProjeto[];
	areas(): readonly AreaDoProjeto[];
	eegd(): readonly ObjetivoDaEegd[];
	/** Avisa a cada mudança do detalhe ou das tarefas, inclusive por clique; devolve como parar. */
	aoMudar(f: () => void): () => void;
	/** Resolve quando pessoas, áreas e tarefas chegaram: antes disso o cérebro não deve responder. */
	pronta: Promise<void>;
	/** Quando `pronta` falhou: busca tudo de novo. Quem chama é a pessoa, ao ligar a seta. */
	tentarDeNovo(): Promise<void>;
	/** Relê o projeto no servidor. */
	reler(): Promise<void>;
	/** A página ainda mostra este projeto. */
	valendo(): boolean;
	readonly pode: PermissoesDaPonte;
	readonly gravar: GravacoesDoProjeto;
	readonly tela: TelaDoProjeto;
}

/** Uma mudança que não chegou ao servidor, com o motivo que ele deu. */
export interface FalhaAoGravar {
	motivo: string;
	mudancas: Mudanca[];
}

/**
 * O que a `+page.svelte` do projeto entrega. São as peças que ela já tem: nenhuma regra nova mora
 * lá.
 */
export interface AcessoDaPagina {
	projetoId: number;
	valendo(): boolean;
	detalhe(): ProjectDetailData | null;
	/** Põe na página o que uma gravação respondeu. */
	mudar(muda: (detalhe: ProjectDetailData) => ProjectDetailData): void;
	reler(): Promise<void>;
	/** Conclui com a comemoração da tela; `responder` recebe o motivo da recusa ou `null`. */
	concluir(responder: (motivo: string | null) => void): void;
	tarefasGuardadas: TarefasGuardadas<StageTasksResult>;
	abrirGaveta(etapaId: number): void;
	fecharGaveta(): void;
	etapaDaGaveta(): number | null;
	gaveta(): ReturnType<typeof StageTaskQuickAdd> | null;
	drawer: TaskDrawerStore;
	observacao(): ReturnType<typeof ObservacaoComputador> | null;
	documentos(): ReturnType<typeof DocumentosComputador> | null;
}

/** O que a página guarda da ponte ligada. */
export interface PonteLigada {
	/** Os dados da página mudaram. */
	mudou(): void;
	/** Tarefas de uma etapa chegaram, pela gaveta ou pela busca antecipada. */
	tarefasChegaram(etapaId: number, resultado: StageTasksResult): void;
	/** A página saiu deste projeto. */
	soltar(): void;
}
