/**
 * Acesso tipado ao endpoint "Lista de Projetos" (GET /api/projetos).
 *
 * Devolve a `ProjectsListData` já desempacotada do envelope (`client.ts`),
 * respeitando o `orgao_scope` aplicado no servidor. Os query params
 * (`?status`/`?prioridade`/`?special_project`/`?abep_indicator`/`?q`/`?orgao`/
 * `?page`...) espelham os filtros da tela Jinja; `?q` é o alias JSON de
 * `?search`. Um filtro de órgão fora do escopo do usuário faz o backend
 * devolver `fail(422,'validation')`, que `client.ts` converte em
 * `ApiClientError`.
 *
 * Aceita um `AbortSignal` para cancelar a requisição anterior (busca textual
 * com debounce / troca rápida de filtros), evitando respostas fora de ordem.
 *
 * Exemplo:
 *   const data = await fetchProjects({ status: 'Vigente', q: 'painel' });
 */

import { get, post, del, postForm, redirectToLogin, ApiClientError } from './client';
import { createSwrCache } from './swrCache';
import type { ProjectsListData, ProjectsListQuery } from '$lib/types/projects';
import type { AnaliseImportacao, ImportModo, ImportProjectsResultV2 } from '$lib/types/importExport';
import type { ApiResult } from '$lib/types/api';

// Ultimo payload bom por chave de filtros (querystring de `buildQuery`). SWR:
// a tela reabre com o dado antigo e revalida em silencio (ver dashboard.ts).
const projectsCache = createSwrCache<ProjectsListData>();

/** Ultima lista carregada para os filtros, ou null (sincrono, 1o render). */
export function peekProjects(query: ProjectsListQuery = {}): ProjectsListData | null {
	return projectsCache.peek(buildQuery(query));
}

/** O projeto em alguma lista já carregada, ou null (síncrono; pode estar desatualizado). */
export function peekProjetoListado(projectId: number): Project | null {
	for (const lista of projectsCache.valores()) {
		const achado = lista.projetos.find((projeto) => projeto.id === projectId);
		if (achado) return achado;
	}
	return null;
}

/**
 * Analisa um CSV (Admin) sem persistir nada: devolve delimitador, total de
 * linhas, as colunas com o campo sugerido pelo matching do backend e o catálogo
 * de campos importáveis — ambos restritos ao `modo` (`simples`/`com_etapas`).
 * Envia `multipart/form-data` com o arquivo em `arquivo` e o `modo`.
 *
 * Exemplo:
 *   const fd = new FormData();
 *   fd.append('arquivo', file);
 *   const analise = await analisarImportacaoCsv(fd, 'simples');
 */
export function analisarImportacaoCsv(
	formData: FormData,
	modo: ImportModo = 'simples',
	signal?: AbortSignal
): Promise<AnaliseImportacao> {
	formData.append('modo', modo);
	return postForm<AnaliseImportacao>('/api/projetos/importar-csv/analise', formData, signal);
}

/**
 * Importa projetos em lote de um CSV (Admin). Envia `multipart/form-data` com o
 * arquivo em `arquivo`, os atributos comuns (`orgao_id`, `status`,
 * `special_project`, `delivery_type`) e, opcionalmente, `mapeamento` — JSON
 * `{"<índice da coluna>": "<campo>"}` das colunas não ignoradas — obrigatório
 * no `modo` com etapas (1 linha = 1 etapa agrupada por `ref_projeto`). Sem
 * `mapeamento` no modo simples o backend segue o caminho legado (cabeçalhos
 * `titulo`/`descricao`).
 */
export async function importProjectsCsv(
	formData: FormData,
	modo: ImportModo = 'simples'
): Promise<ImportProjectsResultV2> {
	formData.append('modo', modo);
	const result = await postForm<ImportProjectsResultV2>('/api/projetos/importar-csv', formData);
	projectsCache.invalidate();
	return result;
}

/** Arquivo devolvido por `GET /api/projetos/exportar`. */
export interface ExportProjectsFile {
	blob: Blob;
	filename: string;
}

/** Nome usado quando o `Content-Disposition` não traz um `filename`. */
const EXPORT_FALLBACK_FILENAME = 'projetos.csv';

/** Lê o `filename="..."` do `Content-Disposition`. */
function parseExportFilename(contentDisposition: string | null): string {
	const match = contentDisposition?.match(/filename="(.+)"/);
	return match ? match[1] : EXPORT_FALLBACK_FILENAME;
}

/** Traduz a resposta de falha do export no `ApiClientError` do envelope. */
async function readExportError(res: Response): Promise<ApiClientError> {
	const fallback = `Não foi possível gerar o arquivo (HTTP ${res.status}).`;
	let erro = new ApiClientError('server', fallback, res.status);
	try {
		const body = JSON.parse(await res.text()) as ApiResult<unknown>;
		if (!body.ok) erro = new ApiClientError(body.error.code, body.error.message, res.status);
	} catch {
		// corpo não-JSON (proxy/500 em HTML) — usa a mensagem de fallback
	}
	if (res.status === 401 || erro.code === 'unauthenticated') {
		redirectToLogin();
		return new ApiClientError('unauthenticated', erro.message, res.status);
	}
	return erro;
}

/**
 * Baixa o CSV de projetos (`GET /api/projetos/exportar`) como blob, com o nome
 * de arquivo vindo do `Content-Disposition`. Fora do pipeline de envelope de
 * `client.ts` porque a resposta de sucesso é `text/csv`, não JSON; em falha o
 * envelope `{ok:false}` vira `ApiClientError`, como no resto da API.
 *
 * Exemplo:
 *   const { blob, filename } = await exportarProjetosCsv(
 *     new URLSearchParams({ status: 'Vigente', colunas: 'id,titulo' })
 *   );
 */
export async function exportarProjetosCsv(params: URLSearchParams): Promise<ExportProjectsFile> {
	const qs = params.toString();
	const res = await fetch(`/api/projetos/exportar${qs ? `?${qs}` : ''}`, {
		method: 'GET',
		credentials: 'include',
		headers: { Accept: 'text/csv, application/json' }
	});
	if (!res.ok) throw await readExportError(res);
	return {
		blob: await res.blob(),
		filename: parseExportFilename(res.headers.get('Content-Disposition'))
	};
}
import type { Project } from '$lib/types/entities';

/** Descarta TODAS as chaves do cache de listagem (escritas fora deste módulo). */
export function invalidateProjects(): void {
	projectsCache.invalidate();
}

/** Monta a querystring a partir dos filtros, omitindo valores vazios/nulos. */
function buildQuery(query: ProjectsListQuery): string {
	const params = new URLSearchParams();
	// `status: ''` = "Todos os status": vai EXPLÍCITO, senão o backend defaulta "Vigente".
	if (query.status !== undefined && query.status !== null) {
		params.set('status', query.status);
	}
	if (query.prioridade) params.set('prioridade', query.prioridade);
	if (query.atraso) params.set('atraso', query.atraso);
	if (query.special_project) params.set('special_project', query.special_project);
	if (query.delivery_type) params.set('delivery_type', query.delivery_type);
	if (query.abep_indicator) params.set('abep_indicator', query.abep_indicator);
	if (query.objetivo) params.set('objetivo', query.objetivo);
	if (query.q) params.set('q', query.q);
	if (query.orgao !== undefined && query.orgao !== null) {
		params.set('orgao', String(query.orgao));
		if (query.apenas_orgao) params.set('apenas_orgao', '1');
	}
	if (query.colecao !== undefined && query.colecao !== null) {
		params.set('colecao', String(query.colecao));
	}
	if (query.excluir_colecao !== undefined && query.excluir_colecao !== null) {
		params.set('excluir_colecao', String(query.excluir_colecao));
	}
	if (query.visibilidade) params.set('visibilidade', query.visibilidade);
	if (query.per_page) params.set('per_page', String(query.per_page));
	if (query.page && query.page > 1) params.set('page', String(query.page));
	const qs = params.toString();
	return qs ? `?${qs}` : '';
}

/**
 * Busca a "Lista de Projetos" do usuário autenticado, respeitando o escopo de
 * órgão server-side. Sem `status` explícito o backend assume "Vigente"; use
 * `status: ''` para trazer todos os status.
 */
export async function fetchProjects(
	query: ProjectsListQuery = {},
	signal?: AbortSignal
): Promise<ProjectsListData> {
	const qs = buildQuery(query);
	const data = await get<ProjectsListData>(`/api/projetos${qs}`, signal);
	projectsCache.store(qs, data);
	return data;
}

/** Etapa do Quick Create (espelha `etapa_descricao[]`/`etapa_duration[]`). */
export interface CreateProjectStage {
	descricao: string;
	duration: number;
}

/**
 * Payload de criação de projeto (Quick Create). Espelha o form
 * `templates/projects/add_form.html` e o contrato `POST /api/projetos`
 * (routes/api/projects_write.py). Apenas `titulo` e `orgao_id` são
 * obrigatórios; os demais campos são opcionais.
 */
export interface CreateProjectInput {
	titulo: string;
	orgao_id: string | number;
	orgao?: string;
	prioridade?: string;
	objetivo?: string | number | null;
	resultado?: string | number | null;
	indicadores?: (string | number)[];
	observacao?: string;
	special_project?: string;
	sei_processes?: string[];
	short_description?: string;
	delivery_type?: string;
	abep_indicator?: string;
	github_link?: string;
	documentation_link?: string;
	product_link?: string;
	custom_links?: { label: string; url: string }[];
	etapas?: CreateProjectStage[];
	start_date?: string; // YYYY-MM-DD
	template_id?: number | null;
}

/** Sucesso de `POST /api/projetos` (já desempacotado do envelope). */
export interface CreateProjectResult {
	id: number;
	redirect_to: string;
	message: string;
	project: Project;
}

/**
 * Cria um projeto (Quick Create) via `POST /api/projetos`, reusando o pipeline
 * de envelope/CSRF de `client.ts`. Em falha de validação/permissão o backend
 * devolve `{ok:false}` e `client.ts` lança `ApiClientError` (422 validation,
 * 403 forbidden, 500 server) — o chamador exibe a mensagem como flash. Aqui não
 * há 404 de autorização: o projeto ainda não existe, e órgão destino fora do
 * rank editor é 403 (o usuário enxerga o órgão, só não pode criar nele).
 *
 * Exemplo:
 *   const { redirect_to, message } = await createProject({
 *     titulo: 'Painel X', orgao_id: 12
 *   });
 */
export async function createProject(input: CreateProjectInput): Promise<CreateProjectResult> {
	const result = await post<CreateProjectResult>('/api/projetos', input);
	projectsCache.invalidate();
	return result;
}

/** Sucesso de `DELETE /api/projetos/<id>` (já desempacotado do envelope). */
export interface DeleteProjectResult {
	deleted: boolean;
	id: number;
}

/**
 * Exclui um projeto DE VERDADE via `DELETE /api/projetos/<id>`: exige rank
 * gestor e apaga em cascata. Contrato S5 — **404** quando o projeto não existe
 * OU o usuário não tem acesso (mesmo corpo nos dois casos: "não existe ou você
 * não tem acesso"); **403** quando ele vê o projeto mas é leitor/editor. Em
 * falha o backend devolve `{ok:false}` e `client.ts` lança `ApiClientError` — o
 * chamador deve manter a linha na UI e exibir a mensagem como flash.
 *
 * Exemplo:
 *   await deleteProject(42); // remove a linha só após sucesso
 */
export async function deleteProject(projectId: number): Promise<DeleteProjectResult> {
	const result = await del<DeleteProjectResult>(`/api/projetos/${projectId}`);
	// Excluir desloca itens entre paginas: invalida TODAS as chaves, senao a
	// pagina vizinha volta do cache com o item ja apagado.
	projectsCache.invalidate();
	return result;
}

/** Objetivo EEGD (catálogo `GET /api/catalogos/objetivos`). */
export interface ObjetivoCatalogo {
	id: number;
	descricao: string;
}

/**
 * Catálogo de objetivos EEGD para o select inicial do modal de criação
 * (`GET /api/catalogos/objetivos`, envelope).
 */
export function fetchObjetivosCatalogo(signal?: AbortSignal): Promise<ObjetivoCatalogo[]> {
	return get<ObjetivoCatalogo[]>('/api/catalogos/objetivos', signal);
}

/** O catálogo EEGD inteiro, com resultados e indicadores, num pedido só. */
export type CatalogoDaEegd = (ObjetivoCatalogo & {
	resultados: (ResultadoCatalogo & { indicadores: IndicadorCatalogo[] })[];
})[];

export function fetchCatalogoDaEegd(): Promise<CatalogoDaEegd> {
	return get<CatalogoDaEegd>('/api/catalogos/objetivos?completo=1');
}

/** Resultado EEGD (legado `GET /api/resultados/<id>`). */
export interface ResultadoCatalogo {
	id: number;
	descricao: string;
}

/** Indicador EEGD (legado `GET /api/indicadores/<id>`). */
export interface IndicadorCatalogo {
	id: number;
	descricao: string;
}

/** Etapa de um modelo (legado `GET /api/templates/<id>`). */
export interface TemplateStage {
	name: string;
	order: number;
	duration: number;
}

/** Modelo de etapas (legado `GET /api/templates`). */
export interface TemplateOption {
	id: number;
	name: string;
	stage_count: number;
	total_duration_days: number;
}

/**
 * Lê uma resposta JSON CRUA (sem envelope) das rotas legadas de catálogo.
 *
 * As rotas `/api/resultados/<id>`, `/api/indicadores/<id>`, `/api/templates`
 * e `/api/templates/<id>` (routes/api/legacy.py) devolvem um ARRAY puro, NÃO o
 * envelope `{ok,data}` — por isso não podem passar pelo `get<T>` de `client.ts`.
 * Mantemos `credentials:'include'` para o cookie de sessão; sem corpo => `[]`.
 */
async function fetchLegacyArray<T>(path: string, signal?: AbortSignal): Promise<T[]> {
	try {
		return await fetchLegacyArrayStrict<T>(path, signal);
	} catch (err) {
		if (err instanceof LegacyHttpError) return [];
		throw err;
	}
}

/** HTTP não-2xx numa rota legada de catálogo (distingue erro de lista vazia). */
class LegacyHttpError extends Error {
	constructor(
		readonly status: number,
		path: string
	) {
		super(`GET ${path} respondeu HTTP ${status}; esperado 200 com array JSON.`);
		this.name = 'LegacyHttpError';
	}
}

/**
 * Igual a `fetchLegacyArray`, mas LANÇA em HTTP não-2xx — quem precisa
 * diferenciar "vazio" de "falhou" (cascata EEGD do CriarProjetoModal) usa esta.
 */
async function fetchLegacyArrayStrict<T>(path: string, signal?: AbortSignal): Promise<T[]> {
	const res = await fetch(path, {
		method: 'GET',
		credentials: 'include',
		headers: { Accept: 'application/json' },
		signal
	});
	if (!res.ok) throw new LegacyHttpError(res.status, path);
	const text = await res.text();
	if (!text) return [];
	const parsed = JSON.parse(text) as unknown;
	return Array.isArray(parsed) ? (parsed as T[]) : [];
}

/** Resultados de um objetivo EEGD; lança em falha (ver `fetchLegacyArrayStrict`). */
export function fetchResultadosStrict(
	objetivoId: number | string,
	signal?: AbortSignal
): Promise<ResultadoCatalogo[]> {
	return fetchLegacyArrayStrict<ResultadoCatalogo>(`/api/resultados/${objetivoId}`, signal);
}

/** Indicadores de um resultado EEGD; lança em falha. */
export function fetchIndicadoresStrict(
	resultadoId: number | string,
	signal?: AbortSignal
): Promise<IndicadorCatalogo[]> {
	return fetchLegacyArrayStrict<IndicadorCatalogo>(`/api/indicadores/${resultadoId}`, signal);
}

/** Resultados de um objetivo EEGD (cascata objetivo→resultado). */
export function fetchResultados(
	objetivoId: number | string,
	signal?: AbortSignal
): Promise<ResultadoCatalogo[]> {
	return fetchLegacyArray<ResultadoCatalogo>(`/api/resultados/${objetivoId}`, signal);
}

/** Indicadores de um resultado EEGD (cascata resultado→indicadores). */
export function fetchIndicadores(
	resultadoId: number | string,
	signal?: AbortSignal
): Promise<IndicadorCatalogo[]> {
	return fetchLegacyArray<IndicadorCatalogo>(`/api/indicadores/${resultadoId}`, signal);
}

/** Lista de modelos de etapas disponíveis para importar. */
export function fetchTemplates(signal?: AbortSignal): Promise<TemplateOption[]> {
	return fetchLegacyArray<TemplateOption>('/api/templates', signal);
}

/** Etapas de um modelo (para o preview read-only de importação). */
export function fetchTemplateStages(
	templateId: number | string,
	signal?: AbortSignal
): Promise<TemplateStage[]> {
	return fetchLegacyArray<TemplateStage>(`/api/templates/${templateId}`, signal);
}
