/**
 * Página Tarefas no celular (aba "Tarefas" da barra inferior, desenho 10A de
 * 05/12/2026): lista ÚNICA de todas as tarefas que a pessoa vê, agrupada por
 * situação, com o projeto na 2ª linha. Os filtros são o MESMO estado da aba
 * Tarefas do projeto (`FiltrosDeTarefas`, `utils/filtrosTarefasMobile.ts`),
 * aplicados no aparelho sobre `GET /api/tarefas?todas=1` (o hub inteiro numa
 * chamada); só a ÁREA vai ao servidor (`?orgao=`, o escopo de área do app).
 * O agrupamento troca para "por projeto" no "Por situação ⌄" da linha de
 * contagem (`agruparTarefasDaPagina`, em `utils/agrupamentoTarefasPagina.ts`); a
 * escolha vive em memória junto com os filtros (`lembrarAgrupamentoDaPagina`).
 *
 * Exemplo:
 *   const tarefas = tarefasDoHub(hub);                         // achata os grupos de projeto
 *   const f = filtrosIniciaisDaPagina(7);                      // "Minhas" ligada
 *   const lista = agruparTarefasDaPagina(filtrarTarefas(tarefas, f, 7), 'situacao');
 */

import { codigosDasEtapas, type EtapaDaNovaTarefa } from '$lib/utils/etapasMobile';
import { normalizeStatus, type TaskStatus } from '$lib/utils/taskStatus';
import type { AgrupamentoDaPagina } from '$lib/utils/agrupamentoTarefasPagina';
import { normalizeSearchText } from '$lib/utils/orgaoTree';
import { plural } from '$lib/utils/colecaoCapa';
import {
	contarCamposAtivos,
	copiarFiltros,
	filtrosVazios,
	minhasAtiva,
	textoDoResultado,
	vazioDoFiltro,
	type EtapaDoFiltro,
	type FiltrosDeTarefas,
	type VazioDoFiltro
} from '$lib/utils/filtrosTarefasMobile';
import type { TaskCard, TaskHubData, TaskProjectOption } from '$lib/types/tasks';
import type { ProjectDetailData } from '$lib/types/projectDetail';
import type { OrgaoSelectOption } from '$lib/types/orgaoTreeSelect';

/** Tarefa da página: o card do hub + o título e a área do projeto (vêm do grupo). */
export interface TarefaDaPagina extends TaskCard {
	project_id: number;
	projeto_titulo: string;
	/** Sigla da área do projeto (cabeçalho do agrupamento por projeto); `null` = sem área. */
	projeto_orgao_sigla: string | null;
}

/**
 * Achata os grupos de projeto do hub numa lista só, com o título e a sigla da
 * área do projeto em cada tarefa. Tarefa sem projeto fica de fora: o detalhe
 * mobile da tarefa vive dentro do projeto (`/projetos/<id>?tarefa=`) — e não há
 * nenhuma no banco.
 *
 * Exemplo: `tarefasDoHub({ groups: [{ project_id: 3, project_titulo: ' Painel ', project_orgao_sigla: 'SETD', tasks: [t] }] })`
 *          → `[{ ...t, project_id: 3, projeto_titulo: 'Painel', projeto_orgao_sigla: 'SETD' }]`
 */
export function tarefasDoHub(hub: Pick<TaskHubData, 'groups'> | null): TarefaDaPagina[] {
	if (!hub) return [];
	return hub.groups.flatMap((grupo) => {
		const projetoId = grupo.project_id;
		if (projetoId === null) return [];
		const titulo = grupo.project_titulo?.trim() || 'Projeto sem nome';
		const sigla = grupo.project_orgao_sigla?.trim() || null;
		return grupo.tasks.map((t) => ({
			...t,
			project_id: projetoId,
			projeto_titulo: titulo,
			projeto_orgao_sigla: sigla
		}));
	});
}

/**
 * Busca "tarefa ou projeto": trecho da descrição ou do título do projeto, sem
 * ligar para acentos nem maiúsculas. Termo vazio devolve tudo.
 *
 * Exemplo: `buscarTarefas(tarefas, 'painel')` → as do "Painel EEGD" e as que citam painel.
 */
export function buscarTarefas<T extends { descricao: string; projeto_titulo: string }>(
	tarefas: readonly T[],
	termo: string
): T[] {
	const alvo = normalizeSearchText(termo.trim());
	if (!alvo) return [...tarefas];
	return tarefas.filter(
		(t) =>
			normalizeSearchText(t.descricao).includes(alvo) ||
			normalizeSearchText(t.projeto_titulo).includes(alvo)
	);
}

/**
 * "Para eu validar" ligada: só Para validação E criadas por mim (quem criou é
 * quem finaliza). Não olha o responsável.
 */
export function paraEuValidarAtiva(filtros: FiltrosDeTarefas, meuId: number | null): boolean {
	const { situacoes } = filtros;
	return (
		meuId !== null &&
		filtros.criadasPorMim &&
		situacoes.length === 1 &&
		situacoes[0] === 'para_validacao'
	);
}

/**
 * Pílula "Para eu validar". Ligar = Para validação + criadas por mim, e tira o
 * filtro de responsável (quem valida é o criador; a tarefa costuma estar com
 * outra pessoa, então "Minhas" junto quase sempre zeraria a lista). Desligar
 * tira as duas coisas e deixa o resto.
 *
 * Exemplo: `alternarParaEuValidar(filtrosIniciaisDaPagina(7), 7)`
 *          → `{ …, situacoes: ['para_validacao'], criadasPorMim: true, responsaveis: [] }`
 */
export function alternarParaEuValidar(
	filtros: FiltrosDeTarefas,
	meuId: number | null
): FiltrosDeTarefas {
	if (meuId === null) return filtros;
	if (paraEuValidarAtiva(filtros, meuId)) {
		return { ...filtros, situacoes: [], criadasPorMim: false };
	}
	return { ...filtros, situacoes: ['para_validacao'], criadasPorMim: true, responsaveis: [] };
}

/** Como a página abre: "Minhas" ligada (o atalho do Início também abre assim). */
export function filtrosIniciaisDaPagina(meuId: number | null): FiltrosDeTarefas {
	const filtros = filtrosVazios();
	if (meuId !== null) filtros.responsaveis = [meuId];
	return filtros;
}

/**
 * Quantas tarefas a contagem mostra ("38 de 237 tarefas", "Mostrar 38
 * tarefas"): só as ABERTAS, porque as finalizadas ficam recolhidas em
 * "Concluídas N ›" — a não ser que o filtro peça Finalizada, quando contam todas.
 */
export function contarParaOResultado(
	tarefas: readonly { status: string }[],
	filtros: Pick<FiltrosDeTarefas, 'situacoes'>
): number {
	if (filtros.situacoes.includes('finalizada')) return tarefas.length;
	return tarefas.filter((t) => normalizeStatus(t.status) !== 'finalizada').length;
}

/**
 * Texto da linha de contagem (sempre visível quando há tarefas): "12 tarefas"
 * sem filtro; com filtro ou busca, "4 de 26 tarefas" (o "· Limpar" vem ao lado).
 *
 * Exemplo: `textoDaContagemDaPagina(4, 26, true)` → `'4 de 26 tarefas'`
 */
export function textoDaContagemDaPagina(mostradas: number, total: number, comFiltro: boolean): string {
	return comFiltro ? textoDoResultado(mostradas, total) : plural(mostradas, 'tarefa');
}

/** Selo do botão de ajustes da página: os campos de `FiltrosDeTarefas` + a área, se houver. */
export function seloDaPagina(filtros: FiltrosDeTarefas, area: number | null): number {
	return contarCamposAtivos(filtros) + (area === null ? 0 : 1);
}

const SITUACAO_NA_FRASE: Readonly<Record<TaskStatus, string>> = {
	nao_iniciada: 'não iniciada',
	em_andamento: 'em andamento',
	para_validacao: 'para validação',
	para_ajustes: 'para ajustes',
	finalizada: 'finalizada'
};

/**
 * Frase do cartão "nada com esse filtro" da página. Além das frases da aba do
 * projeto (`vazioDoFiltro`), junta "Minhas" + uma situação ("Nenhuma tarefa
 * sua em andamento.", desenho 10A-3), "Para eu validar" e a busca.
 */
export function vazioDaPagina(
	filtros: FiltrosDeTarefas,
	meuId: number | null,
	busca: string
): VazioDoFiltro {
	if (busca.trim()) return { texto: 'Nenhuma tarefa encontrada.', icone: 'filtro' };
	if (paraEuValidarAtiva(filtros, meuId) && contarCamposAtivos(filtros) === 2) {
		return { texto: 'Nenhuma tarefa esperando sua validação.', icone: 'check' };
	}
	const soMinhasESituacao =
		contarCamposAtivos(filtros) === 2 && minhasAtiva(filtros, meuId) && filtros.situacoes.length === 1;
	if (soMinhasESituacao) {
		const situacao = filtros.situacoes[0];
		return { texto: `Nenhuma tarefa sua ${SITUACAO_NA_FRASE[situacao]}.`, icone: 'filtro' };
	}
	return vazioDoFiltro(filtros, meuId);
}

/**
 * Projetos que têm tarefa, para a linha "Projeto" do ESCOPO (mesmo formato da
 * folha de escolha da etapa): por nome, com quantas tarefas cada um tem.
 */
export function projetosDasTarefas(
	tarefas: readonly Pick<TarefaDaPagina, 'project_id' | 'projeto_titulo'>[]
): EtapaDoFiltro[] {
	const porId = new Map<number, EtapaDoFiltro>();
	for (const tarefa of tarefas) {
		const atual = porId.get(tarefa.project_id);
		if (atual) atual.total += 1;
		else porId.set(tarefa.project_id, { id: tarefa.project_id, rotulo: tarefa.projeto_titulo, total: 1 });
	}
	return [...porId.values()].sort((a, b) => a.rotulo.localeCompare(b.rotulo, 'pt-BR'));
}

/** Valor da linha "Projeto": "Todos" ou o nome do projeto escolhido. */
export function rotuloDoProjetoEscolhido(
	projetos: readonly EtapaDoFiltro[],
	projetoId: number | null
): string {
	if (projetoId === null) return 'Todos';
	return projetos.find((p) => p.id === projetoId)?.rotulo ?? 'Projeto escolhido';
}

/**
 * Valor da linha "Área" do ESCOPO: "Todas", a sigla da área (da árvore; antes
 * dela chegar, a sigla guardada no escopo do app) ou "Área escolhida".
 *
 * Exemplo: `rotuloDaAreaDoEscopo(12, [{ value: 12, sigla: 'SETD', … }], null)` → `'SETD'`
 */
export function rotuloDaAreaDoEscopo(
	area: number | null,
	opcoes: readonly Pick<OrgaoSelectOption, 'value' | 'sigla' | 'nome'>[],
	siglaGuardada: string | null
): string {
	if (area === null) return 'Todas';
	const opcao = opcoes.find((item) => item.value === area);
	return opcao?.sigla || opcao?.nome || siglaGuardada || 'Área escolhida';
}

/**
 * Endereço do detalhe mobile da tarefa (o mesmo do projeto: `?tarefa=`; a aba
 * Tarefas fica por baixo para o "voltar" de um link direto).
 *
 * Exemplo: `hrefDaTarefa('', 114, 538)` → `'/projetos/114?aba=tarefas&tarefa=538'`
 */
export function hrefDaTarefa(base: string, projetoId: number, tarefaId: number): string {
	return `${base}/projetos/${projetoId}?aba=tarefas&tarefa=${tarefaId}`;
}

/**
 * Filtros de quem chega por link: `?responsavel=` (o "Minhas tarefas N ›" do
 * Início manda o nome) liga "Minhas"; `?status=` marca a situação;
 * `?project=<id>` (o antigo `/projeto/<id>/tarefas`) escolhe o projeto do
 * ESCOPO. Sem nada disso, `null` (a página segue com os filtros lembrados).
 *
 * Exemplo: `filtrosDoLink(new URLSearchParams('responsavel=Jose'), 7)` → "Minhas" ligada.
 */
export function filtrosDoLink(busca: URLSearchParams, meuId: number | null): FiltrosDeTarefas | null {
	const responsavel = (busca.get('responsavel') ?? '').trim();
	const status = (busca.get('status') ?? '').trim();
	const projeto = (busca.get('project') ?? '').trim();
	const projetoValido = /^\d+$/.test(projeto) && Number(projeto) > 0;
	if (!responsavel && !status && !projetoValido) return null;
	const filtros = filtrosVazios();
	if (responsavel && meuId !== null) filtros.responsaveis = [meuId];
	if (status) filtros.situacoes = [normalizeStatus(status)];
	if (projetoValido) filtros.projeto = Number(projeto);
	return filtros;
}

/** Projeto da folha "Nova tarefa em…" (a página não tem projeto de antemão). */
export interface ProjetoDaNovaTarefa {
	id: number;
	titulo: string;
	sigla: string;
}

/**
 * Projetos da folha de escolha da Nova tarefa: os do hub (`project_options`,
 * os que a pessoa vê), sem o "Sem projeto", filtrados pela busca (nome ou
 * sigla, sem acento) e cortados em `limite` (o resto pede busca).
 *
 * Exemplo: `projetosParaNovaTarefa(opcoes, 'painel', 50)`
 *          → `{ projetos: [{ id: 3, titulo: 'Painel EEGD', sigla: 'SETD' }], escondidos: 0 }`
 */
export function projetosParaNovaTarefa(
	opcoes: readonly TaskProjectOption[],
	termo: string,
	limite: number
): { projetos: ProjetoDaNovaTarefa[]; escondidos: number } {
	const alvo = normalizeSearchText(termo.trim());
	const todos = opcoes
		.filter((opcao) => /^\d+$/.test(opcao.value))
		.map((opcao) => ({
			id: Number(opcao.value),
			titulo: opcao.label.trim() || 'Projeto sem nome',
			sigla: opcao.orgao_sigla ?? ''
		}))
		.filter(
			(p) =>
				!alvo ||
				normalizeSearchText(p.titulo).includes(alvo) ||
				normalizeSearchText(p.sigla).includes(alvo)
		);
	return { projetos: todos.slice(0, limite), escondidos: Math.max(0, todos.length - limite) };
}

/** Quem cria tarefa no projeto: quem edita, com o projeto fora de Finalizado (regra do detalhe). */
export function podeCriarTarefaNoProjeto(
	detalhe: Pick<ProjectDetailData, 'permissions' | 'project'>
): boolean {
	return (detalhe.permissions.can_edit ?? false) && detalhe.project.status !== 'Finalizado';
}

/**
 * Etapas que aceitam tarefa nova (sem reuniões e sem concluídas), como a Nova
 * tarefa do projeto, cada uma com o código do desktop ("114.3", contado sobre
 * TODAS as etapas do projeto).
 */
export function etapasParaNovaTarefa(
	projetoId: number,
	etapas: ProjectDetailData['etapas']
): EtapaDaNovaTarefa[] {
	const codigos = codigosDasEtapas(projetoId, etapas);
	return etapas
		.filter((etapa) => !etapa.is_google_meeting && !etapa.done)
		.map((etapa) => ({
			id: etapa.id,
			titulo: etapa.descricao?.trim() || 'Etapa sem nome',
			numero: codigos.get(etapa.id) ?? ''
		}));
}

/**
 * Tarefa pedida por link (`?focus_task=<id>`, das notificações e da busca):
 * id positivo ou `null`.
 *
 * Exemplo: `tarefaEmFocoDoLink(new URLSearchParams('focus_task=538'))` → `538`
 */
export function tarefaEmFocoDoLink(busca: URLSearchParams): number | null {
	const valor = (busca.get('focus_task') ?? '').trim();
	if (!/^\d+$/.test(valor)) return null;
	const id = Number(valor);
	return id > 0 ? id : null;
}

let filtrosGuardados: FiltrosDeTarefas | null = null;
let agrupamentoGuardado: AgrupamentoDaPagina = 'situacao';

/** Guarda os filtros da página até recarregar (sair e voltar mantém). */
export function lembrarFiltrosDaPagina(filtros: FiltrosDeTarefas): void {
	filtrosGuardados = copiarFiltros(filtros);
}

/** Filtros guardados nesta sessão; sem eles, os iniciais ("Minhas"). */
export function filtrosDaPaginaLembrados(meuId: number | null): FiltrosDeTarefas {
	return filtrosGuardados ? copiarFiltros(filtrosGuardados) : filtrosIniciaisDaPagina(meuId);
}

/** Guarda o agrupamento junto dos filtros: mesma vida (recarregar volta a "Por situação"). */
export function lembrarAgrupamentoDaPagina(agrupamento: AgrupamentoDaPagina): void {
	agrupamentoGuardado = agrupamento;
}

/** Agrupamento guardado nesta sessão; sem ele, por situação. */
export function agrupamentoDaPaginaLembrado(): AgrupamentoDaPagina {
	return agrupamentoGuardado;
}

/** Só para testes: esquece os filtros e o agrupamento guardados. */
export function esquecerFiltrosDaPagina(): void {
	filtrosGuardados = null;
	agrupamentoGuardado = 'situacao';
}
