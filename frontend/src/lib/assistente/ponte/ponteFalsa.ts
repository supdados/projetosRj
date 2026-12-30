/** Só para os testes: um servidor de mentira com as regras de `routes/api/etapas.py` que a tradução precisa respeitar. */
import { ApiClientError } from '$lib/api/client';
import type { DocumentoDoProjeto } from '$lib/documentos/tipos';
import type { EtapaDetail, ProjectDetail, ProjectDetailData } from '$lib/types/projectDetail';
import { esvaziar, idReal } from '../portas/loja';
import { porListas } from '../portas/dados';
import { porPonte } from './atual';
import { situacaoDe } from './codigos';
import { mudarInicio, proximoUtil } from './diasUteis';
import { montarEspelho } from './espelho';
import { Gente, OUTRAS_AREAS } from './gente';
import { FilaDeGravacao, porFila } from './gravar';
import { TarefasDoProjeto } from './tarefas';
import type { AreaDoProjeto, CartaoDeTarefa, GravacoesDoProjeto, ObjetivoDaEegd, PessoaDoProjeto, PonteDoProjeto } from './tipos';
import { motivoParaNaoVoltar } from './volta';

export const PESSOAS_FALSAS: PessoaDoProjeto[] = [
	{ id: 1, name: 'Ana Souza', subtitle: 'SUBDGD' },
	{ id: 2, name: 'Bruno Lima', subtitle: 'SUPIM' },
	{ id: 3, name: 'Ana Souza', subtitle: 'SUPIM' }
];
export const AREAS_FALSAS: AreaDoProjeto[] = [
	{ id: 10, sigla: 'SUBDGD', nome: 'Governo Digital', pai_id: null },
	{ id: 11, sigla: 'SUPIM', nome: 'Imagem', pai_id: 10 },
	{ id: 12, sigla: 'ASSCOM', nome: 'Comunicação', pai_id: 10 },
	{ id: 13, sigla: 'ASSCOM', nome: 'Comunicação', pai_id: 11 },
	{ id: null, sigla: OUTRAS_AREAS, nome: 'Área não cadastrada', pai_id: null }
];
export const EEGD_FALSA: ObjetivoDaEegd[] = [
	{ id: 1, nome: '1- Governança', resultados: [{ id: 5, nome: 'Qualificada', indicadores: [{ id: 7, nome: 'Órgãos' }, { id: 8, nome: 'Cidades' }] }] }
];

export function etapaFalsa(id: number, campos: Partial<EtapaDetail> = {}): EtapaDetail {
	return {
		id, descricao: `Etapa ${id}`, data_inicio: '2027-01-04', data_fim: '2027-01-08', responsavel: 'SUPIM',
		responsaveis: [{ area_id: 11, label: 'SUPIM' }], ordem: 0, iniciada: false, done: false, comentarios: null,
		project_id: 1200, entry_type: null, is_google_meeting: false, task_count: { total: 0, done: 0 }, ...campos
	};
}
export function tarefaFalsa(id: number, etapa_id: number, campos: Partial<CartaoDeTarefa> = {}): CartaoDeTarefa {
	return {
		id, etapa_id, descricao: `Tarefa ${id}`, status: 'nao_iniciada', responsavel: null, assignees: [], prioridade: null,
		tipo_pedido: null, is_archived: false, ordem: id, permissions: { can_finalize: true }, ...campos
	};
}
const projetoFalso = (): ProjectDetail =>
	({
		id: 1200, titulo: 'Portal', short_description: 'Um lugar só', status: 'Vigente', prioridade: 'media',
		delivery_type: 'Sistema', special_project: null, orgao: 'Órgão', orgao_id: 10, orgao_sigla: 'SUBDGD',
		abep_indicator: null, sei_process: null, sei_processes: ['SEI-430001/000120/2026'],
		github_link: 'https://git.example.com/a', documentation_link: null, product_link: null,
		custom_links: [{ label: 'Painel', url: 'https://bi.example.com' }],
		objetivo_id: null, resultado_esperado_id: null, indicadores_ids: [], objetivo_descricao: null,
		resultado_esperado_descricao: null, indicadores_descricoes: [], observacao: null, observacao_doc: null, observacao_versao: 0
	}) as unknown as ProjectDetail;

const recusa = (mensagem: string, status = 422): ApiClientError => new ApiClientError('validation', mensagem, status);

export class PonteFalsa {
	/** Cada chamada, na ordem: `['campoDaEtapa', 12, 'data_inicio', '2027-01-11']`. */
	readonly chamadas: unknown[][] = [];
	readonly tarefas = new TarefasDoProjeto();
	readonly gente = new Gente(PESSOAS_FALSAS, AREAS_FALSAS);
	readonly fila: FilaDeGravacao;
	readonly ponte: PonteDoProjeto;
	dados: ProjectDetailData;
	naTela = true;
	releituras = 0;
	/** `recusar('excluirTarefa', 'Somente o autor…')`: a próxima chamada desta função falha. */
	readonly #recusas = new Map<string, string>();
	/** Roda antes da função pedida responder: o que outra pessoa faz no meio da fila. */
	antesDe: Partial<Record<keyof GravacoesDoProjeto, () => void>> = {};
	#proximo = 5000;

	constructor(etapas: EtapaDetail[] = [etapaFalsa(11), etapaFalsa(12), etapaFalsa(13)], tarefas: CartaoDeTarefa[] = []) {
		this.dados = {
			project: projetoFalso(), etapas, tarefas_para_mencao: [], documentos: [],
			derived: { data_inicio_projeto: null, data_fim_projeto: null, total_workflow_etapas: etapas.length, todas_etapas_concluidas: false },
			options: {
				status: [], prioridade: [], special_project: ['ABEP', 'TCE'], delivery_type: ['Sistema', 'Painel'], abep_indicator: [],
				orgaos: [{ id: 10, sigla: 'SUBDGD', nome: '', pai_id: null }, { id: 11, sigla: 'SUPIM', nome: '', pai_id: 10 }]
			},
			permissions: { can_edit: true, can_manage: true, can_manage_members: true }
		};
		this.tarefas.receberTodas(tarefas);
		this.ponte = this.#criarPonte();
		this.fila = new FilaDeGravacao({
			contexto: () => ({
				ponte: this.ponte, gente: this.gente, eegd: EEGD_FALSA, detalhe: () => this.dados,
				tarefa: (ref) => this.tarefas.card(Number(idReal(ref).slice(1)))
			}),
			montar: () =>
				this.naTela
					? montarEspelho({ detalhe: this.dados, tarefas: this.tarefas.lista ?? [], gente: this.gente, observacao: this.dados.project.observacao_doc ?? null })
					: null,
			aoEsvaziar: () => this.ponte.reler(),
			porQueNaoVolta: (m, todas, criadoAqui) => motivoParaNaoVoltar(m, todas, { ponte: this.ponte, gente: () => this.gente, criadoAqui })
		});
	}

	ligar(): this {
		esvaziar();
		porPonte(this.ponte);
		porListas({
			pessoas: this.gente.pessoas, areas: this.gente.areas, especiais: this.dados.options.special_project,
			tiposDeEntrega: this.dados.options.delivery_type,
			eegd: EEGD_FALSA.map(({ nome, resultados }) => ({ nome, resultados: resultados.map((r) => ({ nome: r.nome, indicadores: r.indicadores.map((i) => i.nome) })) }))
		});
		this.fila.ligar();
		porFila(this.fila);
		return this;
	}
	/** Como a página ao trocar de projeto. */
	sair(): void {
		this.naTela = false;
		this.fila.soltar();
		porFila(null);
		porPonte(null);
		esvaziar();
	}
	recusar(funcao: keyof GravacoesDoProjeto, motivo: string): void {
		this.#recusas.set(funcao, motivo);
	}
	etapa(id: number): EtapaDetail {
		const e = this.dados.etapas.find((x) => x.id === id);
		if (!e) throw recusa('Etapa não encontrada.', 404);
		return e;
	}
	/** Mudança feita por fora do assistente: um clique, ou outra pessoa. */
	mudarEtapa(id: number, campos: Partial<EtapaDetail>): void {
		this.dados = { ...this.dados, etapas: this.dados.etapas.map((e) => (e.id === id ? { ...e, ...campos } : e)) };
	}
	mudarProjeto(campos: Partial<ProjectDetail>): void {
		this.dados = { ...this.dados, project: { ...this.dados.project, ...campos } };
	}
	nomesDasChamadas(): unknown[] {
		return this.chamadas.map(([nome]) => nome);
	}

	#editavel(id: number): EtapaDetail {
		if (this.dados.project.status === 'Finalizado') throw recusa('Projeto finalizado: reabra o projeto para alterar suas etapas.');
		const e = this.etapa(id);
		if (e.done) throw recusa('Etapa concluída não pode ser modificada.');
		return e;
	}
	#mudarTarefa(id: number, campos: Partial<CartaoDeTarefa>): void {
		const card = this.tarefas.card(id);
		if (!card) throw recusa('Tarefa não encontrada.', 404);
		this.tarefas.por({ ...card, ...campos });
	}

	/** Anota a chamada, demora uma volta como a rede e só então responde. */
	#rota<A extends unknown[], R>(nome: keyof GravacoesDoProjeto, fazer: (...a: A) => R): (...a: A) => Promise<R> {
		return async (...a) => {
			this.chamadas.push([nome, ...a]);
			await new Promise((ok) => setTimeout(ok, 1));
			this.antesDe[nome]?.();
			delete this.antesDe[nome];
			const motivo = this.#recusas.get(nome);
			this.#recusas.delete(nome);
			if (motivo) throw recusa(motivo);
			return fazer(...a);
		};
	}

	#gravacoes(): GravacoesDoProjeto {
		const semData = <T extends { iniciada: boolean; done: boolean }>(e: T): T => e;
		return {
			projeto: this.#rota('projeto', (campos) => this.mudarProjeto(this.#comNomes(campos as Partial<ProjectDetail>))),
			concluir: this.#rota('concluir', () => {
				if (!this.dados.etapas.every((e) => e.done)) throw recusa('Todas as etapas devem estar iniciadas e concluídas.');
				this.mudarProjeto({ status: 'Finalizado' });
			}),
			observacao: this.#rota('observacao', (doc) => this.mudarProjeto({ observacao_doc: doc })),
			criarEtapa: this.#rota('criarEtapa', (e) => {
				const id = this.#proximo++;
				const nova = etapaFalsa(id, semData({ ...e, comentarios: e.comentarios ?? null, iniciada: !!e.iniciada, done: !!e.done }) as Partial<EtapaDetail>);
				this.dados = { ...this.dados, etapas: [...this.dados.etapas, nova] };
				return id;
			}),
			campoDaEtapa: this.#rota('campoDaEtapa', (id, campo, valor) => {
				const e = this.#editavel(id);
				const de = { inicio: e.data_inicio, fim: e.data_fim };
				const para = campo === 'data_inicio' ? mudarInicio(de, valor) : { ...de, fim: campo === 'data_fim' && valor ? proximoUtil(valor) : de.fim };
				if (campo === 'descricao') return this.mudarEtapa(id, { descricao: valor });
				if (para.inicio && para.fim && para.fim < para.inicio) throw recusa('A data de fim não pode ser anterior à data de início.');
				this.mudarEtapa(id, { data_inicio: para.inicio, data_fim: campo === 'data_fim' && !valor ? null : para.fim });
			}),
			datasExatas: this.#rota('datasExatas', (id, datas) => this.mudarEtapa(id, datas)),
			comentarioDaEtapa: this.#rota('comentarioDaEtapa', (id, texto) => {
				this.#editavel(id);
				this.mudarEtapa(id, { comentarios: texto || null });
			}),
			areasDaEtapa: this.#rota('areasDaEtapa', (id, areas) => {
				this.#editavel(id);
				if (!areas.length) throw recusa('Pelo menos uma área responsável é obrigatória.');
				this.mudarEtapa(id, { responsaveis: areas.map((a) => ({ ...a, label: AREAS_FALSAS.find((x) => x.id === a.area_id)!.sigla })) });
			}),
			situacaoDaEtapa: this.#rota('situacaoDaEtapa', (id, s) => {
				const abertas = (this.tarefas.lista ?? []).filter((t) => t.etapa_id === id && t.status !== 'finalizada');
				if (s === 'Concluída' && abertas.length) throw recusa(`Finalize as ${abertas.length} tarefa(s) pendente(s) desta etapa antes de concluí-la.`);
				this.mudarEtapa(id, { iniciada: s !== 'Não iniciada', done: s === 'Concluída' });
			}),
			ordemDasEtapas: this.#rota('ordemDasEtapas', (ids) => {
				this.dados = { ...this.dados, etapas: ids.map((id) => this.etapa(id)) };
			}),
			excluirEtapa: this.#rota('excluirEtapa', (id) => {
				this.dados = { ...this.dados, etapas: this.dados.etapas.filter((e) => e.id !== id) };
				(this.tarefas.lista ?? []).filter((t) => t.etapa_id === id).forEach((t) => this.tarefas.por({ ...t, etapa_id: null }));
			}),
			criarTarefa: this.#rota('criarTarefa', (t) => {
				const etapa = Number(t.etapa_id);
				if (this.etapa(etapa).done) throw recusa('Etapa concluída não aceita novas tarefas.');
				const id = this.#proximo++;
				this.tarefas.por(tarefaFalsa(id, etapa, { descricao: t.descricao, status: t.status, prioridade: t.prioridade ?? null, tipo_pedido: t.tipo_pedido ?? null, assignees: this.#cards(t.assignee_ids ?? []) }));
				return id;
			}),
			camposDaTarefa: this.#rota('camposDaTarefa', (id, campos) => this.#mudarTarefa(id, campos as Partial<CartaoDeTarefa>)),
			statusDaTarefa: this.#rota('statusDaTarefa', (id, status) => this.#mudarTarefa(id, { status })),
			pessoasDaTarefa: this.#rota('pessoasDaTarefa', (id, ids) => this.#mudarTarefa(id, { assignees: this.#cards(ids) })),
			moverTarefa: this.#rota('moverTarefa', (id, etapa) => this.#mudarTarefa(id, { etapa_id: this.etapa(etapa).id })),
			excluirTarefa: this.#rota('excluirTarefa', (id) => this.tarefas.tirar(id)),
			excluirDocumento: this.#rota('excluirDocumento', (id) => this.#documentos((l) => l.filter((d) => d.id !== id))),
			restaurarDocumento: this.#rota('restaurarDocumento', (id) => this.#documentos((l) => [...l, documentoFalso(id)]))
		};
	}
	#documentos(muda: (l: DocumentoDoProjeto[]) => DocumentoDoProjeto[]): void {
		this.dados = { ...this.dados, documentos: muda(this.dados.documentos ?? []) };
	}
	/** Em ordem de nome, como o servidor devolve. */
	#cards(ids: number[]): CartaoDeTarefa['assignees'] {
		return PESSOAS_FALSAS.filter((p) => ids.includes(p.id)).sort((a, b) => a.name.localeCompare(b.name)).map((p) => ({ ...p, initials: '' }));
	}
	#comNomes(campos: Partial<ProjectDetail>): Partial<ProjectDetail> {
		const o = EEGD_FALSA.find((x) => x.id === campos.objetivo_id);
		const r = o?.resultados.find((x) => x.id === campos.resultado_esperado_id);
		const metas = 'objetivo_id' in campos && {
			objetivo_descricao: o?.nome ?? null, resultado_esperado_descricao: r?.nome ?? null,
			indicadores_descricoes: r?.indicadores.filter((i) => campos.indicadores_ids?.includes(i.id)).map((i) => i.nome) ?? []
		};
		const area = campos.orgao_id && { orgao_sigla: AREAS_FALSAS.find((a) => a.id === campos.orgao_id)?.sigla };
		return { ...campos, ...metas, ...area };
	}

	#criarPonte(): PonteDoProjeto {
		// eslint-disable-next-line @typescript-eslint/no-this-alias
		const falsa = this;
		return {
			projetoId: 1200,
			detalhe: () => (falsa.naTela ? falsa.dados : null),
			tarefas: () => falsa.tarefas.lista,
			pessoas: () => PESSOAS_FALSAS,
			areas: () => AREAS_FALSAS,
			eegd: () => EEGD_FALSA,
			aoMudar: () => () => undefined,
			pronta: Promise.resolve(),
			tentarDeNovo: () => Promise.resolve(),
			reler: async () => void falsa.releituras++,
			valendo: () => falsa.naTela,
			pode: {
				get editar() {
					return falsa.dados.permissions.can_edit;
				},
				get concluir() {
					return falsa.dados.permissions.can_manage ?? false;
				},
				get areasDoProjeto() {
					return falsa.dados.options.orgaos;
				}
			},
			gravar: this.#gravacoes(),
			tela: undefined as unknown as PonteDoProjeto['tela']
		};
	}
}

export const documentoFalso = (id: number): DocumentoDoProjeto => ({
	id, nome: `arquivo-${id}.pdf`, tamanho: 10, enviado_por: 'Ana Souza', enviado_por_mim: false, enviado_em: '2026-12-30T12:00:00Z',
	url: `/api/documentos/${id}`, url_miniatura: null, pode_excluir: true
});
export const situacaoNoServidor = (p: PonteFalsa, id: number): string => situacaoDe(p.etapa(id));
