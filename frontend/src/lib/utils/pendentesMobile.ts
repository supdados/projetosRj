/**
 * Regras PURAS da tela "Projetos pendentes" no celular
 * (`components/pendentes-mobile/`), sobre a MESMA carga do desktop
 * (`GET /api/projetos-pendentes`, `types/pendentes.ts`).
 *
 * O desktop agrupa por PROJETO (na ordem do backend: `pendentesOrdem`) e,
 * dentro de cada um, lista as etapas da janela ativa por urgência (atrasada →
 * em andamento → próximas); as demais ficam em "+ N etapas fora do escopo".
 * Aqui cada etapa vira uma linha mobile: código "114.3" (o mesmo da tabela do
 * desktop), ícone de situação, nome e o prazo — com o vocabulário das marcas do
 * desktop (`pendingStageMark`: "Termina em 5 dias", "Começa amanhã"); o atraso
 * vem como "Venceu há 12 dias", o texto do tooltip da marca "Atrasada".
 *
 * Exemplo:
 *   const projetos = projetosDaPagina(dados);
 *   projetos[0].visiveis[0].prazo; // { texto: 'Venceu há 108 dias', perigo: true }
 */

import type {
	EtapaBucket,
	PendingData,
	PendingEtapa,
	PendingFilters,
	PendingOrdem,
	PendingPeriodOption,
	PendingPeriodo,
	PendingProjectRow
} from '$lib/types/pendentes';
import { pendingStageMark } from '$lib/utils/pendingStageMark';
import { ORDEM_PADRAO_DE_PENDENTES } from '$lib/utils/pendentesOrdem';
import { dataCurta, diasEntre } from '$lib/utils/etapasMobile';
import { hojeIsoUtc, situacaoDaEtapa, type SituacaoEtapa } from '$lib/utils/situacaoMobile';

// --- Filtros ---------------------------------------------------------------

/** Filtros da tela; a área é o escopo de área do app (`stores/orgaoScope`). */
export interface FiltrosDePendentes {
	periodo: PendingPeriodo;
	/** Nome do responsável ('' = Todos os responsáveis). */
	responsavel: string;
	/** Valor da prioridade ('' = Todas as prioridades). */
	prioridade: string;
	area: number | null;
}

/** Janela padrão do desktop (`initialFilters.periodo`). */
export const PERIODO_PADRAO: PendingPeriodo = 'atrasados';

const PERIODOS: readonly PendingPeriodo[] = ['atrasados', '7dias', '14dias', '21dias'];

/** Filtros zerados (o "Limpar" do desktop): janela Atrasados, sem o resto. */
export function filtrosPadraoDePendentes(): FiltrosDePendentes {
	return { periodo: PERIODO_PADRAO, responsavel: '', prioridade: '', area: null };
}

/** Só os 4 valores que a API conhece; qualquer outro vira a janela padrão. */
export function periodoValido(valor: string | null | undefined): PendingPeriodo {
	return PERIODOS.find((periodo) => periodo === valor) ?? PERIODO_PADRAO;
}

/**
 * Corpo de `fetchPendentes` para os filtros, a busca, a página e a ordem. A
 * ordem vem à parte: não é filtro (fora do selo e do "Limpar").
 *
 * Exemplo: `consultaDePendentes({ periodo: '7dias', responsavel: '', prioridade: 'alta', area: 12 }, 'painel', 2, 'id')`
 *          → `{ periodo: '7dias', search: 'painel', responsavel: '', prioridade: 'alta', orgao: 12, ordenar: 'id', page: 2 }`
 */
export function consultaDePendentes(
	filtros: FiltrosDePendentes,
	busca: string,
	pagina: number,
	ordem: PendingOrdem
): PendingFilters {
	return {
		periodo: filtros.periodo,
		search: busca.trim(),
		responsavel: filtros.responsavel,
		prioridade: filtros.prioridade,
		orgao: filtros.area,
		ordenar: ordem,
		page: pagina
	};
}

/** Identidade da consulta (troca = recomeçar a lista da 1ª página). */
export function chaveDePendentes(
	filtros: FiltrosDePendentes,
	busca: string,
	ordem: PendingOrdem
): string {
	const { periodo, responsavel, prioridade, area } = filtros;
	return JSON.stringify([periodo, responsavel, prioridade, area, busca.trim(), ordem]);
}

/**
 * Selo do botão de ajustes: janela fora da padrão, responsável, prioridade e
 * área (a busca não conta, como em Projetos).
 */
export function contarFiltrosDePendentes(filtros: FiltrosDePendentes): number {
	return [
		filtros.periodo !== PERIODO_PADRAO,
		filtros.responsavel !== '',
		filtros.prioridade !== '',
		filtros.area !== null
	].filter(Boolean).length;
}

/** Filtros escolhidos na tela (sem a área, que é do app) + a busca digitada e a ordem. */
export interface EscolhasDePendentes {
	periodo: PendingPeriodo;
	responsavel: string;
	prioridade: string;
	busca: string;
	ordem: PendingOrdem;
}

// Memória das escolhas enquanto a página não recarrega: abrir uma etapa e
// voltar devolve a pessoa à mesma janela, aos mesmos filtros e à mesma ordem.
let escolhasLembradas: EscolhasDePendentes | null = null;

export function lembrarEscolhasDePendentes(escolhas: EscolhasDePendentes): void {
	escolhasLembradas = { ...escolhas };
}

/** As últimas escolhas da sessão; na 1ª visita, a janela padrão sem filtros. */
export function escolhasDePendentesLembradas(): EscolhasDePendentes {
	return escolhasLembradas
		? { ...escolhasLembradas }
		: {
				periodo: PERIODO_PADRAO,
				responsavel: '',
				prioridade: '',
				busca: '',
				ordem: ORDEM_PADRAO_DE_PENDENTES
			};
}

/**
 * As escolhas são as da 1ª visita (janela Atrasados, sem responsável,
 * prioridade nem busca)? Nesse caso a quantidade de projetos que a tela lista
 * (`summary_counts.total_projects`) é o `projetos_em_atraso` do painel: os
 * dois contam os vigentes com etapa vencida (`services/atraso.py`). A ordem não
 * entra: ela muda a sequência, não a quantidade.
 */
export function escolhasDePendentesSaoAsPadrao(escolhas: EscolhasDePendentes): boolean {
	return (
		escolhas.periodo === PERIODO_PADRAO &&
		escolhas.responsavel === '' &&
		escolhas.prioridade === '' &&
		escolhas.busca.trim() === ''
	);
}

/**
 * A consulta da 1ª página com que a tela abre para estas escolhas, na área do
 * app (a mesma chave do cache SWR que a `PendentesMobile` preenche).
 *
 * Exemplo: `consultaDasEscolhasDePendentes(escolhasDePendentesLembradas(), 12)`
 */
export function consultaDasEscolhasDePendentes(
	escolhas: EscolhasDePendentes,
	area: number | null
): PendingFilters {
	const { periodo, responsavel, prioridade, busca, ordem } = escolhas;
	return consultaDePendentes({ periodo, responsavel, prioridade, area }, busca, 1, ordem);
}

// --- Opções e textos do desktop -------------------------------------------

/** O que a tela usa das opções do payload (os rótulos vêm do backend). */
export interface OpcoesDePendentes {
	/** Linhas do select de período ("Projetos Atrasados", "Próximos 7 Dias"…). */
	periodos: PendingPeriodOption[];
	/** Rótulo curto da janela ("Atrasados", "Próximos 7 Dias"…). */
	janelas: Record<PendingPeriodo, string>;
	responsaveis: string[];
}

/**
 * Espelho de `PERIOD_OPTIONS`/`PERIOD_LABELS` do backend
 * (`routes/projects/views_pending.py`): pílula e folha aparecem com o texto
 * certo no 1º render, antes da resposta; quando ela chega, vale a do backend.
 */
export const OPCOES_PADRAO_DE_PENDENTES: OpcoesDePendentes = {
	periodos: [
		{ value: 'atrasados', label: 'Projetos Atrasados' },
		{ value: '7dias', label: 'Próximos 7 Dias' },
		{ value: '14dias', label: 'Próximos 14 Dias' },
		{ value: '21dias', label: 'Próximos 21 Dias' }
	],
	janelas: {
		atrasados: 'Atrasados',
		'7dias': 'Próximos 7 Dias',
		'14dias': 'Próximos 14 Dias',
		'21dias': 'Próximos 21 Dias'
	},
	responsaveis: []
};

/** Opções do payload, caindo nas padrão quando faltam (payload antigo/sem dado). */
export function opcoesDosPendentes(dados: PendingData | null): OpcoesDePendentes {
	if (!dados) return OPCOES_PADRAO_DE_PENDENTES;
	return {
		periodos: dados.period_options?.length ? dados.period_options : OPCOES_PADRAO_DE_PENDENTES.periodos,
		janelas: { ...OPCOES_PADRAO_DE_PENDENTES.janelas, ...(dados.period_label_map ?? {}) },
		responsaveis: dados.responsaveis_options ?? []
	};
}

/** Opção da folha de responsável ('' = "Todos os responsáveis", como no desktop). */
export interface OpcaoDeResponsavel {
	valor: string;
	rotulo: string;
}

export function opcoesDeResponsavel(nomes: readonly string[]): OpcaoDeResponsavel[] {
	return [
		{ valor: '', rotulo: 'Todos os responsáveis' },
		...nomes.map((nome) => ({ valor: nome, rotulo: nome }))
	];
}

function numeroBr(n: number): string {
	return n.toLocaleString('pt-BR');
}

/** O botão do desktop: "+ 3 etapas fora do escopo" / "+ 1 etapa fora do escopo". */
export function textoForaDoEscopo(quantidade: number): string {
	return `+ ${quantidade} ${quantidade === 1 ? 'etapa fora do escopo' : 'etapas fora do escopo'}`;
}

// --- Linhas da lista ---------------------------------------------------------

/** Prazo da linha; `perigo` pinta de vermelho (só o atraso, regra da régua). */
export interface PrazoDaEtapaPendente {
	texto: string;
	perigo: boolean;
}

/** Etapa pronta para a linha mobile. */
export interface EtapaPendenteMobile {
	id: number;
	projetoId: number;
	nome: string;
	/** "114.3": posição na lista completa do projeto (a do Detalhe). */
	codigo: string;
	situacao: SituacaoEtapa;
	prazo: PrazoDaEtapaPendente | null;
	/** Siglas responsáveis; '' sem ninguém. */
	responsavel: string;
}

/** Um grupo da lista: o projeto e as etapas da janela (e as de fora). */
export interface ProjetoPendenteMobile {
	id: number;
	titulo: string;
	/** Sigla da área responsável; '' sem área. */
	area: string;
	visiveis: EtapaPendenteMobile[];
	outras: EtapaPendenteMobile[];
}

/** "Venceu há 12 dias" (o tooltip da marca "Atrasada" do desktop); também no Resumo do projeto. */
export function textoDoVencimento(dias: number): string {
	const n = Math.max(1, dias);
	return `Venceu há ${numeroBr(n)} ${n === 1 ? 'dia' : 'dias'}`;
}

/** Etapa sem marca (fora das faixas): as datas, como na aba Etapas do projeto. */
function datasDaEtapa(
	etapa: Pick<PendingEtapa, 'data_inicio' | 'data_fim'>,
	hoje: string
): PrazoDaEtapaPendente | null {
	const { data_inicio: inicio, data_fim: fim } = etapa;
	if (inicio && fim) return { texto: `${dataCurta(inicio, hoje)} a ${dataCurta(fim, hoje)}`, perigo: false };
	if (fim) return { texto: `Até ${dataCurta(fim, hoje)}`, perigo: false };
	if (inicio) return { texto: `Início ${dataCurta(inicio, hoje)}`, perigo: false };
	return null;
}

/**
 * Prazo da etapa: atrasada = "Venceu há N dias" (vermelho); nas faixas, a marca
 * do desktop ("Termina em 5 dias", "Começa amanhã", "Sem data de fim"); fora
 * delas, as datas ("07/01 a 30/01"). Sem datas: `null`.
 *
 * Exemplo: `prazoDaEtapaPendente('atrasada', { data_inicio: null, data_fim: '2026-08-20' }, '2026-12-06')`
 *          → `{ texto: 'Venceu há 108 dias', perigo: true }`
 */
export function prazoDaEtapaPendente(
	bucket: EtapaBucket,
	etapa: Pick<PendingEtapa, 'data_inicio' | 'data_fim'>,
	hoje: string
): PrazoDaEtapaPendente | null {
	if (bucket === 'atrasada' && etapa.data_fim) {
		return { texto: textoDoVencimento(diasEntre(etapa.data_fim, hoje)), perigo: true };
	}
	const marca = pendingStageMark(bucket, etapa, hoje);
	if (marca) return { texto: marca.label, perigo: false };
	return datasDaEtapa(etapa, hoje);
}

/**
 * Código "<projeto>.<posição>" do desktop (`etapaDisplayNumber`); sem a posição
 * (backend antigo), o id da etapa, como lá.
 */
export function codigoDaEtapaPendente(
	projetoId: number,
	etapaId: number,
	posicoes: Readonly<Record<string, number>> | undefined
): string {
	const posicao = posicoes?.[String(etapaId)];
	return posicao ? `${projetoId}.${posicao}` : String(etapaId);
}

function etapaPendente(etapa: PendingEtapa, projetoId: number, dados: PendingData): EtapaPendenteMobile {
	const hoje = dados.data_referencia || hojeIsoUtc();
	const bucket = dados.etapa_bucket_map[String(etapa.id)] ?? 'futuro';
	return {
		id: etapa.id,
		projetoId,
		nome: etapa.descricao?.trim() || 'Etapa sem nome',
		codigo: codigoDaEtapaPendente(projetoId, etapa.id, dados.etapa_position_map),
		situacao: situacaoDaEtapa(etapa, hoje),
		prazo: prazoDaEtapaPendente(bucket, etapa, hoje),
		responsavel: etapa.responsavel?.trim() ?? ''
	};
}

function projetoPendente(linha: PendingProjectRow, dados: PendingData): ProjetoPendenteMobile {
	const { project } = linha;
	const etapa = (item: PendingEtapa): EtapaPendenteMobile => etapaPendente(item, project.id, dados);
	return {
		id: project.id,
		titulo: project.titulo?.trim() || 'Projeto sem nome',
		area: project.orgao_sigla?.trim() || project.orgao?.trim() || '',
		visiveis: linha.etapas_visiveis.map(etapa),
		outras: linha.etapas_outras.map(etapa)
	};
}

/** Os projetos de uma página da API, na ordem dela (a escolhida em "Ordenar por"). */
export function projetosDaPagina(dados: PendingData): ProjetoPendenteMobile[] {
	return dados.projetos.map((linha) => projetoPendente(linha, dados));
}

/** Acrescenta a página nova sem repetir projeto (a lista pode mudar entre páginas). */
export function juntarProjetosPendentes(
	atuais: readonly ProjetoPendenteMobile[],
	novos: readonly ProjetoPendenteMobile[]
): ProjetoPendenteMobile[] {
	const vistos = new Set(atuais.map((projeto) => projeto.id));
	return [...atuais, ...novos.filter((projeto) => !vistos.has(projeto.id))];
}

/**
 * Revalidação da mesma consulta (voltou de uma etapa): a 1ª página nova no
 * lugar da antiga, mantendo as páginas seguintes já carregadas.
 */
export function trocarPrimeiraPaginaDePendentes(
	atuais: readonly ProjetoPendenteMobile[],
	primeira: readonly ProjetoPendenteMobile[],
	porPagina: number
): ProjetoPendenteMobile[] {
	return juntarProjetosPendentes(primeira, atuais.slice(porPagina));
}

// --- "Outras etapas" abertas (mesma memória do desktop) --------------------

/** O pedaço do `localStorage` que a tela usa (injetável nos testes). */
export interface ArmazenamentoDeChaves {
	getItem(chave: string): string | null;
	setItem(chave: string, valor: string): void;
}

/** Mesma chave do desktop: abrir "fora do escopo" num vale no outro. */
export const CHAVE_DOS_PROJETOS_EXPANDIDOS = 'pendingExpandedProjects';

/** Ids dos projetos com as outras etapas abertas; armazenamento ruim = nenhum. */
export function lerProjetosExpandidos(armazenamento: ArmazenamentoDeChaves | null): Set<number> {
	try {
		const cru = armazenamento?.getItem(CHAVE_DOS_PROJETOS_EXPANDIDOS);
		const lista: unknown = cru ? JSON.parse(cru) : [];
		if (!Array.isArray(lista)) return new Set();
		return new Set(lista.map(Number).filter((id) => Number.isInteger(id) && id > 0));
	} catch {
		return new Set();
	}
}

/** Abre/fecha um projeto e grava (como texto, o formato do desktop). */
export function alternarProjetoExpandido(
	armazenamento: ArmazenamentoDeChaves | null,
	expandidos: ReadonlySet<number>,
	projetoId: number
): Set<number> {
	const proximos = new Set(expandidos);
	if (proximos.has(projetoId)) proximos.delete(projetoId);
	else proximos.add(projetoId);
	try {
		armazenamento?.setItem(CHAVE_DOS_PROJETOS_EXPANDIDOS, JSON.stringify([...proximos].map(String)));
	} catch {
		// Armazenamento cheio ou bloqueado (modo privado): vale só nesta visita.
	}
	return proximos;
}
