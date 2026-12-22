/**
 * Regras PURAS da lista de Projetos no celular (`components/projetos-mobile/`).
 *
 * A tela conversa só com `GET /api/projetos` (`routes/api/projects.py` +
 * `routes/projects/list_filters.py`), que NÃO ordena (vem por id) e filtra:
 * `?atraso=atrasado|no_prazo` (só vigentes), `?prioridade=` (uma só), `?orgao=`
 * (área, com a subárvore) e `?q=` (busca). Os demais parâmetros do desktop
 * (`status`, `delivery_type`, `objetivo`, `colecao`…) não têm controle no
 * celular, mas um deep-link com eles continua valendo ("de fora") e aparece
 * na pílula "+N filtros" (`utils/projetosFiltrosDeFora.ts`).
 *
 * Exemplo:
 *   const url = lerFiltrosDaUrl(new URLSearchParams('atraso=atrasado'));
 *   consultaDaLista({ busca: '', folha: { situacao: url.situacao, prioridade: '', area: 61 }, deFora: url.deFora }, 1)
 *   // → { atraso: 'atrasado', orgao: 61, page: 1, per_page: 40 }
 */

import type { Project } from '$lib/types/entities';
import type { ProjectsListQuery } from '$lib/types/projects';
import type { OrgaoSelectOption } from '$lib/types/orgaoTreeSelect';
import { prioridadeLabel } from '$lib/utils/taskLabels';

/** `''` = Todos; os outros são os valores de `?atraso=` aceitos pela API. */
export type SituacaoDoFiltro = '' | 'atrasado' | 'no_prazo';

/** O que a folha "Filtros" escolhe. */
export interface FiltrosDaFolha {
	situacao: SituacaoDoFiltro;
	/** Valor da API (`urgente`, `alta`…); `''` = todas. */
	prioridade: string;
	/** Área (`?orgao=`, com a subárvore); `null` = todas as áreas. */
	area: number | null;
}

/**
 * Filtros do desktop sem controle no celular, mantidos quando chegam pela URL.
 * Contagem, rótulos e "Limpar": `utils/projetosFiltrosDeFora.ts`.
 */
export interface FiltrosDeFora {
	status?: string;
	apenas_orgao?: boolean;
	delivery_type?: string;
	objetivo?: string;
	colecao?: number;
	special_project?: string;
	abep_indicator?: string;
}

/** Tudo o que define a lista (menos a página). */
export interface ConsultaDosProjetos {
	busca: string;
	folha: FiltrosDaFolha;
	deFora: FiltrosDeFora;
}

export interface FiltrosDaUrl {
	busca: string;
	situacao: SituacaoDoFiltro;
	prioridade: string;
	/** `?orgao=` explícito na URL: vale por cima do escopo de área até o usuário trocar. */
	orgao: number | null;
	deFora: FiltrosDeFora;
}

/** Tamanho da página da API (o padrão de `GET /api/projetos`). */
export const PROJETOS_POR_PAGINA = 40;

export const ROTULOS_SITUACAO: Record<SituacaoDoFiltro, string> = {
	'': 'Todos',
	atrasado: 'Com atraso',
	no_prazo: 'No prazo'
};

/** Ordem do desenho (da mais grave para a mais leve). */
const ORDEM_DAS_PRIORIDADES = ['urgente', 'alta', 'media', 'baixa'];

/** Só os dois valores que a API conhece; qualquer outro vira "Todos". */
export function situacaoValida(valor: string | null | undefined): SituacaoDoFiltro {
	return valor === 'atrasado' || valor === 'no_prazo' ? valor : '';
}

function inteiroPositivo(valor: string | null): number | undefined {
	if (!valor || !/^\d+$/.test(valor)) return undefined;
	const numero = Number.parseInt(valor, 10);
	return numero > 0 ? numero : undefined;
}

/** Texto não vazio (aparado) ou `undefined`. */
function texto(valor: string | null): string | undefined {
	const limpo = valor?.trim();
	return limpo ? limpo : undefined;
}

function lerDeFora(params: URLSearchParams): FiltrosDeFora {
	const deFora: FiltrosDeFora = {};
	// `status` presente e vazio = "Todos os status" (vai explícito à API).
	if (params.has('status')) deFora.status = params.get('status') ?? '';
	if (params.get('apenas_orgao') === '1') deFora.apenas_orgao = true;
	const campos = ['delivery_type', 'objetivo', 'special_project', 'abep_indicator'] as const;
	for (const campo of campos) {
		const valor = texto(params.get(campo));
		if (valor) deFora[campo] = valor;
	}
	const colecao = inteiroPositivo(params.get('colecao'));
	if (colecao !== undefined) deFora.colecao = colecao;
	return deFora;
}

/** Lê a URL com os MESMOS nomes do desktop (`search`/`q`, `atraso`, `prioridade`, `orgao`…). */
export function lerFiltrosDaUrl(params: URLSearchParams): FiltrosDaUrl {
	return {
		busca: params.get('search') ?? params.get('q') ?? '',
		situacao: situacaoValida(params.get('atraso')),
		prioridade: texto(params.get('prioridade')) ?? '',
		orgao: inteiroPositivo(params.get('orgao')) ?? null,
		deFora: lerDeFora(params)
	};
}

/** Consulta de uma página da lista (ou de uma contagem, com `porPagina` 1). */
export function consultaDaLista(
	consulta: ConsultaDosProjetos,
	pagina: number,
	porPagina: number = PROJETOS_POR_PAGINA
): ProjectsListQuery {
	const { folha, deFora } = consulta;
	const query: ProjectsListQuery = { ...deFora, page: pagina, per_page: porPagina };
	if (folha.area === null) delete query.apenas_orgao;
	else query.orgao = folha.area;
	if (folha.situacao) query.atraso = folha.situacao;
	if (folha.prioridade) query.prioridade = folha.prioridade;
	const busca = consulta.busca.trim();
	if (busca) query.q = busca;
	return query;
}

/** Chave estável da lista (sem página): muda quando os resultados mudam. */
export function chaveDaConsulta(consulta: ConsultaDosProjetos): string {
	return JSON.stringify(consultaDaLista(consulta, 1));
}

/**
 * Querystring para a barra de endereço (deep-link, recarregar, voltar). A área
 * só vai quando veio pela URL (`orgaoDaUrl`): a escolhida no celular é o escopo
 * de área do app, guardado fora da URL.
 */
export function buscaDaUrl(consulta: ConsultaDosProjetos, orgaoDaUrl: number | null): string {
	const { folha, deFora } = consulta;
	const params = new URLSearchParams();
	const busca = consulta.busca.trim();
	if (busca) params.set('search', busca);
	if (orgaoDaUrl !== null) params.set('orgao', String(orgaoDaUrl));
	if (orgaoDaUrl !== null && deFora.apenas_orgao) params.set('apenas_orgao', '1');
	if (deFora.status !== undefined) params.set('status', deFora.status);
	if (folha.prioridade) params.set('prioridade', folha.prioridade);
	if (deFora.delivery_type) params.set('delivery_type', deFora.delivery_type);
	if (folha.situacao) params.set('atraso', folha.situacao);
	if (deFora.objetivo) params.set('objetivo', deFora.objetivo);
	if (deFora.colecao !== undefined) params.set('colecao', String(deFora.colecao));
	if (deFora.special_project) params.set('special_project', deFora.special_project);
	if (deFora.abep_indicator) params.set('abep_indicator', deFora.abep_indicator);
	const qs = params.toString();
	return qs ? `?${qs}` : '';
}

/** Número do selo do botão de ajustes: área, situação e prioridade escolhidas. */
export function contarFiltrosAtivos(folha: FiltrosDaFolha): number {
	return [folha.area !== null, folha.situacao !== '', folha.prioridade !== ''].filter(Boolean)
		.length;
}

/** "Limpar" tem o que limpar? */
export function folhaTemFiltro(folha: FiltrosDaFolha): boolean {
	return contarFiltrosAtivos(folha) > 0;
}

export function rotuloDaPilulaSituacao(situacao: SituacaoDoFiltro): string {
	return situacao ? ROTULOS_SITUACAO[situacao] : 'Situação';
}

export function rotuloDaPilulaPrioridade(prioridade: string): string {
	return prioridade ? (prioridadeLabel(prioridade) ?? prioridade) : 'Prioridade';
}

export interface OpcaoDePrioridade {
	valor: string;
	rotulo: string;
}

/**
 * Chips de prioridade na ordem do desenho, com os valores que a API devolve em
 * `options.priorities` (os distintos do banco). Sem a lista, os 4 canônicos.
 */
export function prioridadesDaFolha(daApi: readonly string[] | null | undefined): OpcaoDePrioridade[] {
	const valores = daApi && daApi.length > 0 ? [...daApi] : [...ORDEM_DAS_PRIORIDADES];
	const posicao = (valor: string): number => {
		const indice = ORDEM_DAS_PRIORIDADES.indexOf(valor.toLowerCase());
		return indice === -1 ? ORDEM_DAS_PRIORIDADES.length : indice;
	};
	return valores
		.sort((a, b) => posicao(a) - posicao(b))
		.map((valor) => ({ valor, rotulo: prioridadeLabel(valor.toLowerCase()) ?? valor }));
}

function numeroBr(n: number): string {
	return n.toLocaleString('pt-BR');
}

/** "1 projeto" / "777 projetos" / "1.542 projetos". */
export function textoDeProjetos(total: number): string {
	return `${numeroBr(total)} ${total === 1 ? 'projeto' : 'projetos'}`;
}

/** Rodapé da folha: "Mostrar 777 projetos"; sem a contagem ainda, "Mostrar projetos". */
export function textoDoBotaoMostrar(total: number | null): string {
	return total === null ? 'Mostrar projetos' : `Mostrar ${textoDeProjetos(total)}`;
}

/**
 * O que o cartão de projeto mobile (`projetos-mobile/ProjetoCartaoMobile`)
 * desenha. Um `Project` da lista serve inteiro; a linha da coleção vira este
 * formato em `utils/colecoesMobile.ts` (`projetoDoCartao`).
 */
export type ProjetoDoCartao = Pick<
	Project,
	| 'id'
	| 'titulo'
	| 'etapas_concluidas'
	| 'etapas_vencidas'
	| 'total_workflow_etapas'
	| 'orgao'
	| 'orgao_sigla'
> & { status: string };

/** Um pedaço da barra do cartão e a sua legenda ("4 com atraso"). */
export interface ParteDoCartao {
	faixa: 'atraso' | 'concluidas' | 'a_fazer';
	valor: number;
	rotulo: string;
}

/** Só projeto vigente tem prazo (a regra de `services/atraso.py`). */
const STATUS_COM_ATRASO = 'Vigente';

/**
 * As etapas do projeto na ordem da barra: com atraso, concluídas e a fazer
 * (faixa zerada não aparece; sem etapas, lista vazia).
 *
 * Exemplo:
 *   partesDoCartao({ status: 'Vigente', total_workflow_etapas: 22, etapas_concluidas: 18, etapas_vencidas: 4 })
 *   // → [{ faixa: 'atraso', valor: 4, … }, { faixa: 'concluidas', valor: 18, … }]
 */
export function partesDoCartao(
	projeto: Pick<ProjetoDoCartao, 'status' | 'total_workflow_etapas' | 'etapas_concluidas' | 'etapas_vencidas'>
): ParteDoCartao[] {
	const total = Math.max(0, projeto.total_workflow_etapas);
	const concluidas = Math.min(Math.max(0, projeto.etapas_concluidas), total);
	// `?? 0`: lista guardada antes de a API trazer o campo.
	const vencidas = projeto.status === STATUS_COM_ATRASO ? (projeto.etapas_vencidas ?? 0) : 0;
	const atraso = Math.min(Math.max(0, vencidas), total - concluidas);
	const partes: ParteDoCartao[] = [
		{ faixa: 'atraso', valor: atraso, rotulo: `${atraso} com atraso` },
		{
			faixa: 'concluidas',
			valor: concluidas,
			rotulo: `${concluidas} ${concluidas === 1 ? 'concluída' : 'concluídas'}`
		},
		{ faixa: 'a_fazer', valor: total - concluidas - atraso, rotulo: `${total - concluidas - atraso} a fazer` }
	];
	return partes.filter((parte) => parte.valor > 0);
}

/**
 * Linha cinza do cartão: a sigla da área responsável, como a coluna "Área
 * responsável" da tabela de Projetos do desktop (`orgao_sigla ?? orgao`); sem
 * a sigla, o órgão legado (texto livre). Vazio = o cartão não desenha a linha.
 *
 * Exemplo:
 *   siglaDaAreaDoCartao({ orgao: 'Prefeitura de Resende', orgao_sigla: 'GERII' }) // → 'GERII'
 */
export function siglaDaAreaDoCartao(projeto: Pick<Project, 'orgao' | 'orgao_sigla'>): string {
	return projeto.orgao_sigla?.trim() || projeto.orgao?.trim() || '';
}

/** Acrescenta a página nova sem repetir projeto (a lista pode mudar entre páginas). */
export function juntarProjetos(atuais: readonly Project[], novos: readonly Project[]): Project[] {
	const vistos = new Set(atuais.map((projeto) => projeto.id));
	return [...atuais, ...novos.filter((projeto) => !vistos.has(projeto.id))];
}

/**
 * Volta do detalhe com a lista guardada: a 1ª página nova substitui a antiga
 * no lugar (dados frescos sem perder o que já rolou). Se a ordem mudou
 * (projeto criado/apagado), devolve `null` e a lista recomeça da 1ª página.
 */
export function trocarPrimeiraPagina(
	atuais: readonly Project[],
	primeira: readonly Project[],
	soUmaPagina: boolean
): Project[] | null {
	if (soUmaPagina) return [...primeira];
	if (primeira.length === 0 || atuais.length < primeira.length) return null;
	const mesmaOrdem = primeira.every((projeto, i) => atuais[i].id === projeto.id);
	return mesmaOrdem ? [...primeira, ...atuais.slice(primeira.length)] : null;
}

/**
 * Sigla da área em vigor (guardada no escopo ou achada na árvore); `null` sem
 * área ou com uma área fora da árvore do usuário.
 */
export function siglaDaAreaEscolhida(
	area: number | null,
	siglaGuardada: string | null,
	opcoes: readonly OrgaoSelectOption[]
): string | null {
	if (area === null) return null;
	if (siglaGuardada) return siglaGuardada;
	const opcao = opcoes.find((item) => item.value === area);
	return opcao?.sigla ?? opcao?.nome ?? null;
}

/** Texto da pílula de área: a sigla (guardada ou achada na árvore) ou "Área". */
export function rotuloDaPilulaArea(
	area: number | null,
	siglaGuardada: string | null,
	opcoes: readonly OrgaoSelectOption[]
): string {
	return siglaDaAreaEscolhida(area, siglaGuardada, opcoes) ?? 'Área';
}
