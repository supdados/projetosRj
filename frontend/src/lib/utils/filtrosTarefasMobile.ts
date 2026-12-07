/**
 * Filtros da aba Tarefas do projeto no app mobile (desenho 6B de 05/12/2026):
 * pílulas rápidas ("Minhas", "Alta prioridade", "Criadas por mim") e a folha
 * "Filtros" mexem no MESMO estado (`FiltrosDeTarefas`). Tudo é filtrado no
 * próprio aparelho, sobre o que a aba já carregou de
 * `GET /api/tarefas?project=<id>` (e, com "Mostrar arquivadas", também de
 * `?modo=arquivadas`).
 *
 * O estado fica em memória por projeto (`lembrarFiltros`/`filtrosLembrados`):
 * sair e voltar ao projeto na mesma sessão mantém; recarregar a página zera.
 *
 * Exemplo:
 *   const f = alternarAltaPrioridade(filtrosVazios());   // prioridades = urgente + alta
 *   filtrarTarefas(tarefas, f, meuId).length              // 4
 *   contarCamposAtivos(f)                                  // 1 (selo do botão de ajustes)
 */

import { TASK_STATUS_ORDER, normalizeStatus, type TaskStatus } from '$lib/utils/taskStatus';
import { initialsFromName } from '$lib/utils/commentPresentation';
import { plural } from '$lib/utils/colecaoCapa';
import type { TaskAssignee, TaskCard } from '$lib/types/tasks';

/** O que os filtros leem de cada tarefa (subconjunto do `TaskCard`). */
export type TarefaFiltravel = Pick<
	TaskCard,
	| 'id'
	| 'status'
	| 'prioridade'
	| 'tipo_pedido'
	| 'etapa_id'
	| 'project_id'
	| 'created_by_id'
	| 'assignees'
>;

/** Estado único dos filtros (pílulas + folha). Listas vazias = sem filtro naquele campo. */
export interface FiltrosDeTarefas {
	situacoes: TaskStatus[];
	prioridades: string[];
	tipos: string[];
	/** Ids de usuário dos responsáveis aceitos. */
	responsaveis: number[];
	/** Etapa vinculada (`etapa_id`); `null` = todas. */
	etapa: number | null;
	/**
	 * Projeto (`project_id`) do ESCOPO da página Tarefas; `null` = todos. A aba
	 * do projeto não usa (fica sempre `null`).
	 */
	projeto: number | null;
	criadasPorMim: boolean;
	/** Soma as arquivadas (`?modo=arquivadas`) à lista. */
	arquivadas: boolean;
}

/** Prioridades que a pílula "Alta prioridade" liga (as que vão em vermelho). */
export const PRIORIDADES_ALTAS: readonly string[] = ['urgente', 'alta'];

/** Ordem dos chips de PRIORIDADE na folha (desenho 6B: da mais à menos urgente). */
export const PRIORIDADES_DA_FOLHA: readonly { valor: string; rotulo: string }[] = [
	{ valor: 'urgente', rotulo: 'Urgente' },
	{ valor: 'alta', rotulo: 'Alta' },
	{ valor: 'media', rotulo: 'Média' },
	{ valor: 'baixa', rotulo: 'Baixa' }
];

/** Filtros zerados (cópia nova a cada chamada). */
export function filtrosVazios(): FiltrosDeTarefas {
	return {
		situacoes: [],
		prioridades: [],
		tipos: [],
		responsaveis: [],
		etapa: null,
		projeto: null,
		criadasPorMim: false,
		arquivadas: false
	};
}

/** Cópia profunda (as listas não são compartilhadas entre rascunho e aplicado). */
export function copiarFiltros(filtros: FiltrosDeTarefas): FiltrosDeTarefas {
	return {
		...filtros,
		situacoes: [...filtros.situacoes],
		prioridades: [...filtros.prioridades],
		tipos: [...filtros.tipos],
		responsaveis: [...filtros.responsaveis]
	};
}

/** Liga/desliga um valor numa lista, mantendo a ordem dos demais. */
export function alternarNaLista<T>(lista: readonly T[], valor: T): T[] {
	return lista.includes(valor) ? lista.filter((x) => x !== valor) : [...lista, valor];
}

/** A tarefa passa em todos os campos, MENOS a situação (base das contagens da folha). */
function passaSemSituacao(
	tarefa: TarefaFiltravel,
	filtros: FiltrosDeTarefas,
	meuId: number | null
): boolean {
	const { prioridades, tipos, responsaveis, etapa } = filtros;
	if (prioridades.length > 0 && !prioridades.includes(tarefa.prioridade ?? '')) return false;
	if (tipos.length > 0 && !tipos.includes(tarefa.tipo_pedido ?? '')) return false;
	if (etapa !== null && tarefa.etapa_id !== etapa) return false;
	if (filtros.projeto !== null && tarefa.project_id !== filtros.projeto) return false;
	if (filtros.criadasPorMim && (meuId === null || tarefa.created_by_id !== meuId)) return false;
	if (responsaveis.length === 0) return true;
	return tarefa.assignees.some((pessoa) => responsaveis.includes(pessoa.id));
}

/** A tarefa passa em todos os filtros. */
export function tarefaPassaNosFiltros(
	tarefa: TarefaFiltravel,
	filtros: FiltrosDeTarefas,
	meuId: number | null
): boolean {
	const { situacoes } = filtros;
	if (situacoes.length > 0 && !situacoes.includes(normalizeStatus(tarefa.status))) return false;
	return passaSemSituacao(tarefa, filtros, meuId);
}

/**
 * Tarefas que passam nos filtros, na ordem recebida.
 *
 * Exemplo: `filtrarTarefas(tarefas, { ...filtrosVazios(), tipos: ['bug'] }, 7)`
 */
export function filtrarTarefas<T extends TarefaFiltravel>(
	tarefas: readonly T[],
	filtros: FiltrosDeTarefas,
	meuId: number | null
): T[] {
	return tarefas.filter((tarefa) => tarefaPassaNosFiltros(tarefa, filtros, meuId));
}

/**
 * Número de cada situação na folha: conta com os OUTROS filtros aplicados, para
 * a pessoa ver quantas sobrariam ao marcar aquela situação.
 */
export function contagemPorSituacao(
	tarefas: readonly TarefaFiltravel[],
	filtros: FiltrosDeTarefas,
	meuId: number | null
): Record<TaskStatus, number> {
	const contagem = Object.fromEntries(TASK_STATUS_ORDER.map((s) => [s, 0])) as Record<
		TaskStatus,
		number
	>;
	for (const tarefa of tarefas) {
		if (passaSemSituacao(tarefa, filtros, meuId)) contagem[normalizeStatus(tarefa.status)] += 1;
	}
	return contagem;
}

/** Selo do botão de ajustes: quantos CAMPOS têm filtro (não quantos valores). */
export function contarCamposAtivos(filtros: FiltrosDeTarefas): number {
	const campos = [
		filtros.situacoes.length > 0,
		filtros.prioridades.length > 0,
		filtros.tipos.length > 0,
		filtros.responsaveis.length > 0,
		filtros.etapa !== null,
		filtros.projeto !== null,
		filtros.criadasPorMim,
		filtros.arquivadas
	];
	return campos.filter(Boolean).length;
}

/** Há algum filtro ligado? */
export function temFiltro(filtros: FiltrosDeTarefas): boolean {
	return contarCamposAtivos(filtros) > 0;
}

/** "Minhas" está ligada quando o filtro de responsável é exatamente "Eu". */
export function minhasAtiva(filtros: FiltrosDeTarefas, meuId: number | null): boolean {
	return meuId !== null && filtros.responsaveis.length === 1 && filtros.responsaveis[0] === meuId;
}

/** Pílula "Minhas": liga = responsável só "Eu"; desliga = tira "Eu" do filtro. */
export function alternarMinhas(filtros: FiltrosDeTarefas, meuId: number | null): FiltrosDeTarefas {
	if (meuId === null) return filtros;
	const responsaveis = minhasAtiva(filtros, meuId)
		? filtros.responsaveis.filter((id) => id !== meuId)
		: [meuId];
	return { ...filtros, responsaveis };
}

/** "Alta prioridade" está ligada quando só há prioridades altas (Urgente e/ou Alta) marcadas. */
export function altaPrioridadeAtiva(filtros: FiltrosDeTarefas): boolean {
	const { prioridades } = filtros;
	return prioridades.length > 0 && prioridades.every((p) => PRIORIDADES_ALTAS.includes(p));
}

/** Pílula "Alta prioridade": liga = Urgente + Alta; desliga = tira as duas. */
export function alternarAltaPrioridade(filtros: FiltrosDeTarefas): FiltrosDeTarefas {
	const prioridades = altaPrioridadeAtiva(filtros)
		? filtros.prioridades.filter((p) => !PRIORIDADES_ALTAS.includes(p))
		: [...PRIORIDADES_ALTAS];
	return { ...filtros, prioridades };
}

/** Pílula "Criadas por mim". */
export function alternarCriadasPorMim(filtros: FiltrosDeTarefas): FiltrosDeTarefas {
	return { ...filtros, criadasPorMim: !filtros.criadasPorMim };
}

/** Pessoa da seção RESPONSÁVEL da folha. */
export interface PessoaDoFiltro {
	id: number;
	nome: string;
	iniciais: string;
}

/** Converte um responsável da API (iniciais do servidor; sem elas, do nome). */
function pessoaDoResponsavel(pessoa: TaskAssignee): PessoaDoFiltro {
	return { id: pessoa.id, nome: pessoa.name, iniciais: pessoa.initials || initialsFromName(pessoa.name) };
}

/**
 * Pessoas que aparecem como responsáveis nas tarefas, sem repetir e sem "Eu"
 * (que entra à parte, primeiro): quem tem mais tarefas vem antes; empate, por nome.
 */
export function pessoasDasTarefas(
	tarefas: readonly Pick<TaskCard, 'assignees'>[],
	meuId: number | null
): PessoaDoFiltro[] {
	const porId = new Map<number, { pessoa: PessoaDoFiltro; total: number }>();
	for (const responsavel of tarefas.flatMap((t) => t.assignees)) {
		if (responsavel.id === meuId) continue;
		const atual = porId.get(responsavel.id);
		if (atual) atual.total += 1;
		else porId.set(responsavel.id, { pessoa: pessoaDoResponsavel(responsavel), total: 1 });
	}
	return [...porId.values()]
		.sort((a, b) => b.total - a.total || a.pessoa.nome.localeCompare(b.pessoa.nome, 'pt-BR'))
		.map((item) => item.pessoa);
}

/**
 * Pessoas mostradas antes de "Ver todos": as `limite` primeiras e, depois
 * delas, as já marcadas que ficariam escondidas (um filtro ligado nunca some).
 */
export function pessoasVisiveis(
	pessoas: readonly PessoaDoFiltro[],
	marcadas: readonly number[],
	limite: number
): PessoaDoFiltro[] {
	return pessoas.filter((pessoa, i) => i < limite || marcadas.includes(pessoa.id));
}

/** Etapa da lista "Etapa vinculada". */
export interface EtapaDoFiltro {
	id: number;
	/** "42.3 · Nome da etapa" quando há código; senão só o nome. */
	rotulo: string;
	total: number;
}

/**
 * Etapas que têm tarefa, na ordem em que aparecem (o hub já agrupa por etapa).
 * O código é o da tabela de etapas do desktop ("114.3", contado sobre todas as
 * etapas): vem de `codigos` (aba Tarefas do projeto) ou, sem eles, do
 * `etapa_display_id` do hub, que segue a mesma regra.
 */
export function etapasDasTarefas(
	tarefas: readonly Pick<TaskCard, 'etapa_id' | 'etapa_titulo' | 'etapa_display_id'>[],
	codigos?: ReadonlyMap<number, string>
): EtapaDoFiltro[] {
	const porId = new Map<number, EtapaDoFiltro>();
	for (const tarefa of tarefas) {
		if (tarefa.etapa_id === null) continue;
		const atual = porId.get(tarefa.etapa_id);
		if (atual) {
			atual.total += 1;
			continue;
		}
		const nome = tarefa.etapa_titulo?.trim() || 'Etapa sem nome';
		const codigo = codigos?.get(tarefa.etapa_id) ?? tarefa.etapa_display_id;
		const rotulo = codigo ? `${codigo} · ${nome}` : nome;
		porId.set(tarefa.etapa_id, { id: tarefa.etapa_id, rotulo, total: 1 });
	}
	return [...porId.values()];
}

/** Valor da linha "Etapa vinculada": "Todas" ou o nome da etapa escolhida. */
export function rotuloDaEtapaEscolhida(
	etapas: readonly EtapaDoFiltro[],
	etapaId: number | null
): string {
	if (etapaId === null) return 'Todas';
	return etapas.find((e) => e.id === etapaId)?.rotulo ?? 'Etapa escolhida';
}

/** Linha sob os filtros: "4 de 26 tarefas". */
export function textoDoResultado(mostradas: number, total: number): string {
	return `${mostradas} de ${plural(total, 'tarefa')}`;
}

/** Rodapé da folha: "Mostrar 4 tarefas" / "Mostrar 1 tarefa". */
export function textoDoBotaoMostrarTarefas(total: number): string {
	return `Mostrar ${plural(total, 'tarefa')}`;
}

/** Ícone do cartão de vazio do filtro (do kit: check, ajustes). */
export type IconeDoVazioDoFiltro = 'check' | 'filtro';

/** Frase e ícone do cartão "nada com esse filtro" (versão leve do vazio 3C). */
export interface VazioDoFiltro {
	texto: string;
	icone: IconeDoVazioDoFiltro;
}

const SITUACAO_NA_FRASE: Readonly<Record<TaskStatus, string>> = {
	nao_iniciada: 'não iniciada',
	em_andamento: 'em andamento',
	para_validacao: 'para validação',
	para_ajustes: 'para ajustes',
	finalizada: 'finalizada'
};

/** O único campo ligado, quando há só um (para a frase do vazio ser específica). */
function campoUnico(filtros: FiltrosDeTarefas, meuId: number | null): string | null {
	if (contarCamposAtivos(filtros) !== 1) return null;
	if (filtros.situacoes.length === 1) return `situacao:${filtros.situacoes[0]}`;
	if (minhasAtiva(filtros, meuId)) return 'minhas';
	if (altaPrioridadeAtiva(filtros)) return 'alta';
	if (filtros.criadasPorMim) return 'criadas';
	return null;
}

/**
 * Frase do vazio que descreve o filtro quando dá: "Nenhuma tarefa finalizada."
 * (só Finalizada), "Nenhuma tarefa sua.", etc.; senão "Nenhuma tarefa com esses filtros.".
 */
export function vazioDoFiltro(filtros: FiltrosDeTarefas, meuId: number | null): VazioDoFiltro {
	const campo = campoUnico(filtros, meuId);
	if (campo?.startsWith('situacao:')) {
		const situacao = campo.slice('situacao:'.length) as TaskStatus;
		const icone: IconeDoVazioDoFiltro = situacao === 'finalizada' ? 'check' : 'filtro';
		return { texto: `Nenhuma tarefa ${SITUACAO_NA_FRASE[situacao]}.`, icone };
	}
	if (campo === 'minhas') return { texto: 'Nenhuma tarefa sua.', icone: 'filtro' };
	if (campo === 'alta') return { texto: 'Nenhuma tarefa de alta prioridade.', icone: 'filtro' };
	if (campo === 'criadas') return { texto: 'Nenhuma tarefa criada por você.', icone: 'filtro' };
	return { texto: 'Nenhuma tarefa com esses filtros.', icone: 'filtro' };
}

/** Lista ativa + arquivadas, sem repetir id (a ativa vence). */
export function juntarComArquivadas<T extends { id: number }>(
	ativas: readonly T[],
	arquivadas: readonly T[] | null
): T[] {
	if (!arquivadas || arquivadas.length === 0) return [...ativas];
	const ids = new Set(ativas.map((t) => t.id));
	return [...ativas, ...arquivadas.filter((t) => !ids.has(t.id))];
}

const filtrosPorProjeto = new Map<number, FiltrosDeTarefas>();

/** Guarda os filtros do projeto até recarregar a página. */
export function lembrarFiltros(projetoId: number, filtros: FiltrosDeTarefas): void {
	filtrosPorProjeto.set(projetoId, copiarFiltros(filtros));
}

/** Filtros guardados do projeto nesta sessão, ou zerados. */
export function filtrosLembrados(projetoId: number): FiltrosDeTarefas {
	const guardados = filtrosPorProjeto.get(projetoId);
	return guardados ? copiarFiltros(guardados) : filtrosVazios();
}
